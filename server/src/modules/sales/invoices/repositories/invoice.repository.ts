import { eq, sql, desc, or, ilike, and, gte, lte, inArray } from 'drizzle-orm';
import { db } from '../../../../database/db';
import {
  invoices,
  invoiceItems,
  InvoiceEntity,
  NewInvoiceEntity,
  InvoiceItemEntity,
  NewInvoiceItemEntity,
  InvoiceStatus,
} from '../../../../database/schema/invoices';
import { customers, CustomerEntity } from '../../../../database/schema/customers';
import { salesOrders, SalesOrderEntity } from '../../../../database/schema/salesOrders';
import { InvoiceQueryDto } from '../dto/invoice.dto';

export interface InvoiceWithRelationsRow {
  invoice: InvoiceEntity;
  customer: CustomerEntity | null;
  salesOrder: SalesOrderEntity | null;
  itemCount: number;
}

export interface InvoiceDetailResult {
  invoice: InvoiceEntity;
  customer: CustomerEntity | null;
  salesOrder: SalesOrderEntity | null;
  items: InvoiceItemEntity[];
}

export class InvoiceRepository {
  // ─── Find All with Pagination & Filters ─────────────────────────────────────
  async findAll(
    organizationId: string,
    query: InvoiceQueryDto
  ): Promise<{ items: InvoiceWithRelationsRow[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(invoices.organizationId, organizationId)];

    if (query.search) {
      conditions.push(
        or(
          ilike(invoices.invoiceNumber, `%${query.search}%`),
          ilike(customers.name, `%${query.search}%`),
          ilike(customers.customerCode, `%${query.search}%`)
        )
      );
    }

    if (query.status) {
      conditions.push(eq(invoices.status, query.status));
    }

    if (query.customerId) {
      conditions.push(eq(invoices.customerId, query.customerId));
    }

    if (query.salesOrderId) {
      conditions.push(eq(invoices.salesOrderId, query.salesOrderId));
    }

    if (query.dateFrom) {
      conditions.push(gte(invoices.issueDate, new Date(query.dateFrom)));
    }

    if (query.dateTo) {
      conditions.push(lte(invoices.issueDate, new Date(query.dateTo)));
    }

    if (query.overdue) {
      // Overdue: due_date is past, not already PAID or CANCELLED
      conditions.push(lte(invoices.dueDate, new Date()));
      conditions.push(
        or(
          eq(invoices.status, 'SENT'),
          eq(invoices.status, 'OVERDUE')
        )
      );
    }

    const whereClause = and(...conditions);

    const rows = await db
      .select({
        invoice: invoices,
        customer: customers,
        salesOrder: salesOrders,
      })
      .from(invoices)
      .leftJoin(customers, eq(invoices.customerId, customers.id))
      .leftJoin(salesOrders, eq(invoices.salesOrderId, salesOrders.id))
      .where(whereClause)
      .orderBy(desc(invoices.createdAt))
      .limit(limit)
      .offset(offset);

    const [countResult] = await db
      .select({ count: sql<number>`count(distinct ${invoices.id})` })
      .from(invoices)
      .leftJoin(customers, eq(invoices.customerId, customers.id))
      .where(whereClause);

    // Fetch item counts per invoice
    const invoiceIds = rows.map((r) => r.invoice.id);
    const itemCountsMap = new Map<string, number>();

    if (invoiceIds.length > 0) {
      const itemCounts = await db
        .select({
          invoiceId: invoiceItems.invoiceId,
          count: sql<number>`count(*)`,
        })
        .from(invoiceItems)
        .where(
          and(
            eq(invoiceItems.organizationId, organizationId),
            inArray(invoiceItems.invoiceId, invoiceIds)
          )
        )
        .groupBy(invoiceItems.invoiceId);

      for (const ic of itemCounts) {
        itemCountsMap.set(ic.invoiceId, Number(ic.count || 0));
      }
    }

    const items: InvoiceWithRelationsRow[] = rows.map((r) => ({
      invoice: r.invoice,
      customer: r.customer,
      salesOrder: r.salesOrder,
      itemCount: itemCountsMap.get(r.invoice.id) || 0,
    }));

    return {
      items,
      total: Number(countResult?.count || 0),
    };
  }

  // ─── Find By ID with Line Items ─────────────────────────────────────────────
  async findById(
    organizationId: string,
    id: string
  ): Promise<InvoiceDetailResult | undefined> {
    const [row] = await db
      .select({
        invoice: invoices,
        customer: customers,
        salesOrder: salesOrders,
      })
      .from(invoices)
      .leftJoin(customers, eq(invoices.customerId, customers.id))
      .leftJoin(salesOrders, eq(invoices.salesOrderId, salesOrders.id))
      .where(and(eq(invoices.organizationId, organizationId), eq(invoices.id, id)))
      .limit(1);

    if (!row) return undefined;

    const items = await db
      .select()
      .from(invoiceItems)
      .where(
        and(
          eq(invoiceItems.organizationId, organizationId),
          eq(invoiceItems.invoiceId, id)
        )
      )
      .orderBy(invoiceItems.orderIndex, invoiceItems.createdAt);

    return {
      invoice: row.invoice,
      customer: row.customer,
      salesOrder: row.salesOrder,
      items,
    };
  }

  // ─── Find By Invoice Number ──────────────────────────────────────────────────
  async findByNumber(
    organizationId: string,
    invoiceNumber: string
  ): Promise<InvoiceEntity | undefined> {
    const [item] = await db
      .select()
      .from(invoices)
      .where(
        and(
          eq(invoices.organizationId, organizationId),
          eq(invoices.invoiceNumber, invoiceNumber)
        )
      )
      .limit(1);
    return item;
  }

  // ─── Generate Sequential Invoice Number (INV-YYYYMM-XXXX) ───────────────────
  async generateNextNumber(organizationId: string): Promise<string> {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const prefix = `INV-${year}${month}-`;

    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(invoices)
      .where(
        and(
          eq(invoices.organizationId, organizationId),
          ilike(invoices.invoiceNumber, `${prefix}%`)
        )
      );

    const nextSeq = Number(result?.count || 0) + 1;
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }

  // ─── Transactional Create (Header + Items) ──────────────────────────────────
  async create(
    organizationId: string,
    invoiceData: NewInvoiceEntity,
    itemsData: Array<Omit<NewInvoiceItemEntity, 'id' | 'invoiceId' | 'organizationId'>>
  ): Promise<InvoiceDetailResult> {
    return await db.transaction(async (tx) => {
      const [createdInvoice] = await tx
        .insert(invoices)
        .values(invoiceData)
        .returning();

      let createdItems: InvoiceItemEntity[] = [];

      if (itemsData.length > 0) {
        const itemsToInsert = itemsData.map((item, index) => ({
          ...item,
          invoiceId: createdInvoice.id,
          organizationId,
          orderIndex: item.orderIndex ?? index,
        }));

        createdItems = await tx
          .insert(invoiceItems)
          .values(itemsToInsert)
          .returning();
      }

      const [customer] = await tx
        .select()
        .from(customers)
        .where(
          and(
            eq(customers.organizationId, organizationId),
            eq(customers.id, createdInvoice.customerId)
          )
        )
        .limit(1);

      let salesOrder = null;
      if (createdInvoice.salesOrderId) {
        const [so] = await tx
          .select()
          .from(salesOrders)
          .where(
            and(
              eq(salesOrders.organizationId, organizationId),
              eq(salesOrders.id, createdInvoice.salesOrderId)
            )
          )
          .limit(1);
        salesOrder = so || null;
      }

      return {
        invoice: createdInvoice,
        customer: customer || null,
        salesOrder,
        items: createdItems,
      };
    });
  }

  // ─── Transactional Update (Header + Optional Items Replacement) ──────────────
  async update(
    organizationId: string,
    id: string,
    invoiceData: Partial<NewInvoiceEntity>,
    itemsData?: Array<Omit<NewInvoiceItemEntity, 'id' | 'invoiceId' | 'organizationId'>>
  ): Promise<InvoiceDetailResult | undefined> {
    return await db.transaction(async (tx) => {
      const [updatedInvoice] = await tx
        .update(invoices)
        .set({ ...invoiceData, updatedAt: new Date() })
        .where(and(eq(invoices.organizationId, organizationId), eq(invoices.id, id)))
        .returning();

      if (!updatedInvoice) return undefined;

      let currentItems: InvoiceItemEntity[] = [];

      if (itemsData !== undefined) {
        // Replace all line items
        await tx
          .delete(invoiceItems)
          .where(
            and(
              eq(invoiceItems.organizationId, organizationId),
              eq(invoiceItems.invoiceId, id)
            )
          );

        if (itemsData.length > 0) {
          const itemsToInsert = itemsData.map((item, index) => ({
            ...item,
            invoiceId: id,
            organizationId,
            orderIndex: item.orderIndex ?? index,
          }));

          currentItems = await tx
            .insert(invoiceItems)
            .values(itemsToInsert)
            .returning();
        }
      } else {
        currentItems = await tx
          .select()
          .from(invoiceItems)
          .where(
            and(
              eq(invoiceItems.organizationId, organizationId),
              eq(invoiceItems.invoiceId, id)
            )
          )
          .orderBy(invoiceItems.orderIndex);
      }

      const [customer] = await tx
        .select()
        .from(customers)
        .where(
          and(
            eq(customers.organizationId, organizationId),
            eq(customers.id, updatedInvoice.customerId)
          )
        )
        .limit(1);

      let salesOrder = null;
      if (updatedInvoice.salesOrderId) {
        const [so] = await tx
          .select()
          .from(salesOrders)
          .where(
            and(
              eq(salesOrders.organizationId, organizationId),
              eq(salesOrders.id, updatedInvoice.salesOrderId)
            )
          )
          .limit(1);
        salesOrder = so || null;
      }

      return {
        invoice: updatedInvoice,
        customer: customer || null,
        salesOrder,
        items: currentItems,
      };
    });
  }

  // ─── Update Status ──────────────────────────────────────────────────────────
  async updateStatus(
    organizationId: string,
    id: string,
    status: InvoiceStatus
  ): Promise<InvoiceEntity | undefined> {
    const [updated] = await db
      .update(invoices)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(invoices.organizationId, organizationId), eq(invoices.id, id)))
      .returning();
    return updated;
  }

  // ─── Record Payment (updates amountPaid + amountDue, auto-sets PAID) ─────────
  async recordPayment(
    organizationId: string,
    id: string,
    additionalAmount: number
  ): Promise<InvoiceEntity | undefined> {
    return await db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(invoices)
        .where(and(eq(invoices.organizationId, organizationId), eq(invoices.id, id)))
        .limit(1);

      if (!current) return undefined;

      const newAmountPaid = Number(current.amountPaid) + additionalAmount;
      const newAmountDue = Math.max(0, Number(current.totalAmount) - newAmountPaid);
      const newStatus: InvoiceStatus =
        newAmountDue <= 0 ? 'PAID' : current.status;

      const [updated] = await tx
        .update(invoices)
        .set({
          amountPaid: newAmountPaid,
          amountDue: newAmountDue,
          status: newStatus,
          updatedAt: new Date(),
        })
        .where(and(eq(invoices.organizationId, organizationId), eq(invoices.id, id)))
        .returning();

      return updated;
    });
  }

  // ─── Delete ─────────────────────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(invoices)
      .where(and(eq(invoices.organizationId, organizationId), eq(invoices.id, id)))
      .returning();
    return result.length > 0;
  }
}
