import { eq, sql, desc, or, ilike, and } from 'drizzle-orm';
import { db } from '../../../../database/db';
import {
  stockTransfers,
  stockTransferItems,
  warehouses,
  products,
  users,
  StockTransferEntity,
  NewStockTransferEntity,
  StockTransferStatus,
} from '../../../../database/schema';
import { TransferQueryDto, TransferItemInputDto } from '../dto/transfer.dto';
import { StockTransferWithDetails } from '../types/transfer.types';
import { platformSequenceService } from '../../../../platform/services/sequence/sequence.service';

export class TransferRepository {
  async generateNextNumber(organizationId: string): Promise<string> {
    return platformSequenceService.next({
      organizationId,
      key: 'inventory.transfer',
      prefix: 'TR-',
      padding: 5,
    });
  }

  async findAll(
    organizationId: string,
    query: TransferQueryDto
  ): Promise<{ items: StockTransferWithDetails[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(stockTransfers.organizationId, organizationId)];

    if (query.status) {
      conditions.push(eq(stockTransfers.status, query.status));
    }

    if (query.sourceWarehouseId) {
      conditions.push(eq(stockTransfers.sourceWarehouseId, query.sourceWarehouseId));
    }

    if (query.destinationWarehouseId) {
      conditions.push(eq(stockTransfers.destinationWarehouseId, query.destinationWarehouseId));
    }

    if (query.search) {
      conditions.push(
        or(
          ilike(stockTransfers.transferNumber, `%${query.search}%`),
          ilike(stockTransfers.notes, `%${query.search}%`)
        )
      );
    }

    const whereClause = and(...conditions);

    const sourceWarehouses = db
      .select()
      .from(warehouses)
      .as('source_wh');

    const destWarehouses = db
      .select()
      .from(warehouses)
      .as('dest_wh');

    const rows = await db
      .select({
        transfer: stockTransfers,
        sourceWh: warehouses,
      })
      .from(stockTransfers)
      .leftJoin(warehouses, eq(stockTransfers.sourceWarehouseId, warehouses.id))
      .where(whereClause)
      .orderBy(desc(stockTransfers.createdAt))
      .limit(limit)
      .offset(offset);

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(stockTransfers)
      .where(whereClause);

    // Fetch destination warehouses and creators for the fetched list
    const items: StockTransferWithDetails[] = await Promise.all(
      rows.map(async (r) => {
        const [destWh] = await db
          .select()
          .from(warehouses)
          .where(eq(warehouses.id, r.transfer.destinationWarehouseId));

        let createdBy = null;
        if (r.transfer.createdById) {
          const [u] = await db
            .select({
              id: users.id,
              firstName: users.firstName,
              lastName: users.lastName,
              email: users.email,
            })
            .from(users)
            .where(eq(users.id, r.transfer.createdById));
          createdBy = u || null;
        }

        return {
          ...r.transfer,
          sourceWarehouse: r.sourceWh,
          destinationWarehouse: destWh || null,
          createdBy,
        };
      })
    );

    return {
      items,
      total: Number(countResult?.count || 0),
    };
  }

  async findById(organizationId: string, id: string): Promise<StockTransferWithDetails | undefined> {
    const [transfer] = await db
      .select()
      .from(stockTransfers)
      .where(and(eq(stockTransfers.organizationId, organizationId), eq(stockTransfers.id, id)));

    if (!transfer) return undefined;

    const [sourceWh] = await db
      .select()
      .from(warehouses)
      .where(eq(warehouses.id, transfer.sourceWarehouseId));

    const [destWh] = await db
      .select()
      .from(warehouses)
      .where(eq(warehouses.id, transfer.destinationWarehouseId));

    let createdBy = null;
    if (transfer.createdById) {
      const [u] = await db
        .select({
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
        })
        .from(users)
        .where(eq(users.id, transfer.createdById));
      createdBy = u || null;
    }

    const itemRows = await db
      .select({
        item: stockTransferItems,
        product: products,
      })
      .from(stockTransferItems)
      .leftJoin(products, eq(stockTransferItems.productId, products.id))
      .where(and(eq(stockTransferItems.organizationId, organizationId), eq(stockTransferItems.transferId, id)))
      .orderBy(stockTransferItems.orderIndex);

    const items = itemRows.map((r) => ({
      ...r.item,
      product: r.product,
    }));

    return {
      ...transfer,
      sourceWarehouse: sourceWh || null,
      destinationWarehouse: destWh || null,
      createdBy,
      items,
    };
  }

  async createWithItems(
    organizationId: string,
    transferData: NewStockTransferEntity,
    items: TransferItemInputDto[]
  ): Promise<StockTransferWithDetails> {
    return db.transaction(async (tx) => {
      const [createdTransfer] = await tx.insert(stockTransfers).values(transferData).returning();

      if (items.length > 0) {
        await tx.insert(stockTransferItems).values(
          items.map((item, index) => ({
            organizationId,
            transferId: createdTransfer.id,
            productId: item.productId,
            quantity: item.quantity,
            orderIndex: index,
          }))
        );
      }

      return createdTransfer;
    }).then(async (t) => {
      const detail = await this.findById(organizationId, t.id);
      return detail!;
    });
  }

  async updateStatus(
    organizationId: string,
    id: string,
    status: StockTransferStatus,
    receivedDate?: Date
  ): Promise<StockTransferEntity | undefined> {
    const updateData: any = {
      status,
      updatedAt: new Date(),
    };
    if (receivedDate !== undefined) {
      updateData.receivedDate = receivedDate;
    }

    const [updated] = await db
      .update(stockTransfers)
      .set(updateData)
      .where(and(eq(stockTransfers.organizationId, organizationId), eq(stockTransfers.id, id)))
      .returning();

    return updated;
  }
}
