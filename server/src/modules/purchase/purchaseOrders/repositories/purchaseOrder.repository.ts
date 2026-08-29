import { eq, sql, desc, or, ilike, and, gte, lte, inArray } from 'drizzle-orm';
import { db } from '../../../../database/db';
import {
  purchaseOrders,
  purchaseOrderItems,
  PurchaseOrderEntity,
  NewPurchaseOrderEntity,
  PurchaseOrderItemEntity,
  NewPurchaseOrderItemEntity,
  PurchaseOrderStatus,
} from '../../../../database/schema';
import { suppliers, SupplierEntity } from '../../../../database/schema';
import { purchaseRequests, PurchaseRequestEntity } from '../../../../database/schema';
import { PurchaseOrderQueryDto } from '../dto/purchaseOrder.dto';
import { PODetailResult, POWithRelationsRow } from '../mappers/purchaseOrder.mapper';

export class PurchaseOrderRepository {
  // ─── Find All with Pagination & Filters ─────────────────────────────────────
  async findAll(
    organizationId: string,
    query: PurchaseOrderQueryDto
  ): Promise<{ items: POWithRelationsRow[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(purchaseOrders.organizationId, organizationId)];

    if (query.search) {
      conditions.push(
        or(
          ilike(purchaseOrders.orderNumber, `%${query.search}%`),
          ilike(suppliers.name, `%${query.search}%`)
        )
      );
    }

    if (query.status) {
      conditions.push(eq(purchaseOrders.status, query.status));
    }

    if (query.supplierId) {
      conditions.push(eq(purchaseOrders.supplierId, query.supplierId));
    }

    if (query.purchaseRequestId) {
      conditions.push(eq(purchaseOrders.purchaseRequestId, query.purchaseRequestId));
    }

    if (query.dateFrom) {
      conditions.push(gte(purchaseOrders.orderDate, new Date(query.dateFrom)));
    }

    if (query.dateTo) {
      conditions.push(lte(purchaseOrders.orderDate, new Date(query.dateTo)));
    }

    const whereClause = and(...conditions);

    const rows = await db
      .select({
        purchaseOrder: purchaseOrders,
        supplier: suppliers,
        purchaseRequest: purchaseRequests,
      })
      .from(purchaseOrders)
      .leftJoin(suppliers, eq(purchaseOrders.supplierId, suppliers.id))
      .leftJoin(purchaseRequests, eq(purchaseOrders.purchaseRequestId, purchaseRequests.id))
      .where(whereClause)
      .orderBy(desc(purchaseOrders.createdAt))
      .limit(limit)
      .offset(offset);

    const [countResult] = await db
      .select({ count: sql<number>`count(distinct ${purchaseOrders.id})` })
      .from(purchaseOrders)
      .leftJoin(suppliers, eq(purchaseOrders.supplierId, suppliers.id))
      .where(whereClause);

    const orderIds = rows.map((r) => r.purchaseOrder.id);
    const itemCountsMap = new Map<string, number>();

    if (orderIds.length > 0) {
      const itemCounts = await db
        .select({
          purchaseOrderId: purchaseOrderItems.purchaseOrderId,
          count: sql<number>`count(*)`,
        })
        .from(purchaseOrderItems)
        .where(
          and(
            eq(purchaseOrderItems.organizationId, organizationId),
            inArray(purchaseOrderItems.purchaseOrderId, orderIds)
          )
        )
        .groupBy(purchaseOrderItems.purchaseOrderId);

      for (const ic of itemCounts) {
        itemCountsMap.set(ic.purchaseOrderId, Number(ic.count || 0));
      }
    }

    const items: POWithRelationsRow[] = rows.map((r) => ({
      purchaseOrder: r.purchaseOrder,
      supplier: r.supplier,
      purchaseRequest: r.purchaseRequest,
      itemCount: itemCountsMap.get(r.purchaseOrder.id) || 0,
    }));

    return { items, total: Number(countResult?.count || 0) };
  }

  // ─── Find By ID with Line Items ─────────────────────────────────────────────
  async findById(
    organizationId: string,
    id: string
  ): Promise<PODetailResult | undefined> {
    const [row] = await db
      .select({ purchaseOrder: purchaseOrders, supplier: suppliers, purchaseRequest: purchaseRequests })
      .from(purchaseOrders)
      .leftJoin(suppliers, eq(purchaseOrders.supplierId, suppliers.id))
      .leftJoin(purchaseRequests, eq(purchaseOrders.purchaseRequestId, purchaseRequests.id))
      .where(and(eq(purchaseOrders.organizationId, organizationId), eq(purchaseOrders.id, id)))
      .limit(1);

    if (!row) return undefined;

    const items = await db
      .select()
      .from(purchaseOrderItems)
      .where(
        and(
          eq(purchaseOrderItems.organizationId, organizationId),
          eq(purchaseOrderItems.purchaseOrderId, id)
        )
      )
      .orderBy(purchaseOrderItems.orderIndex, purchaseOrderItems.createdAt);

    return {
      purchaseOrder: row.purchaseOrder,
      supplier: row.supplier,
      purchaseRequest: row.purchaseRequest,
      items,
    };
  }

  // ─── Generate Sequential Order Number (PO-YYYYMM-XXXX) ──────────────────────
  async generateNextNumber(organizationId: string): Promise<string> {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const prefix = `PO-${year}${month}-`;

    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(purchaseOrders)
      .where(
        and(
          eq(purchaseOrders.organizationId, organizationId),
          ilike(purchaseOrders.orderNumber, `${prefix}%`)
        )
      );

    const nextSeq = Number(result?.count || 0) + 1;
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }

  // ─── Transactional Create (Header + Items) ──────────────────────────────────
  async create(
    organizationId: string,
    orderData: NewPurchaseOrderEntity,
    itemsData: Array<Omit<NewPurchaseOrderItemEntity, 'id' | 'purchaseOrderId' | 'organizationId'>>
  ): Promise<PODetailResult> {
    return await db.transaction(async (tx) => {
      const [created] = await tx.insert(purchaseOrders).values(orderData).returning();

      let createdItems: PurchaseOrderItemEntity[] = [];
      if (itemsData.length > 0) {
        createdItems = await tx
          .insert(purchaseOrderItems)
          .values(
            itemsData.map((item, index) => ({
              ...item,
              purchaseOrderId: created.id,
              organizationId,
              orderIndex: item.orderIndex ?? index,
            }))
          )
          .returning();
      }

      const [supplier] = await tx
        .select()
        .from(suppliers)
        .where(and(eq(suppliers.organizationId, organizationId), eq(suppliers.id, created.supplierId)))
        .limit(1);

      let pr: PurchaseRequestEntity | null = null;
      if (created.purchaseRequestId) {
        const [p] = await tx
          .select()
          .from(purchaseRequests)
          .where(
            and(
              eq(purchaseRequests.organizationId, organizationId),
              eq(purchaseRequests.id, created.purchaseRequestId)
            )
          )
          .limit(1);
        pr = p || null;
      }

      return { purchaseOrder: created, supplier: supplier || null, purchaseRequest: pr, items: createdItems };
    });
  }

  // ─── Transactional Update (Header + Items Replacement) ──────────────────────
  async update(
    organizationId: string,
    id: string,
    orderData: Partial<NewPurchaseOrderEntity>,
    itemsData?: Array<Omit<NewPurchaseOrderItemEntity, 'id' | 'purchaseOrderId' | 'organizationId'>>
  ): Promise<PODetailResult | undefined> {
    return await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(purchaseOrders)
        .set({ ...orderData, updatedAt: new Date() })
        .where(and(eq(purchaseOrders.organizationId, organizationId), eq(purchaseOrders.id, id)))
        .returning();

      if (!updated) return undefined;

      let currentItems: PurchaseOrderItemEntity[] = [];

      if (itemsData !== undefined) {
        await tx.delete(purchaseOrderItems).where(
          and(
            eq(purchaseOrderItems.organizationId, organizationId),
            eq(purchaseOrderItems.purchaseOrderId, id)
          )
        );
        if (itemsData.length > 0) {
          currentItems = await tx
            .insert(purchaseOrderItems)
            .values(
              itemsData.map((item, index) => ({
                ...item,
                purchaseOrderId: id,
                organizationId,
                orderIndex: item.orderIndex ?? index,
              }))
            )
            .returning();
        }
      } else {
        currentItems = await tx
          .select()
          .from(purchaseOrderItems)
          .where(
            and(
              eq(purchaseOrderItems.organizationId, organizationId),
              eq(purchaseOrderItems.purchaseOrderId, id)
            )
          )
          .orderBy(purchaseOrderItems.orderIndex);
      }

      const [supplier] = await tx
        .select()
        .from(suppliers)
        .where(and(eq(suppliers.organizationId, organizationId), eq(suppliers.id, updated.supplierId)))
        .limit(1);

      let pr: PurchaseRequestEntity | null = null;
      if (updated.purchaseRequestId) {
        const [p] = await tx
          .select()
          .from(purchaseRequests)
          .where(
            and(
              eq(purchaseRequests.organizationId, organizationId),
              eq(purchaseRequests.id, updated.purchaseRequestId)
            )
          )
          .limit(1);
        pr = p || null;
      }

      return { purchaseOrder: updated, supplier: supplier || null, purchaseRequest: pr, items: currentItems };
    });
  }

  // ─── Update Status ──────────────────────────────────────────────────────────
  async updateStatus(
    organizationId: string,
    id: string,
    status: PurchaseOrderStatus
  ): Promise<PurchaseOrderEntity | undefined> {
    const [updated] = await db
      .update(purchaseOrders)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(purchaseOrders.organizationId, organizationId), eq(purchaseOrders.id, id)))
      .returning();
    return updated;
  }

  // ─── Delete ─────────────────────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(purchaseOrders)
      .where(and(eq(purchaseOrders.organizationId, organizationId), eq(purchaseOrders.id, id)))
      .returning();
    return result.length > 0;
  }
}
