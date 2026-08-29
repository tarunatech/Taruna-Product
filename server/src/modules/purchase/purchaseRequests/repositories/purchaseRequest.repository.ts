import { eq, sql, desc, or, ilike, and, gte, lte, inArray } from 'drizzle-orm';
import { db } from '../../../../database/db';
import {
  purchaseRequests,
  purchaseRequestItems,
  PurchaseRequestEntity,
  NewPurchaseRequestEntity,
  PurchaseRequestItemEntity,
  NewPurchaseRequestItemEntity,
  PurchaseRequestStatus,
} from '../../../../database/schema';
import { suppliers, SupplierEntity } from '../../../../database/schema';
import { PurchaseRequestQueryDto } from '../dto/purchaseRequest.dto';
import {
  PRDetailResult,
  PRWithRelationsRow,
} from '../mappers/purchaseRequest.mapper';

export class PurchaseRequestRepository {
  // ─── Find All with Pagination & Filters ─────────────────────────────────────
  async findAll(
    organizationId: string,
    query: PurchaseRequestQueryDto
  ): Promise<{ items: PRWithRelationsRow[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(purchaseRequests.organizationId, organizationId)];

    if (query.search) {
      conditions.push(
        or(
          ilike(purchaseRequests.requestNumber, `%${query.search}%`),
          ilike(suppliers.name, `%${query.search}%`)
        )
      );
    }

    if (query.status) {
      conditions.push(eq(purchaseRequests.status, query.status));
    }

    if (query.supplierId) {
      conditions.push(eq(purchaseRequests.supplierId, query.supplierId));
    }

    if (query.dateFrom) {
      conditions.push(gte(purchaseRequests.requestDate, new Date(query.dateFrom)));
    }

    if (query.dateTo) {
      conditions.push(lte(purchaseRequests.requestDate, new Date(query.dateTo)));
    }

    const whereClause = and(...conditions);

    const rows = await db
      .select({
        purchaseRequest: purchaseRequests,
        supplier: suppliers,
      })
      .from(purchaseRequests)
      .leftJoin(suppliers, eq(purchaseRequests.supplierId, suppliers.id))
      .where(whereClause)
      .orderBy(desc(purchaseRequests.createdAt))
      .limit(limit)
      .offset(offset);

    const [countResult] = await db
      .select({ count: sql<number>`count(distinct ${purchaseRequests.id})` })
      .from(purchaseRequests)
      .leftJoin(suppliers, eq(purchaseRequests.supplierId, suppliers.id))
      .where(whereClause);

    // Fetch item counts
    const requestIds = rows.map((r) => r.purchaseRequest.id);
    const itemCountsMap = new Map<string, number>();

    if (requestIds.length > 0) {
      const itemCounts = await db
        .select({
          purchaseRequestId: purchaseRequestItems.purchaseRequestId,
          count: sql<number>`count(*)`,
        })
        .from(purchaseRequestItems)
        .where(
          and(
            eq(purchaseRequestItems.organizationId, organizationId),
            inArray(purchaseRequestItems.purchaseRequestId, requestIds)
          )
        )
        .groupBy(purchaseRequestItems.purchaseRequestId);

      for (const ic of itemCounts) {
        itemCountsMap.set(ic.purchaseRequestId, Number(ic.count || 0));
      }
    }

    const items: PRWithRelationsRow[] = rows.map((r) => ({
      purchaseRequest: r.purchaseRequest,
      supplier: r.supplier,
      itemCount: itemCountsMap.get(r.purchaseRequest.id) || 0,
    }));

    return { items, total: Number(countResult?.count || 0) };
  }

  // ─── Find By ID with Line Items ─────────────────────────────────────────────
  async findById(
    organizationId: string,
    id: string
  ): Promise<PRDetailResult | undefined> {
    const [row] = await db
      .select({ purchaseRequest: purchaseRequests, supplier: suppliers })
      .from(purchaseRequests)
      .leftJoin(suppliers, eq(purchaseRequests.supplierId, suppliers.id))
      .where(and(eq(purchaseRequests.organizationId, organizationId), eq(purchaseRequests.id, id)))
      .limit(1);

    if (!row) return undefined;

    const items = await db
      .select()
      .from(purchaseRequestItems)
      .where(
        and(
          eq(purchaseRequestItems.organizationId, organizationId),
          eq(purchaseRequestItems.purchaseRequestId, id)
        )
      )
      .orderBy(purchaseRequestItems.orderIndex, purchaseRequestItems.createdAt);

    return {
      purchaseRequest: row.purchaseRequest,
      supplier: row.supplier,
      items,
    };
  }

  // ─── Generate Sequential Request Number (PR-YYYYMM-XXXX) ─────────────────
  async generateNextNumber(organizationId: string): Promise<string> {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const prefix = `PR-${year}${month}-`;

    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(purchaseRequests)
      .where(
        and(
          eq(purchaseRequests.organizationId, organizationId),
          ilike(purchaseRequests.requestNumber, `${prefix}%`)
        )
      );

    const nextSeq = Number(result?.count || 0) + 1;
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }

  // ─── Transactional Create (Header + Items) ──────────────────────────────────
  async create(
    organizationId: string,
    requestData: NewPurchaseRequestEntity,
    itemsData: Array<Omit<NewPurchaseRequestItemEntity, 'id' | 'purchaseRequestId' | 'organizationId'>>
  ): Promise<PRDetailResult> {
    return await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(purchaseRequests)
        .values(requestData)
        .returning();

      let createdItems: PurchaseRequestItemEntity[] = [];
      if (itemsData.length > 0) {
        createdItems = await tx
          .insert(purchaseRequestItems)
          .values(
            itemsData.map((item, index) => ({
              ...item,
              purchaseRequestId: created.id,
              organizationId,
              orderIndex: item.orderIndex ?? index,
            }))
          )
          .returning();
      }

      let supplier: SupplierEntity | null = null;
      if (created.supplierId) {
        const [s] = await tx
          .select()
          .from(suppliers)
          .where(and(eq(suppliers.organizationId, organizationId), eq(suppliers.id, created.supplierId)))
          .limit(1);
        supplier = s || null;
      }

      return { purchaseRequest: created, supplier, items: createdItems };
    });
  }

  // ─── Transactional Update (Header + Items Replacement) ──────────────────────
  async update(
    organizationId: string,
    id: string,
    requestData: Partial<NewPurchaseRequestEntity>,
    itemsData?: Array<Omit<NewPurchaseRequestItemEntity, 'id' | 'purchaseRequestId' | 'organizationId'>>
  ): Promise<PRDetailResult | undefined> {
    return await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(purchaseRequests)
        .set({ ...requestData, updatedAt: new Date() })
        .where(and(eq(purchaseRequests.organizationId, organizationId), eq(purchaseRequests.id, id)))
        .returning();

      if (!updated) return undefined;

      let currentItems: PurchaseRequestItemEntity[] = [];

      if (itemsData !== undefined) {
        await tx.delete(purchaseRequestItems).where(
          and(
            eq(purchaseRequestItems.organizationId, organizationId),
            eq(purchaseRequestItems.purchaseRequestId, id)
          )
        );
        if (itemsData.length > 0) {
          currentItems = await tx
            .insert(purchaseRequestItems)
            .values(
              itemsData.map((item, index) => ({
                ...item,
                purchaseRequestId: id,
                organizationId,
                orderIndex: item.orderIndex ?? index,
              }))
            )
            .returning();
        }
      } else {
        currentItems = await tx
          .select()
          .from(purchaseRequestItems)
          .where(
            and(
              eq(purchaseRequestItems.organizationId, organizationId),
              eq(purchaseRequestItems.purchaseRequestId, id)
            )
          )
          .orderBy(purchaseRequestItems.orderIndex);
      }

      let supplier: SupplierEntity | null = null;
      if (updated.supplierId) {
        const [s] = await tx
          .select()
          .from(suppliers)
          .where(and(eq(suppliers.organizationId, organizationId), eq(suppliers.id, updated.supplierId)))
          .limit(1);
        supplier = s || null;
      }

      return { purchaseRequest: updated, supplier, items: currentItems };
    });
  }

  // ─── Update Status ──────────────────────────────────────────────────────────
  async updateStatus(
    organizationId: string,
    id: string,
    status: PurchaseRequestStatus
  ): Promise<PurchaseRequestEntity | undefined> {
    const [updated] = await db
      .update(purchaseRequests)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(purchaseRequests.organizationId, organizationId), eq(purchaseRequests.id, id)))
      .returning();
    return updated;
  }

  // ─── Delete ─────────────────────────────────────────────────────────────────
  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(purchaseRequests)
      .where(and(eq(purchaseRequests.organizationId, organizationId), eq(purchaseRequests.id, id)))
      .returning();
    return result.length > 0;
  }
}
