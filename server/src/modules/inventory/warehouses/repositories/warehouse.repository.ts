import { eq, sql, desc, or, ilike, and, ne } from 'drizzle-orm';
import { db } from '../../../../database/db';
import { warehouses, WarehouseEntity, NewWarehouseEntity } from '../../../../database/schema';
import { WarehouseQueryDto } from '../dto/warehouse.dto';

export class WarehouseRepository {
  async findAll(
    organizationId: string,
    query: WarehouseQueryDto
  ): Promise<{ items: WarehouseEntity[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(warehouses.organizationId, organizationId)];

    if (query.search) {
      conditions.push(
        or(
          ilike(warehouses.name, `%${query.search}%`),
          ilike(warehouses.code, `%${query.search}%`),
          ilike(warehouses.city, `%${query.search}%`)
        )
      );
    }

    if (query.isActive !== undefined) {
      conditions.push(eq(warehouses.isActive, query.isActive));
    }

    const whereClause = and(...conditions);

    const items = await db
      .select()
      .from(warehouses)
      .where(whereClause)
      .orderBy(desc(warehouses.isDefault), desc(warehouses.createdAt))
      .limit(limit)
      .offset(offset);

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(warehouses)
      .where(whereClause);

    return {
      items,
      total: Number(countResult?.count || 0),
    };
  }

  async findById(organizationId: string, id: string): Promise<WarehouseEntity | undefined> {
    const [item] = await db
      .select()
      .from(warehouses)
      .where(and(eq(warehouses.organizationId, organizationId), eq(warehouses.id, id)));
    return item;
  }

  async findByCode(organizationId: string, code: string): Promise<WarehouseEntity | undefined> {
    const [item] = await db
      .select()
      .from(warehouses)
      .where(and(eq(warehouses.organizationId, organizationId), eq(warehouses.code, code)));
    return item;
  }

  async findDefault(organizationId: string): Promise<WarehouseEntity | undefined> {
    const [item] = await db
      .select()
      .from(warehouses)
      .where(and(eq(warehouses.organizationId, organizationId), eq(warehouses.isDefault, true)));
    return item;
  }

  async clearDefaults(organizationId: string, exceptId?: string): Promise<void> {
    const conditions = [eq(warehouses.organizationId, organizationId)];
    if (exceptId) {
      conditions.push(ne(warehouses.id, exceptId));
    }
    await db
      .update(warehouses)
      .set({ isDefault: false, updatedAt: new Date() })
      .where(and(...conditions));
  }

  async count(organizationId: string): Promise<number> {
    const [res] = await db
      .select({ count: sql<number>`count(*)` })
      .from(warehouses)
      .where(eq(warehouses.organizationId, organizationId));
    return Number(res?.count || 0);
  }

  async create(data: NewWarehouseEntity): Promise<WarehouseEntity> {
    const [created] = await db.insert(warehouses).values(data).returning();
    return created;
  }

  async update(
    organizationId: string,
    id: string,
    data: Partial<NewWarehouseEntity>
  ): Promise<WarehouseEntity | undefined> {
    const [updated] = await db
      .update(warehouses)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(warehouses.organizationId, organizationId), eq(warehouses.id, id)))
      .returning();
    return updated;
  }

  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(warehouses)
      .where(and(eq(warehouses.organizationId, organizationId), eq(warehouses.id, id)))
      .returning();
    return result.length > 0;
  }
}
