import { db } from '../../../../database/db';
import { contacts, ContactEntity, NewContactEntity } from '../../../../database/schema/contacts';
import { eq, and, ilike, or, count, desc } from 'drizzle-orm';
import { ContactFilterQuery } from '../types/contact.types';

export class ContactRepository {
  async findById(organizationId: string, id: string): Promise<ContactEntity | null> {
    const [c] = await db
      .select()
      .from(contacts)
      .where(and(eq(contacts.organizationId, organizationId), eq(contacts.id, id)))
      .limit(1);
    return c || null;
  }

  async findAll(
    organizationId: string,
    query: ContactFilterQuery
  ): Promise<{ data: ContactEntity[]; total: number; page: number; limit: number }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const offset = (page - 1) * limit;

    const conditions = [eq(contacts.organizationId, organizationId)];

    if (query.customerId) {
      conditions.push(eq(contacts.customerId, query.customerId));
    }
    if (query.search) {
      const searchPattern = `%${query.search.trim()}%`;
      conditions.push(
        or(
          ilike(contacts.name, searchPattern),
          ilike(contacts.email, searchPattern),
          ilike(contacts.phone, searchPattern),
          ilike(contacts.roleTitle, searchPattern)
        )!
      );
    }

    const whereClause = and(...conditions);

    const [totalResult] = await db.select({ count: count() }).from(contacts).where(whereClause);
    const total = Number(totalResult?.count || 0);

    const data = await db
      .select()
      .from(contacts)
      .where(whereClause)
      .orderBy(desc(contacts.createdAt))
      .limit(limit)
      .offset(offset);

    return { data, total, page, limit };
  }

  async create(data: NewContactEntity): Promise<ContactEntity> {
    const [created] = await db.insert(contacts).values(data).returning();
    return created;
  }

  async update(
    organizationId: string,
    id: string,
    data: Partial<NewContactEntity>
  ): Promise<ContactEntity | null> {
    const [updated] = await db
      .update(contacts)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(contacts.organizationId, organizationId), eq(contacts.id, id)))
      .returning();
    return updated || null;
  }

  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(contacts)
      .where(and(eq(contacts.organizationId, organizationId), eq(contacts.id, id)))
      .returning();
    return result.length > 0;
  }
}
