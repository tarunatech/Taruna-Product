import { db } from '../../../../database/db';
import { customers, CustomerEntity, NewCustomerEntity } from '../../../../database/schema/customers';
import { eq, and, ilike, or, count, desc } from 'drizzle-orm';
import { CRMCustomerFilterQuery } from '../types/customer.types';

export class CRMCustomerRepository {
  async findById(organizationId: string, id: string): Promise<CustomerEntity | null> {
    const [cust] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.organizationId, organizationId), eq(customers.id, id)))
      .limit(1);
    return cust || null;
  }

  async findByEmail(organizationId: string, email: string): Promise<CustomerEntity | null> {
    const [cust] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.organizationId, organizationId), eq(customers.email, email)))
      .limit(1);
    return cust || null;
  }

  async findAll(
    organizationId: string,
    query: CRMCustomerFilterQuery
  ): Promise<{ data: CustomerEntity[]; total: number; page: number; limit: number }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const offset = (page - 1) * limit;

    const conditions = [eq(customers.organizationId, organizationId)];

    if (query.status) {
      conditions.push(eq(customers.status, query.status));
    }
    if (query.search) {
      const searchPattern = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(customers.name, searchPattern),
          ilike(customers.customerCode, searchPattern),
          ilike(customers.email, searchPattern),
          ilike(customers.phone, searchPattern)
        )!
      );
    }

    const whereClause = and(...conditions);

    const [totalResult] = await db.select({ count: count() }).from(customers).where(whereClause);
    const total = Number(totalResult?.count || 0);

    const data = await db
      .select()
      .from(customers)
      .where(whereClause)
      .orderBy(desc(customers.createdAt))
      .limit(limit)
      .offset(offset);

    return { data, total, page, limit };
  }

  async create(data: NewCustomerEntity): Promise<CustomerEntity> {
    const [created] = await db.insert(customers).values(data).returning();
    return created;
  }

  async update(
    organizationId: string,
    id: string,
    data: Partial<NewCustomerEntity>
  ): Promise<CustomerEntity | null> {
    const [updated] = await db
      .update(customers)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(customers.organizationId, organizationId), eq(customers.id, id)))
      .returning();
    return updated || null;
  }

  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(customers)
      .where(and(eq(customers.organizationId, organizationId), eq(customers.id, id)))
      .returning();
    return result.length > 0;
  }

  async countByOrganization(organizationId: string): Promise<number> {
    const [res] = await db
      .select({ count: count() })
      .from(customers)
      .where(eq(customers.organizationId, organizationId));
    return Number(res?.count || 0);
  }
}
