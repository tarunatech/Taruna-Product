import { eq, sql, desc, or, ilike, and } from 'drizzle-orm';
import { db } from '../../../../database/db';
import { suppliers, SupplierEntity, NewSupplierEntity } from '../../../../database/schema';
import { SupplierQueryDto } from '../dto/supplier.dto';

export class SupplierRepository {
  async findAll(
    organizationId: string,
    query: SupplierQueryDto
  ): Promise<{ items: SupplierEntity[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(suppliers.organizationId, organizationId)];

    if (query.search) {
      conditions.push(
        or(
          ilike(suppliers.name, `%${query.search}%`),
          ilike(suppliers.email, `%${query.search}%`),
          ilike(suppliers.supplierCode, `%${query.search}%`)
        )
      );
    }

    if (query.status) {
      conditions.push(eq(suppliers.status, query.status));
    }

    if (query.city) {
      conditions.push(ilike(suppliers.city, `%${query.city}%`));
    }

    if (query.country) {
      conditions.push(ilike(suppliers.country, `%${query.country}%`));
    }

    const whereClause = and(...conditions);

    const items = await db
      .select()
      .from(suppliers)
      .where(whereClause)
      .orderBy(desc(suppliers.createdAt))
      .limit(limit)
      .offset(offset);

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(suppliers)
      .where(whereClause);

    return {
      items,
      total: Number(countResult?.count || 0),
    };
  }

  async findById(organizationId: string, id: string): Promise<SupplierEntity | undefined> {
    const [item] = await db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.organizationId, organizationId), eq(suppliers.id, id)));
    return item;
  }

  async findByEmail(organizationId: string, email: string): Promise<SupplierEntity | undefined> {
    const [item] = await db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.organizationId, organizationId), eq(suppliers.email, email)));
    return item;
  }

  async findByCode(organizationId: string, supplierCode: string): Promise<SupplierEntity | undefined> {
    const [item] = await db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.organizationId, organizationId), eq(suppliers.supplierCode, supplierCode)));
    return item;
  }

  async create(data: NewSupplierEntity): Promise<SupplierEntity> {
    const [created] = await db
      .insert(suppliers)
      .values(data)
      .returning();
    return created;
  }

  async update(
    organizationId: string,
    id: string,
    data: Partial<NewSupplierEntity>
  ): Promise<SupplierEntity | undefined> {
    const [updated] = await db
      .update(suppliers)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(suppliers.organizationId, organizationId), eq(suppliers.id, id)))
      .returning();
    return updated;
  }

  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(suppliers)
      .where(and(eq(suppliers.organizationId, organizationId), eq(suppliers.id, id)))
      .returning();
    return result.length > 0;
  }
}
