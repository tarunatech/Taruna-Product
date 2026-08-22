import { db } from '../../../../database/db';
import { activities, ActivityEntity, NewActivityEntity } from '../../../../database/schema/activities';
import { eq, and, ilike, or, count, desc } from 'drizzle-orm';
import { ActivityFilterQuery } from '../types/activity.types';

export class ActivityRepository {
  async findById(organizationId: string, id: string): Promise<ActivityEntity | null> {
    const [act] = await db
      .select()
      .from(activities)
      .where(and(eq(activities.organizationId, organizationId), eq(activities.id, id)))
      .limit(1);
    return act || null;
  }

  async findAll(
    organizationId: string,
    query: ActivityFilterQuery
  ): Promise<{ data: ActivityEntity[]; total: number; page: number; limit: number }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const offset = (page - 1) * limit;

    const conditions = [eq(activities.organizationId, organizationId)];

    if (query.type) {
      conditions.push(eq(activities.type, query.type));
    }
    if (query.leadId) {
      conditions.push(eq(activities.leadId, query.leadId));
    }
    if (query.opportunityId) {
      conditions.push(eq(activities.opportunityId, query.opportunityId));
    }
    if (query.customerId) {
      conditions.push(eq(activities.customerId, query.customerId));
    }
    if (query.performedById) {
      conditions.push(eq(activities.performedById, query.performedById));
    }
    if (query.search) {
      const searchPattern = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(activities.subject, searchPattern),
          ilike(activities.description, searchPattern)
        )!
      );
    }

    const whereClause = and(...conditions);

    const [totalResult] = await db.select({ count: count() }).from(activities).where(whereClause);
    const total = Number(totalResult?.count || 0);

    const data = await db
      .select()
      .from(activities)
      .where(whereClause)
      .orderBy(desc(activities.activityDate))
      .limit(limit)
      .offset(offset);

    return { data, total, page, limit };
  }

  async create(data: NewActivityEntity): Promise<ActivityEntity> {
    const [created] = await db.insert(activities).values(data).returning();
    return created;
  }

  async update(
    organizationId: string,
    id: string,
    data: Partial<NewActivityEntity>
  ): Promise<ActivityEntity | null> {
    const [updated] = await db
      .update(activities)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(activities.organizationId, organizationId), eq(activities.id, id)))
      .returning();
    return updated || null;
  }

  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(activities)
      .where(and(eq(activities.organizationId, organizationId), eq(activities.id, id)))
      .returning();
    return result.length > 0;
  }
}
