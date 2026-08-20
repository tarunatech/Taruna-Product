import { eq, sql, desc, ilike } from 'drizzle-orm';
import { db } from '../../../database/db';
import { features, FeatureEntity, NewFeatureEntity } from '../../../database/schema/features';
import { FeatureQueryDto } from '../dto/feature.dto';

export class FeatureRepository {
  async findAll(query: FeatureQueryDto): Promise<{ items: FeatureEntity[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    let baseQuery = db.select().from(features);

    if (query.search) {
      baseQuery = baseQuery.where(ilike(features.title, `%${query.search}%`)) as any;
    }

    if (query.status) {
      baseQuery = baseQuery.where(eq(features.status, query.status)) as any;
    }

    const items = await baseQuery
      .orderBy(desc(features.createdAt))
      .limit(limit)
      .offset(offset);

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(features);

    return {
      items,
      total: Number(countResult?.count || 0),
    };
  }

  async findById(id: string): Promise<FeatureEntity | undefined> {
    const [item] = await db.select().from(features).where(eq(features.id, id));
    return item;
  }

  async create(data: NewFeatureEntity): Promise<FeatureEntity> {
    const [created] = await db.insert(features).values(data).returning();
    return created;
  }

  async update(id: string, data: Partial<NewFeatureEntity>): Promise<FeatureEntity | undefined> {
    const [updated] = await db
      .update(features)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(features.id, id))
      .returning();
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    const result = await db.delete(features).where(eq(features.id, id)).returning();
    return result.length > 0;
  }
}
