import { db } from '../../../../database/db';
import { followups, FollowupEntity, NewFollowupEntity } from '../../../../database/schema/followups';
import { eq, and, ilike, or, count, desc } from 'drizzle-orm';
import { FollowupFilterQuery } from '../types/followup.types';

export class FollowupRepository {
  async findById(organizationId: string, id: string): Promise<FollowupEntity | null> {
    const [fol] = await db
      .select()
      .from(followups)
      .where(and(eq(followups.organizationId, organizationId), eq(followups.id, id)))
      .limit(1);
    return fol || null;
  }

  async findAll(
    organizationId: string,
    query: FollowupFilterQuery
  ): Promise<{ data: FollowupEntity[]; total: number; page: number; limit: number }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const offset = (page - 1) * limit;

    const conditions = [eq(followups.organizationId, organizationId)];

    if (query.status) {
      conditions.push(eq(followups.status, query.status));
    }
    if (query.priority) {
      conditions.push(eq(followups.priority, query.priority));
    }
    if (query.leadId) {
      conditions.push(eq(followups.leadId, query.leadId));
    }
    if (query.opportunityId) {
      conditions.push(eq(followups.opportunityId, query.opportunityId));
    }
    if (query.customerId) {
      conditions.push(eq(followups.customerId, query.customerId));
    }
    if (query.assignedToId) {
      conditions.push(eq(followups.assignedToId, query.assignedToId));
    }
    if (query.search) {
      const searchPattern = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(followups.title, searchPattern),
          ilike(followups.notes, searchPattern)
        )!
      );
    }

    const whereClause = and(...conditions);

    const [totalResult] = await db.select({ count: count() }).from(followups).where(whereClause);
    const total = Number(totalResult?.count || 0);

    const data = await db
      .select()
      .from(followups)
      .where(whereClause)
      .orderBy(desc(followups.scheduledAt))
      .limit(limit)
      .offset(offset);

    return { data, total, page, limit };
  }

  async create(data: NewFollowupEntity): Promise<FollowupEntity> {
    const [created] = await db.insert(followups).values(data).returning();
    return created;
  }

  async update(
    organizationId: string,
    id: string,
    data: Partial<NewFollowupEntity>
  ): Promise<FollowupEntity | null> {
    const [updated] = await db
      .update(followups)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(followups.organizationId, organizationId), eq(followups.id, id)))
      .returning();
    return updated || null;
  }

  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(followups)
      .where(and(eq(followups.organizationId, organizationId), eq(followups.id, id)))
      .returning();
    return result.length > 0;
  }
}
