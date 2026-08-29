import { eq, sql, desc, or, ilike, and, gte, lte, inArray } from 'drizzle-orm';
import { db } from '../../../../database/db';
import {
  receipts,
  receiptItems,
  ReceiptEntity,
  NewReceiptEntity,
  ReceiptItemEntity,
  NewReceiptItemEntity,
  ReceiptStatus,
} from '../../../../database/schema';
import { suppliers, SupplierEntity } from '../../../../database/schema';
import { purchaseOrders, PurchaseOrderEntity } from '../../../../database/schema';
import { ReceiptQueryDto } from '../dto/receipt.dto';
import { ReceiptDetailResult, ReceiptWithRelationsRow } from '../mappers/receipt.mapper';

export class ReceiptRepository {
  // ─── Find All with Pagination & Filters ─────────────────────────────────────
  async findAll(
    organizationId: string,
    query: ReceiptQueryDto
  ): Promise<{ items: ReceiptWithRelationsRow[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(receipts.organizationId, organizationId)];

    if (query.search) {
      conditions.push(
        or(
          ilike(receipts.receiptNumber, `%${query.search}%`),
          ilike(suppliers.name, `%${query.search}%`)
        )
      );
    }

    if (query.status) {
      conditions.push(eq(receipts.status, query.status));
    }

    if (query.supplierId) {
      conditions.push(eq(receipts.supplierId, query.supplierId));
    }

    if (query.purchaseOrderId) {
      conditions.push(eq(receipts.purchaseOrderId, query.purchaseOrderId));
    }

    if (query.dateFrom) {
      conditions.push(gte(receipts.receiptDate, new Date(query.dateFrom)));
    }

    if (query.dateTo) {
      conditions.push(lte(receipts.receiptDate, new Date(query.dateTo)));
    }

    const whereClause = and(...conditions);

    const rows = await db
      .select({ receipt: receipts, supplier: suppliers, purchaseOrder: purchaseOrders })
      .from(receipts)
      .leftJoin(suppliers, eq(receipts.supplierId, suppliers.id))
      .leftJoin(purchaseOrders, eq(receipts.purchaseOrderId, purchaseOrders.id))
      .where(whereClause)
      .orderBy(desc(receipts.createdAt))
      .limit(limit)
      .offset(offset);

    const [countResult] = await db
      .select({ count: sql<number>`count(distinct ${receipts.id})` })
      .from(receipts)
      .leftJoin(suppliers, eq(receipts.supplierId, suppliers.id))
      .where(whereClause);

    const receiptIds = rows.map((r) => r.receipt.id);
    const itemCountsMap = new Map<string, number>();

    if (receiptIds.length > 0) {
      const itemCounts = await db
        .select({
          receiptId: receiptItems.receiptId,
          count: sql<number>`count(*)`,
        })
        .from(receiptItems)
        .where(
          and(
            eq(receiptItems.organizationId, organizationId),
            inArray(receiptItems.receiptId, receiptIds)
          )
        )
        .groupBy(receiptItems.receiptId);

      for (const ic of itemCounts) {
        itemCountsMap.set(ic.receiptId, Number(ic.count || 0));
      }
    }

    const items: ReceiptWithRelationsRow[] = rows.map((r) => ({
      receipt: r.receipt,
      supplier: r.supplier,
      purchaseOrder: r.purchaseOrder,
      itemCount: itemCountsMap.get(r.receipt.id) || 0,
    }));

    return { items, total: Number(countResult?.count || 0) };
  }

  // ─── Find By ID with Line Items ─────────────────────────────────────────────
  async findById(
    organizationId: string,
    id: string
  ): Promise<ReceiptDetailResult | undefined> {
    const [row] = await db
      .select({ receipt: receipts, supplier: suppliers, purchaseOrder: purchaseOrders })
      .from(receipts)
      .leftJoin(suppliers, eq(receipts.supplierId, suppliers.id))
      .leftJoin(purchaseOrders, eq(receipts.purchaseOrderId, purchaseOrders.id))
      .where(and(eq(receipts.organizationId, organizationId), eq(receipts.id, id)))
      .limit(1);

    if (!row) return undefined;

    const items = await db
      .select()
      .from(receiptItems)
      .where(
        and(
          eq(receiptItems.organizationId, organizationId),
          eq(receiptItems.receiptId, id)
        )
      )
      .orderBy(receiptItems.orderIndex, receiptItems.createdAt);

    return { receipt: row.receipt, supplier: row.supplier, purchaseOrder: row.purchaseOrder, items };
  }

  // ─── Generate Sequential Receipt Number (GRN-YYYYMM-XXXX) ────────────────
  async generateNextNumber(organizationId: string): Promise<string> {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const prefix = `GRN-${year}${month}-`;

    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(receipts)
      .where(
        and(
          eq(receipts.organizationId, organizationId),
          ilike(receipts.receiptNumber, `${prefix}%`)
        )
      );

    const nextSeq = Number(result?.count || 0) + 1;
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }

  // ─── Transactional Create (Header + Items) ──────────────────────────────────
  async create(
    organizationId: string,
    receiptData: NewReceiptEntity,
    itemsData: Array<Omit<NewReceiptItemEntity, 'id' | 'receiptId' | 'organizationId'>>
  ): Promise<ReceiptDetailResult> {
    return await db.transaction(async (tx) => {
      const [created] = await tx.insert(receipts).values(receiptData).returning();

      let createdItems: ReceiptItemEntity[] = [];
      if (itemsData.length > 0) {
        createdItems = await tx
          .insert(receiptItems)
          .values(
            itemsData.map((item, index) => ({
              ...item,
              receiptId: created.id,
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

      let po: PurchaseOrderEntity | null = null;
      if (created.purchaseOrderId) {
        const [p] = await tx
          .select()
          .from(purchaseOrders)
          .where(
            and(
              eq(purchaseOrders.organizationId, organizationId),
              eq(purchaseOrders.id, created.purchaseOrderId)
            )
          )
          .limit(1);
        po = p || null;
      }

      return { receipt: created, supplier: supplier || null, purchaseOrder: po, items: createdItems };
    });
  }

  // ─── Transactional Update ────────────────────────────────────────────────────
  async update(
    organizationId: string,
    id: string,
    receiptData: Partial<NewReceiptEntity>,
    itemsData?: Array<Omit<NewReceiptItemEntity, 'id' | 'receiptId' | 'organizationId'>>
  ): Promise<ReceiptDetailResult | undefined> {
    return await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(receipts)
        .set({ ...receiptData, updatedAt: new Date() })
        .where(and(eq(receipts.organizationId, organizationId), eq(receipts.id, id)))
        .returning();

      if (!updated) return undefined;

      let currentItems: ReceiptItemEntity[] = [];
      if (itemsData !== undefined) {
        await tx.delete(receiptItems).where(
          and(
            eq(receiptItems.organizationId, organizationId),
            eq(receiptItems.receiptId, id)
          )
        );
        if (itemsData.length > 0) {
          currentItems = await tx
            .insert(receiptItems)
            .values(
              itemsData.map((item, index) => ({
                ...item,
                receiptId: id,
                organizationId,
                orderIndex: item.orderIndex ?? index,
              }))
            )
            .returning();
        }
      } else {
        currentItems = await tx
          .select()
          .from(receiptItems)
          .where(
            and(
              eq(receiptItems.organizationId, organizationId),
              eq(receiptItems.receiptId, id)
            )
          )
          .orderBy(receiptItems.orderIndex);
      }

      const [supplier] = await tx
        .select()
        .from(suppliers)
        .where(and(eq(suppliers.organizationId, organizationId), eq(suppliers.id, updated.supplierId)))
        .limit(1);

      let po: PurchaseOrderEntity | null = null;
      if (updated.purchaseOrderId) {
        const [p] = await tx
          .select()
          .from(purchaseOrders)
          .where(
            and(
              eq(purchaseOrders.organizationId, organizationId),
              eq(purchaseOrders.id, updated.purchaseOrderId)
            )
          )
          .limit(1);
        po = p || null;
      }

      return { receipt: updated, supplier: supplier || null, purchaseOrder: po, items: currentItems };
    });
  }

  // ─── Update Status ──────────────────────────────────────────────────────────
  async updateStatus(
    organizationId: string,
    id: string,
    status: ReceiptStatus
  ): Promise<ReceiptEntity | undefined> {
    const [updated] = await db
      .update(receipts)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(receipts.organizationId, organizationId), eq(receipts.id, id)))
      .returning();
    return updated;
  }

  // ─── Delete ─────────────────────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(receipts)
      .where(and(eq(receipts.organizationId, organizationId), eq(receipts.id, id)))
      .returning();
    return result.length > 0;
  }
}
