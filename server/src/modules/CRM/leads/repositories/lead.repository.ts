import { db } from '../../../../database/db';
import { leads, LeadEntity, NewLeadEntity } from '../../../../database/schema/leads';
import { eq, and, ilike, or, count, desc } from 'drizzle-orm';
import { LeadFilterQuery } from '../types/lead.types';

export class LeadRepository {
  async findById(organizationId: string, id: string): Promise<LeadEntity | null> {
    const [lead] = await db
      .select()
      .from(leads)
      .where(and(eq(leads.organizationId, organizationId), eq(leads.id, id)))
      .limit(1);
    return lead || null;
  }

  async findByNumber(organizationId: string, leadNumber: string): Promise<LeadEntity | null> {
    const [lead] = await db
      .select()
      .from(leads)
      .where(and(eq(leads.organizationId, organizationId), eq(leads.leadNumber, leadNumber)))
      .limit(1);
    return lead || null;
  }

  async findAll(
    organizationId: string,
    query: LeadFilterQuery
  ): Promise<{ data: LeadEntity[]; total: number; page: number; limit: number }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const offset = (page - 1) * limit;

    const conditions = [eq(leads.organizationId, organizationId)];

    if (query.status) {
      conditions.push(eq(leads.status, query.status));
    }
    if (query.source) {
      conditions.push(eq(leads.source, query.source));
    }
    if (query.assignedToId) {
      conditions.push(eq(leads.assignedToId, query.assignedToId));
    }
    if (query.search) {
      const searchPattern = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(leads.title, searchPattern),
          ilike(leads.firstName, searchPattern),
          ilike(leads.lastName, searchPattern),
          ilike(leads.companyName, searchPattern),
          ilike(leads.email, searchPattern),
          ilike(leads.leadNumber, searchPattern)
        )!
      );
    }

    const whereClause = and(...conditions);

    const [totalResult] = await db.select({ count: count() }).from(leads).where(whereClause);
    const total = Number(totalResult?.count || 0);

    const data = await db
      .select()
      .from(leads)
      .where(whereClause)
      .orderBy(desc(leads.createdAt))
      .limit(limit)
      .offset(offset);

    return { data, total, page, limit };
  }

  async create(data: NewLeadEntity): Promise<LeadEntity> {
    const [created] = await db.insert(leads).values(data).returning();
    return created;
  }

  async update(organizationId: string, id: string, data: Partial<NewLeadEntity>): Promise<LeadEntity | null> {
    const [updated] = await db
      .update(leads)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(leads.organizationId, organizationId), eq(leads.id, id)))
      .returning();
    return updated || null;
  }

  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(leads)
      .where(and(eq(leads.organizationId, organizationId), eq(leads.id, id)))
      .returning();
    return result.length > 0;
  }

  async countByOrganization(organizationId: string): Promise<number> {
    const [res] = await db.select({ count: count() }).from(leads).where(eq(leads.organizationId, organizationId));
    return Number(res?.count || 0);
  }
}
