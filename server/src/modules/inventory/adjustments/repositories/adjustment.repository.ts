import { eq, sql, desc, or, ilike, and } from 'drizzle-orm';
import { db } from '../../../../database/db';
import {
  stockAdjustments,
  stockAdjustmentItems,
  warehouses,
  products,
  users,
  StockAdjustmentEntity,
  NewStockAdjustmentEntity,
  NewStockAdjustmentItemEntity,
  StockAdjustmentStatus,
} from '../../../../database/schema';
import { AdjustmentQueryDto } from '../dto/adjustment.dto';
import { StockAdjustmentWithDetails } from '../types/adjustment.types';
import { platformSequenceService } from '../../../../platform/services/sequence/sequence.service';

export class AdjustmentRepository {
  async generateNextNumber(organizationId: string): Promise<string> {
    return platformSequenceService.next({
      organizationId,
      key: 'inventory.adjustment',
      prefix: 'ADJ-',
      padding: 5,
    });
  }

  async findAll(
    organizationId: string,
    query: AdjustmentQueryDto
  ): Promise<{ items: StockAdjustmentWithDetails[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(stockAdjustments.organizationId, organizationId)];

    if (query.status) {
      conditions.push(eq(stockAdjustments.status, query.status));
    }

    if (query.reason) {
      conditions.push(eq(stockAdjustments.reason, query.reason));
    }

    if (query.warehouseId) {
      conditions.push(eq(stockAdjustments.warehouseId, query.warehouseId));
    }

    if (query.search) {
      conditions.push(
        or(
          ilike(stockAdjustments.adjustmentNumber, `%${query.search}%`),
          ilike(stockAdjustments.notes, `%${query.search}%`)
        )
      );
    }

    const whereClause = and(...conditions);

    const rows = await db
      .select({
        adjustment: stockAdjustments,
        warehouse: warehouses,
      })
      .from(stockAdjustments)
      .leftJoin(warehouses, eq(stockAdjustments.warehouseId, warehouses.id))
      .where(whereClause)
      .orderBy(desc(stockAdjustments.createdAt))
      .limit(limit)
      .offset(offset);

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(stockAdjustments)
      .where(whereClause);

    const items: StockAdjustmentWithDetails[] = await Promise.all(
      rows.map(async (r) => {
        let createdBy = null;
        if (r.adjustment.createdById) {
          const [u] = await db
            .select({
              id: users.id,
              firstName: users.firstName,
              lastName: users.lastName,
              email: users.email,
            })
            .from(users)
            .where(eq(users.id, r.adjustment.createdById));
          createdBy = u || null;
        }

        return {
          ...r.adjustment,
          warehouse: r.warehouse,
          createdBy,
        };
      })
    );

    return {
      items,
      total: Number(countResult?.count || 0),
    };
  }

  async findById(organizationId: string, id: string): Promise<StockAdjustmentWithDetails | undefined> {
    const [adjustment] = await db
      .select()
      .from(stockAdjustments)
      .where(and(eq(stockAdjustments.organizationId, organizationId), eq(stockAdjustments.id, id)));

    if (!adjustment) return undefined;

    const [wh] = await db
      .select()
      .from(warehouses)
      .where(eq(warehouses.id, adjustment.warehouseId));

    let createdBy = null;
    if (adjustment.createdById) {
      const [u] = await db
        .select({
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
        })
        .from(users)
        .where(eq(users.id, adjustment.createdById));
      createdBy = u || null;
    }

    const itemRows = await db
      .select({
        item: stockAdjustmentItems,
        product: products,
      })
      .from(stockAdjustmentItems)
      .leftJoin(products, eq(stockAdjustmentItems.productId, products.id))
      .where(and(eq(stockAdjustmentItems.organizationId, organizationId), eq(stockAdjustmentItems.adjustmentId, id)))
      .orderBy(stockAdjustmentItems.orderIndex);

    const items = itemRows.map((r) => ({
      ...r.item,
      product: r.product,
    }));

    return {
      ...adjustment,
      warehouse: wh || null,
      createdBy,
      items,
    };
  }

  async createWithItems(
    organizationId: string,
    adjustmentData: NewStockAdjustmentEntity,
    items: Omit<NewStockAdjustmentItemEntity, 'id' | 'adjustmentId'>[]
  ): Promise<StockAdjustmentWithDetails> {
    return db.transaction(async (tx) => {
      const [createdAdj] = await tx.insert(stockAdjustments).values(adjustmentData).returning();

      if (items.length > 0) {
        await tx.insert(stockAdjustmentItems).values(
          items.map((item, index) => ({
            ...item,
            organizationId,
            adjustmentId: createdAdj.id,
            orderIndex: index,
          }))
        );
      }

      return createdAdj;
    }).then(async (a) => {
      const detail = await this.findById(organizationId, a.id);
      return detail!;
    });
  }

  async updateStatus(
    organizationId: string,
    id: string,
    status: StockAdjustmentStatus
  ): Promise<StockAdjustmentEntity | undefined> {
    const [updated] = await db
      .update(stockAdjustments)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(stockAdjustments.organizationId, organizationId), eq(stockAdjustments.id, id)))
      .returning();

    return updated;
  }
}
