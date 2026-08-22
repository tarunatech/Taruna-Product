import { db } from '../../../../database/db';
import { opportunities, OpportunityEntity, NewOpportunityEntity } from '../../../../database/schema/opportunities';
import { eq, and, ilike, or, count, desc } from 'drizzle-orm';
import { OpportunityFilterQuery } from '../types/opportunity.types';

export class OpportunityRepository {
  async findById(organizationId: string, id: string): Promise<OpportunityEntity | null> {
    const [opp] = await db
      .select()
      .from(opportunities)
      .where(and(eq(opportunities.organizationId, organizationId), eq(opportunities.id, id)))
      .limit(1);
    return opp || null;
  }

  async findAll(
    organizationId: string,
    query: OpportunityFilterQuery
  ): Promise<{ data: OpportunityEntity[]; total: number; page: number; limit: number }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const offset = (page - 1) * limit;

    const conditions = [eq(opportunities.organizationId, organizationId)];

    if (query.stage) {
      conditions.push(eq(opportunities.stage, query.stage));
    }
    if (query.leadId) {
      conditions.push(eq(opportunities.leadId, query.leadId));
    }
    if (query.customerId) {
      conditions.push(eq(opportunities.customerId, query.customerId));
    }
    if (query.assignedToId) {
      conditions.push(eq(opportunities.assignedToId, query.assignedToId));
    }
    if (query.search) {
      const searchPattern = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(opportunities.name, searchPattern),
          ilike(opportunities.opportunityNumber, searchPattern)
        )!
      );
    }

    const whereClause = and(...conditions);

    const [totalResult] = await db.select({ count: count() }).from(opportunities).where(whereClause);
    const total = Number(totalResult?.count || 0);

    const data = await db
      .select()
      .from(opportunities)
      .where(whereClause)
      .orderBy(desc(opportunities.createdAt))
      .limit(limit)
      .offset(offset);

    return { data, total, page, limit };
  }

  async create(data: NewOpportunityEntity): Promise<OpportunityEntity> {
    const [created] = await db.insert(opportunities).values(data).returning();
    return created;
  }

  async update(
    organizationId: string,
    id: string,
    data: Partial<NewOpportunityEntity>
  ): Promise<OpportunityEntity | null> {
    const [updated] = await db
      .update(opportunities)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(opportunities.organizationId, organizationId), eq(opportunities.id, id)))
      .returning();
    return updated || null;
  }

  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(opportunities)
      .where(and(eq(opportunities.organizationId, organizationId), eq(opportunities.id, id)))
      .returning();
    return result.length > 0;
  }

  async countByOrganization(organizationId: string): Promise<number> {
    const [res] = await db
      .select({ count: count() })
      .from(opportunities)
      .where(eq(opportunities.organizationId, organizationId));
    return Number(res?.count || 0);
  }
}
