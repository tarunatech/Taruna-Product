import { eq, sql, desc, or, ilike, and, isNull } from 'drizzle-orm';
import { db } from '../../../../database/db';
import { categories, CategoryEntity, NewCategoryEntity } from '../../../../database/schema';
import { CategoryQueryDto } from '../dto/category.dto';
import { CategoryTreeItem } from '../types/category.types';

export class CategoryRepository {
  async findAll(
    organizationId: string,
    query: CategoryQueryDto
  ): Promise<{ items: CategoryEntity[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(categories.organizationId, organizationId)];

    if (query.search) {
      conditions.push(
        or(
          ilike(categories.name, `%${query.search}%`),
          ilike(categories.code, `%${query.search}%`)
        )
      );
    }

    if (query.parentId !== undefined) {
      if (query.parentId === null) {
        conditions.push(isNull(categories.parentId));
      } else {
        conditions.push(eq(categories.parentId, query.parentId));
      }
    }

    const whereClause = and(...conditions);

    const items = await db
      .select()
      .from(categories)
      .where(whereClause)
      .orderBy(desc(categories.createdAt))
      .limit(limit)
      .offset(offset);

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(categories)
      .where(whereClause);

    return {
      items,
      total: Number(countResult?.count || 0),
    };
  }

  async findTree(organizationId: string): Promise<CategoryTreeItem[]> {
    const allCategories = await db
      .select()
      .from(categories)
      .where(eq(categories.organizationId, organizationId))
      .orderBy(categories.name);

    const map = new Map<string, CategoryTreeItem>();
    const roots: CategoryTreeItem[] = [];

    for (const cat of allCategories) {
      map.set(cat.id, { ...cat, children: [] });
    }

    for (const cat of allCategories) {
      const item = map.get(cat.id)!;
      if (cat.parentId && map.has(cat.parentId)) {
        map.get(cat.parentId)!.children!.push(item);
      } else {
        roots.push(item);
      }
    }

    return roots;
  }

  async findById(organizationId: string, id: string): Promise<CategoryEntity | undefined> {
    const [item] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.organizationId, organizationId), eq(categories.id, id)));
    return item;
  }

  async findByCode(organizationId: string, code: string): Promise<CategoryEntity | undefined> {
    const [item] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.organizationId, organizationId), eq(categories.code, code)));
    return item;
  }

  async create(data: NewCategoryEntity): Promise<CategoryEntity> {
    const [created] = await db.insert(categories).values(data).returning();
    return created;
  }

  async update(
    organizationId: string,
    id: string,
    data: Partial<NewCategoryEntity>
  ): Promise<CategoryEntity | undefined> {
    const [updated] = await db
      .update(categories)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(categories.organizationId, organizationId), eq(categories.id, id)))
      .returning();
    return updated;
  }

  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(categories)
      .where(and(eq(categories.organizationId, organizationId), eq(categories.id, id)))
      .returning();
    return result.length > 0;
  }
}
