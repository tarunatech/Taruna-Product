import { eq, sql, desc, or, ilike, and, gte, lte, inArray } from 'drizzle-orm';
import { db } from '../../../../database/db';
import {
  salesOrders,
  salesOrderItems,
  SalesOrderEntity,
  NewSalesOrderEntity,
  SalesOrderItemEntity,
  NewSalesOrderItemEntity,
  SalesOrderStatus,
} from '../../../../database/schema/salesOrders';
import { customers, CustomerEntity } from '../../../../database/schema/customers';
import { quotations, QuotationEntity } from '../../../../database/schema/quotations';
import { SalesOrderQueryDto } from '../dto/salesOrder.dto';

export interface SalesOrderWithRelationsRow {
  salesOrder: SalesOrderEntity;
  customer: CustomerEntity | null;
  quotation: QuotationEntity | null;
  itemCount: number;
}

export interface SalesOrderDetailResult {
  salesOrder: SalesOrderEntity;
  customer: CustomerEntity | null;
  quotation: QuotationEntity | null;
  items: SalesOrderItemEntity[];
}

export class SalesOrderRepository {
  // ─── Find All with Pagination & Filters ─────────────────────────────────────
  async findAll(
    organizationId: string,
    query: SalesOrderQueryDto
  ): Promise<{ items: SalesOrderWithRelationsRow[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(salesOrders.organizationId, organizationId)];

    if (query.search) {
      conditions.push(
        or(
          ilike(salesOrders.orderNumber, `%${query.search}%`),
          ilike(customers.name, `%${query.search}%`),
          ilike(customers.customerCode, `%${query.search}%`)
        )
      );
    }

    if (query.status) {
      conditions.push(eq(salesOrders.status, query.status));
    }

    if (query.customerId) {
      conditions.push(eq(salesOrders.customerId, query.customerId));
    }

    if (query.quotationId) {
      conditions.push(eq(salesOrders.quotationId, query.quotationId));
    }

    if (query.dateFrom) {
      conditions.push(gte(salesOrders.orderDate, new Date(query.dateFrom)));
    }

    if (query.dateTo) {
      conditions.push(lte(salesOrders.orderDate, new Date(query.dateTo)));
    }

    const whereClause = and(...conditions);

    // Query list of sales orders joined with customer and quotation
    const rows = await db
      .select({
        salesOrder: salesOrders,
        customer: customers,
        quotation: quotations,
      })
      .from(salesOrders)
      .leftJoin(customers, eq(salesOrders.customerId, customers.id))
      .leftJoin(quotations, eq(salesOrders.quotationId, quotations.id))
      .where(whereClause)
      .orderBy(desc(salesOrders.createdAt))
      .limit(limit)
      .offset(offset);

    // Count total matching records
    const [countResult] = await db
      .select({ count: sql<number>`count(distinct ${salesOrders.id})` })
      .from(salesOrders)
      .leftJoin(customers, eq(salesOrders.customerId, customers.id))
      .where(whereClause);

    // Fetch line item counts
    const orderIds = rows.map((r) => r.salesOrder.id);
    const itemCountsMap = new Map<string, number>();

    if (orderIds.length > 0) {
      const itemCounts = await db
        .select({
          salesOrderId: salesOrderItems.salesOrderId,
          count: sql<number>`count(*)`,
        })
        .from(salesOrderItems)
        .where(
          and(
            eq(salesOrderItems.organizationId, organizationId),
            inArray(salesOrderItems.salesOrderId, orderIds)
          )
        )
        .groupBy(salesOrderItems.salesOrderId);

      for (const ic of itemCounts) {
        itemCountsMap.set(ic.salesOrderId, Number(ic.count || 0));
      }
    }

    const items: SalesOrderWithRelationsRow[] = rows.map((r) => ({
      salesOrder: r.salesOrder,
      customer: r.customer,
      quotation: r.quotation,
      itemCount: itemCountsMap.get(r.salesOrder.id) || 0,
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
  ): Promise<SalesOrderDetailResult | undefined> {
    const [orderWithCustomer] = await db
      .select({
        salesOrder: salesOrders,
        customer: customers,
        quotation: quotations,
      })
      .from(salesOrders)
      .leftJoin(customers, eq(salesOrders.customerId, customers.id))
      .leftJoin(quotations, eq(salesOrders.quotationId, quotations.id))
      .where(
        and(eq(salesOrders.organizationId, organizationId), eq(salesOrders.id, id))
      )
      .limit(1);

    if (!orderWithCustomer) {
      return undefined;
    }

    const items = await db
      .select()
      .from(salesOrderItems)
      .where(
        and(
          eq(salesOrderItems.organizationId, organizationId),
          eq(salesOrderItems.salesOrderId, id)
        )
      )
      .orderBy(salesOrderItems.orderIndex, salesOrderItems.createdAt);

    return {
      salesOrder: orderWithCustomer.salesOrder,
      customer: orderWithCustomer.customer,
      quotation: orderWithCustomer.quotation,
      items,
    };
  }

  // ─── Find By Order Number ───────────────────────────────────────────────────
  async findByNumber(
    organizationId: string,
    orderNumber: string
  ): Promise<SalesOrderEntity | undefined> {
    const [item] = await db
      .select()
      .from(salesOrders)
      .where(
        and(
          eq(salesOrders.organizationId, organizationId),
          eq(salesOrders.orderNumber, orderNumber)
        )
      )
      .limit(1);
    return item;
  }

  // ─── Generate Sequential Order Number (SO-YYYYMM-XXXX) ──────────────────────
  async generateNextNumber(organizationId: string): Promise<string> {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const prefix = `SO-${year}${month}-`;

    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(salesOrders)
      .where(
        and(
          eq(salesOrders.organizationId, organizationId),
          ilike(salesOrders.orderNumber, `${prefix}%`)
        )
      );

    const nextSeq = Number(result?.count || 0) + 1;
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }

  // ─── Transactional Create (Header + Items) ──────────────────────────────────
  async create(
    organizationId: string,
    orderData: NewSalesOrderEntity,
    itemsData: Array<
      Omit<NewSalesOrderItemEntity, 'id' | 'salesOrderId' | 'organizationId'>
    >
  ): Promise<SalesOrderDetailResult> {
    return await db.transaction(async (tx) => {
      const [createdOrder] = await tx
        .insert(salesOrders)
        .values(orderData)
        .returning();

      let createdItems: SalesOrderItemEntity[] = [];

      if (itemsData.length > 0) {
        const itemsToInsert = itemsData.map((item, index) => ({
          ...item,
          salesOrderId: createdOrder.id,
          organizationId,
          orderIndex: item.orderIndex ?? index,
        }));

        createdItems = await tx
          .insert(salesOrderItems)
          .values(itemsToInsert)
          .returning();
      }

      const [customer] = await tx
        .select()
        .from(customers)
        .where(
          and(
            eq(customers.organizationId, organizationId),
            eq(customers.id, createdOrder.customerId)
          )
        )
        .limit(1);

      let quotation = null;
      if (createdOrder.quotationId) {
        const [q] = await tx
          .select()
          .from(quotations)
          .where(
            and(
              eq(quotations.organizationId, organizationId),
              eq(quotations.id, createdOrder.quotationId)
            )
          )
          .limit(1);
        quotation = q || null;
      }

      return {
        salesOrder: createdOrder,
        customer: customer || null,
        quotation,
        items: createdItems,
      };
    });
  }

  // ─── Transactional Update (Header + Items Replacement) ──────────────────────
  async update(
    organizationId: string,
    id: string,
    orderData: Partial<NewSalesOrderEntity>,
    itemsData?: Array<
      Omit<NewSalesOrderItemEntity, 'id' | 'salesOrderId' | 'organizationId'>
    >
  ): Promise<SalesOrderDetailResult | undefined> {
    return await db.transaction(async (tx) => {
      const [updatedOrder] = await tx
        .update(salesOrders)
        .set({ ...orderData, updatedAt: new Date() })
        .where(
          and(eq(salesOrders.organizationId, organizationId), eq(salesOrders.id, id))
        )
        .returning();

      if (!updatedOrder) {
        return undefined;
      }

      let currentItems: SalesOrderItemEntity[] = [];

      if (itemsData !== undefined) {
        await tx
          .delete(salesOrderItems)
          .where(
            and(
              eq(salesOrderItems.organizationId, organizationId),
              eq(salesOrderItems.salesOrderId, id)
            )
          );

        if (itemsData.length > 0) {
          const itemsToInsert = itemsData.map((item, index) => ({
            ...item,
            salesOrderId: id,
            organizationId,
            orderIndex: item.orderIndex ?? index,
          }));

          currentItems = await tx
            .insert(salesOrderItems)
            .values(itemsToInsert)
            .returning();
        }
      } else {
        currentItems = await tx
          .select()
          .from(salesOrderItems)
          .where(
            and(
              eq(salesOrderItems.organizationId, organizationId),
              eq(salesOrderItems.salesOrderId, id)
            )
          )
          .orderBy(salesOrderItems.orderIndex);
      }

      const [customer] = await tx
        .select()
        .from(customers)
        .where(
          and(
            eq(customers.organizationId, organizationId),
            eq(customers.id, updatedOrder.customerId)
          )
        )
        .limit(1);

      let quotation = null;
      if (updatedOrder.quotationId) {
        const [q] = await tx
          .select()
          .from(quotations)
          .where(
            and(
              eq(quotations.organizationId, organizationId),
              eq(quotations.id, updatedOrder.quotationId)
            )
          )
          .limit(1);
        quotation = q || null;
      }

      return {
        salesOrder: updatedOrder,
        customer: customer || null,
        quotation,
        items: currentItems,
      };
    });
  }

  // ─── Update Status ──────────────────────────────────────────────────────────
  async updateStatus(
    organizationId: string,
    id: string,
    status: SalesOrderStatus
  ): Promise<SalesOrderEntity | undefined> {
    const [updated] = await db
      .update(salesOrders)
      .set({ status, updatedAt: new Date() })
      .where(
        and(eq(salesOrders.organizationId, organizationId), eq(salesOrders.id, id))
      )
      .returning();
    return updated;
  }

  // ─── Delete ─────────────────────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(salesOrders)
      .where(
        and(eq(salesOrders.organizationId, organizationId), eq(salesOrders.id, id))
      )
      .returning();
    return result.length > 0;
  }
}
