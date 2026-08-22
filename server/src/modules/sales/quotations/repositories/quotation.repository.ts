import { eq, sql, desc, or, ilike, and, gte, lte } from 'drizzle-orm';
import { db } from '../../../../database/db';
import {
  quotations,
  quotationItems,
  QuotationEntity,
  NewQuotationEntity,
  QuotationItemEntity,
  NewQuotationItemEntity,
  QuotationStatus,
} from '../../../../database/schema/quotations';
import { customers, CustomerEntity } from '../../../../database/schema/customers';
import { QuotationQueryDto } from '../dto/quotation.dto';

export interface QuotationWithCustomerRow {
  quotation: QuotationEntity;
  customer: CustomerEntity | null;
  itemCount: number;
}

export interface QuotationDetailResult {
  quotation: QuotationEntity;
  customer: CustomerEntity | null;
  items: QuotationItemEntity[];
}

export class QuotationRepository {
  // ─── Find All with Pagination & Filters ─────────────────────────────────────
  async findAll(
    organizationId: string,
    query: QuotationQueryDto
  ): Promise<{ items: QuotationWithCustomerRow[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(quotations.organizationId, organizationId)];

    if (query.search) {
      conditions.push(
        or(
          ilike(quotations.quotationNumber, `%${query.search}%`),
          ilike(customers.name, `%${query.search}%`),
          ilike(customers.customerCode, `%${query.search}%`)
        )
      );
    }

    if (query.status) {
      conditions.push(eq(quotations.status, query.status));
    }

    if (query.customerId) {
      conditions.push(eq(quotations.customerId, query.customerId));
    }

    if (query.dateFrom) {
      conditions.push(gte(quotations.issueDate, new Date(query.dateFrom)));
    }

    if (query.dateTo) {
      conditions.push(lte(quotations.issueDate, new Date(query.dateTo)));
    }

    const whereClause = and(...conditions);

    // Query list of quotations joined with customer
    const rows = await db
      .select({
        quotation: quotations,
        customer: customers,
      })
      .from(quotations)
      .leftJoin(customers, eq(quotations.customerId, customers.id))
      .where(whereClause)
      .orderBy(desc(quotations.createdAt))
      .limit(limit)
      .offset(offset);

    // Count total matching records
    const [countResult] = await db
      .select({ count: sql<number>`count(distinct ${quotations.id})` })
      .from(quotations)
      .leftJoin(customers, eq(quotations.customerId, customers.id))
      .where(whereClause);

    // Fetch item counts for returned quotations
    const quoteIds = rows.map((r) => r.quotation.id);
    const itemCountsMap = new Map<string, number>();

    if (quoteIds.length > 0) {
      const itemCounts = await db
        .select({
          quotationId: quotationItems.quotationId,
          count: sql<number>`count(*)`,
        })
        .from(quotationItems)
        .where(
          and(
            eq(quotationItems.organizationId, organizationId),
            sql`${quotationItems.quotationId} IN ${quoteIds}`
          )
        )
        .groupBy(quotationItems.quotationId);

      for (const ic of itemCounts) {
        itemCountsMap.set(ic.quotationId, Number(ic.count || 0));
      }
    }

    const items: QuotationWithCustomerRow[] = rows.map((r) => ({
      quotation: r.quotation,
      customer: r.customer,
      itemCount: itemCountsMap.get(r.quotation.id) || 0,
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
  ): Promise<QuotationDetailResult | undefined> {
    const [quoteWithCustomer] = await db
      .select({
        quotation: quotations,
        customer: customers,
      })
      .from(quotations)
      .leftJoin(customers, eq(quotations.customerId, customers.id))
      .where(
        and(eq(quotations.organizationId, organizationId), eq(quotations.id, id))
      )
      .limit(1);

    if (!quoteWithCustomer) {
      return undefined;
    }

    const items = await db
      .select()
      .from(quotationItems)
      .where(
        and(
          eq(quotationItems.organizationId, organizationId),
          eq(quotationItems.quotationId, id)
        )
      )
      .orderBy(quotationItems.orderIndex, quotationItems.createdAt);

    return {
      quotation: quoteWithCustomer.quotation,
      customer: quoteWithCustomer.customer,
      items,
    };
  }

  // ─── Find By Quotation Number ───────────────────────────────────────────────
  async findByNumber(
    organizationId: string,
    quotationNumber: string
  ): Promise<QuotationEntity | undefined> {
    const [item] = await db
      .select()
      .from(quotations)
      .where(
        and(
          eq(quotations.organizationId, organizationId),
          eq(quotations.quotationNumber, quotationNumber)
        )
      )
      .limit(1);
    return item;
  }

  // ─── Generate Sequential Quotation Number (QT-YYYYMM-XXXX) ──────────────────
  async generateNextNumber(organizationId: string): Promise<string> {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const prefix = `QT-${year}${month}-`;

    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(quotations)
      .where(
        and(
          eq(quotations.organizationId, organizationId),
          ilike(quotations.quotationNumber, `${prefix}%`)
        )
      );

    const nextSeq = Number(result?.count || 0) + 1;
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }

  // ─── Transactional Create (Header + Items) ──────────────────────────────────
  async create(
    organizationId: string,
    quotationData: NewQuotationEntity,
    itemsData: Array<
      Omit<NewQuotationItemEntity, 'id' | 'quotationId' | 'organizationId'>
    >
  ): Promise<QuotationDetailResult> {
    return await db.transaction(async (tx) => {
      const [createdQuote] = await tx
        .insert(quotations)
        .values(quotationData)
        .returning();

      let createdItems: QuotationItemEntity[] = [];

      if (itemsData.length > 0) {
        const itemsToInsert = itemsData.map((item, index) => ({
          ...item,
          quotationId: createdQuote.id,
          organizationId,
          orderIndex: item.orderIndex ?? index,
        }));

        createdItems = await tx
          .insert(quotationItems)
          .values(itemsToInsert)
          .returning();
      }

      const [customer] = await tx
        .select()
        .from(customers)
        .where(
          and(
            eq(customers.organizationId, organizationId),
            eq(customers.id, createdQuote.customerId)
          )
        )
        .limit(1);

      return {
        quotation: createdQuote,
        customer: customer || null,
        items: createdItems,
      };
    });
  }

  // ─── Transactional Update (Header + Items Replacement) ──────────────────────
  async update(
    organizationId: string,
    id: string,
    quotationData: Partial<NewQuotationEntity>,
    itemsData?: Array<
      Omit<NewQuotationItemEntity, 'id' | 'quotationId' | 'organizationId'>
    >
  ): Promise<QuotationDetailResult | undefined> {
    return await db.transaction(async (tx) => {
      const [updatedQuote] = await tx
        .update(quotations)
        .set({ ...quotationData, updatedAt: new Date() })
        .where(
          and(eq(quotations.organizationId, organizationId), eq(quotations.id, id))
        )
        .returning();

      if (!updatedQuote) {
        return undefined;
      }

      let currentItems: QuotationItemEntity[] = [];

      if (itemsData !== undefined) {
        // Remove existing items and insert new set
        await tx
          .delete(quotationItems)
          .where(
            and(
              eq(quotationItems.organizationId, organizationId),
              eq(quotationItems.quotationId, id)
            )
          );

        if (itemsData.length > 0) {
          const itemsToInsert = itemsData.map((item, index) => ({
            ...item,
            quotationId: id,
            organizationId,
            orderIndex: item.orderIndex ?? index,
          }));

          currentItems = await tx
            .insert(quotationItems)
            .values(itemsToInsert)
            .returning();
        }
      } else {
        currentItems = await tx
          .select()
          .from(quotationItems)
          .where(
            and(
              eq(quotationItems.organizationId, organizationId),
              eq(quotationItems.quotationId, id)
            )
          )
          .orderBy(quotationItems.orderIndex);
      }

      const [customer] = await tx
        .select()
        .from(customers)
        .where(
          and(
            eq(customers.organizationId, organizationId),
            eq(customers.id, updatedQuote.customerId)
          )
        )
        .limit(1);

      return {
        quotation: updatedQuote,
        customer: customer || null,
        items: currentItems,
      };
    });
  }

  // ─── Update Status ──────────────────────────────────────────────────────────
  async updateStatus(
    organizationId: string,
    id: string,
    status: QuotationStatus
  ): Promise<QuotationEntity | undefined> {
    const [updated] = await db
      .update(quotations)
      .set({ status, updatedAt: new Date() })
      .where(
        and(eq(quotations.organizationId, organizationId), eq(quotations.id, id))
      )
      .returning();
    return updated;
  }

  // ─── Delete (Cascades to Line Items) ────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(quotations)
      .where(
        and(eq(quotations.organizationId, organizationId), eq(quotations.id, id))
      )
      .returning();
    return result.length > 0;
  }
}
