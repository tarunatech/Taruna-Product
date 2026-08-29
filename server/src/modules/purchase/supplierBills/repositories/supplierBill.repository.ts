import { eq, sql, desc, or, ilike, and, gte, lte, inArray } from 'drizzle-orm';
import { db } from '../../../../database/db';
import {
  supplierBills,
  supplierBillItems,
  SupplierBillEntity,
  NewSupplierBillEntity,
  SupplierBillItemEntity,
  NewSupplierBillItemEntity,
  SupplierBillStatus,
} from '../../../../database/schema';
import { suppliers, SupplierEntity } from '../../../../database/schema';
import { purchaseOrders, PurchaseOrderEntity } from '../../../../database/schema';
import { SupplierBillQueryDto } from '../dto/supplierBill.dto';
import { BillDetailResult, BillWithRelationsRow } from '../mappers/supplierBill.mapper';

export class SupplierBillRepository {
  // ─── Find All with Pagination & Filters ─────────────────────────────────────
  async findAll(
    organizationId: string,
    query: SupplierBillQueryDto
  ): Promise<{ items: BillWithRelationsRow[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(supplierBills.organizationId, organizationId)];

    if (query.search) {
      conditions.push(
        or(
          ilike(supplierBills.billNumber, `%${query.search}%`),
          ilike(suppliers.name, `%${query.search}%`)
        )
      );
    }

    if (query.status) {
      conditions.push(eq(supplierBills.status, query.status));
    }

    if (query.supplierId) {
      conditions.push(eq(supplierBills.supplierId, query.supplierId));
    }

    if (query.purchaseOrderId) {
      conditions.push(eq(supplierBills.purchaseOrderId, query.purchaseOrderId));
    }

    if (query.dateFrom) {
      conditions.push(gte(supplierBills.billDate, new Date(query.dateFrom)));
    }

    if (query.dateTo) {
      conditions.push(lte(supplierBills.billDate, new Date(query.dateTo)));
    }

    const whereClause = and(...conditions);

    const rows = await db
      .select({ supplierBill: supplierBills, supplier: suppliers, purchaseOrder: purchaseOrders })
      .from(supplierBills)
      .leftJoin(suppliers, eq(supplierBills.supplierId, suppliers.id))
      .leftJoin(purchaseOrders, eq(supplierBills.purchaseOrderId, purchaseOrders.id))
      .where(whereClause)
      .orderBy(desc(supplierBills.createdAt))
      .limit(limit)
      .offset(offset);

    const [countResult] = await db
      .select({ count: sql<number>`count(distinct ${supplierBills.id})` })
      .from(supplierBills)
      .leftJoin(suppliers, eq(supplierBills.supplierId, suppliers.id))
      .where(whereClause);

    const billIds = rows.map((r) => r.supplierBill.id);
    const itemCountsMap = new Map<string, number>();

    if (billIds.length > 0) {
      const itemCounts = await db
        .select({
          supplierBillId: supplierBillItems.supplierBillId,
          count: sql<number>`count(*)`,
        })
        .from(supplierBillItems)
        .where(
          and(
            eq(supplierBillItems.organizationId, organizationId),
            inArray(supplierBillItems.supplierBillId, billIds)
          )
        )
        .groupBy(supplierBillItems.supplierBillId);

      for (const ic of itemCounts) {
        itemCountsMap.set(ic.supplierBillId, Number(ic.count || 0));
      }
    }

    const items: BillWithRelationsRow[] = rows.map((r) => ({
      supplierBill: r.supplierBill,
      supplier: r.supplier,
      purchaseOrder: r.purchaseOrder,
      itemCount: itemCountsMap.get(r.supplierBill.id) || 0,
    }));

    return { items, total: Number(countResult?.count || 0) };
  }

  // ─── Find By ID with Line Items ─────────────────────────────────────────────
  async findById(
    organizationId: string,
    id: string
  ): Promise<BillDetailResult | undefined> {
    const [row] = await db
      .select({ supplierBill: supplierBills, supplier: suppliers, purchaseOrder: purchaseOrders })
      .from(supplierBills)
      .leftJoin(suppliers, eq(supplierBills.supplierId, suppliers.id))
      .leftJoin(purchaseOrders, eq(supplierBills.purchaseOrderId, purchaseOrders.id))
      .where(and(eq(supplierBills.organizationId, organizationId), eq(supplierBills.id, id)))
      .limit(1);

    if (!row) return undefined;

    const items = await db
      .select()
      .from(supplierBillItems)
      .where(
        and(
          eq(supplierBillItems.organizationId, organizationId),
          eq(supplierBillItems.supplierBillId, id)
        )
      )
      .orderBy(supplierBillItems.orderIndex, supplierBillItems.createdAt);

    return { supplierBill: row.supplierBill, supplier: row.supplier, purchaseOrder: row.purchaseOrder, items };
  }

  // ─── Generate Sequential Bill Number (BILL-YYYYMM-XXXX) ──────────────────
  async generateNextNumber(organizationId: string): Promise<string> {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const prefix = `BILL-${year}${month}-`;

    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(supplierBills)
      .where(
        and(
          eq(supplierBills.organizationId, organizationId),
          ilike(supplierBills.billNumber, `${prefix}%`)
        )
      );

    const nextSeq = Number(result?.count || 0) + 1;
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }

  // ─── Transactional Create (Header + Items) ──────────────────────────────────
  async create(
    organizationId: string,
    billData: NewSupplierBillEntity,
    itemsData: Array<Omit<NewSupplierBillItemEntity, 'id' | 'supplierBillId' | 'organizationId'>>
  ): Promise<BillDetailResult> {
    return await db.transaction(async (tx) => {
      const [created] = await tx.insert(supplierBills).values(billData).returning();

      let createdItems: SupplierBillItemEntity[] = [];
      if (itemsData.length > 0) {
        createdItems = await tx
          .insert(supplierBillItems)
          .values(
            itemsData.map((item, index) => ({
              ...item,
              supplierBillId: created.id,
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

      return { supplierBill: created, supplier: supplier || null, purchaseOrder: po, items: createdItems };
    });
  }

  // ─── Transactional Update ────────────────────────────────────────────────────
  async update(
    organizationId: string,
    id: string,
    billData: Partial<NewSupplierBillEntity>,
    itemsData?: Array<Omit<NewSupplierBillItemEntity, 'id' | 'supplierBillId' | 'organizationId'>>
  ): Promise<BillDetailResult | undefined> {
    return await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(supplierBills)
        .set({ ...billData, updatedAt: new Date() })
        .where(and(eq(supplierBills.organizationId, organizationId), eq(supplierBills.id, id)))
        .returning();

      if (!updated) return undefined;

      let currentItems: SupplierBillItemEntity[] = [];
      if (itemsData !== undefined) {
        await tx.delete(supplierBillItems).where(
          and(
            eq(supplierBillItems.organizationId, organizationId),
            eq(supplierBillItems.supplierBillId, id)
          )
        );
        if (itemsData.length > 0) {
          currentItems = await tx
            .insert(supplierBillItems)
            .values(
              itemsData.map((item, index) => ({
                ...item,
                supplierBillId: id,
                organizationId,
                orderIndex: item.orderIndex ?? index,
              }))
            )
            .returning();
        }
      } else {
        currentItems = await tx
          .select()
          .from(supplierBillItems)
          .where(
            and(
              eq(supplierBillItems.organizationId, organizationId),
              eq(supplierBillItems.supplierBillId, id)
            )
          )
          .orderBy(supplierBillItems.orderIndex);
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

      return { supplierBill: updated, supplier: supplier || null, purchaseOrder: po, items: currentItems };
    });
  }

  // ─── Record Payment Against Bill ─────────────────────────────────────────────
  async recordPayment(
    organizationId: string,
    id: string,
    amountPaid: number,
    paymentMethod: string,
    paymentReference?: string
  ): Promise<SupplierBillEntity | undefined> {
    const [bill] = await db
      .select()
      .from(supplierBills)
      .where(and(eq(supplierBills.organizationId, organizationId), eq(supplierBills.id, id)))
      .limit(1);

    if (!bill) return undefined;

    const newAmountPaid = Number(bill.amountPaid) + amountPaid;
    const newAmountDue = Math.max(0, Number(bill.totalAmount) - newAmountPaid);
    const newStatus: SupplierBillStatus = newAmountDue <= 0 ? 'PAID' : bill.status;

    const [updated] = await db
      .update(supplierBills)
      .set({
        amountPaid: newAmountPaid,
        amountDue: newAmountDue,
        status: newStatus,
        paymentMethod: paymentMethod as any,
        paymentReference: paymentReference ?? null,
        updatedAt: new Date(),
      })
      .where(and(eq(supplierBills.organizationId, organizationId), eq(supplierBills.id, id)))
      .returning();

    return updated;
  }

  // ─── Update Status ──────────────────────────────────────────────────────────
  async updateStatus(
    organizationId: string,
    id: string,
    status: SupplierBillStatus
  ): Promise<SupplierBillEntity | undefined> {
    const [updated] = await db
      .update(supplierBills)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(supplierBills.organizationId, organizationId), eq(supplierBills.id, id)))
      .returning();
    return updated;
  }

  // ─── Delete ─────────────────────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(supplierBills)
      .where(and(eq(supplierBills.organizationId, organizationId), eq(supplierBills.id, id)))
      .returning();
    return result.length > 0;
  }
}
