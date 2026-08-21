import { eq, sql, desc, or, ilike, and } from 'drizzle-orm';
import { db } from '../../../../database/db';
import { customers, CustomerEntity, NewCustomerEntity } from '../../../../database/schema/customers';
import { CustomerQueryDto } from '../dto/customer.dto';

export class CustomerRepository {
  async findAll(
    organizationId: string,
    query: CustomerQueryDto
  ): Promise<{ items: CustomerEntity[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(customers.organizationId, organizationId)];

    if (query.search) {
      conditions.push(
        or(
          ilike(customers.name, `%${query.search}%`),
          ilike(customers.email, `%${query.search}%`),
          ilike(customers.customerCode, `%${query.search}%`)
        )
      );
    }

    if (query.status) {
      conditions.push(eq(customers.status, query.status));
    }

    if (query.city) {
      conditions.push(ilike(customers.city, `%${query.city}%`));
    }

    if (query.country) {
      conditions.push(ilike(customers.country, `%${query.country}%`));
    }

    const whereClause = and(...conditions);

    const items = await db
      .select()
      .from(customers)
      .where(whereClause)
      .orderBy(desc(customers.createdAt))
      .limit(limit)
      .offset(offset);

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(customers)
      .where(whereClause);

    return {
      items,
      total: Number(countResult?.count || 0),
    };
  }

  async findById(organizationId: string, id: string): Promise<CustomerEntity | undefined> {
    const [item] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.organizationId, organizationId), eq(customers.id, id)));
    return item;
  }

  async findByEmail(organizationId: string, email: string): Promise<CustomerEntity | undefined> {
    const [item] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.organizationId, organizationId), eq(customers.email, email)));
    return item;
  }

  async findByCode(organizationId: string, customerCode: string): Promise<CustomerEntity | undefined> {
    const [item] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.organizationId, organizationId), eq(customers.customerCode, customerCode)));
    return item;
  }

  async create(data: NewCustomerEntity): Promise<CustomerEntity> {
    const [created] = await db
      .insert(customers)
      .values(data)
      .returning();
    return created;
  }

  async update(
    organizationId: string,
    id: string,
    data: Partial<NewCustomerEntity>
  ): Promise<CustomerEntity | undefined> {
    const [updated] = await db
      .update(customers)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(customers.organizationId, organizationId), eq(customers.id, id)))
      .returning();
    return updated;
  }

  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(customers)
      .where(and(eq(customers.organizationId, organizationId), eq(customers.id, id)))
      .returning();
    return result.length > 0;
  }
}

