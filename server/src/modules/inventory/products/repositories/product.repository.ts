import { eq, sql, desc, or, ilike, and } from 'drizzle-orm';
import { db } from '../../../../database/db';
import { products, categories, stocks, ProductEntity, NewProductEntity } from '../../../../database/schema';
import { ProductQueryDto } from '../dto/product.dto';
import { ProductWithDetails } from '../types/product.types';

export class ProductRepository {
  async findAll(
    organizationId: string,
    query: ProductQueryDto
  ): Promise<{ items: ProductWithDetails[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(products.organizationId, organizationId)];

    if (query.search) {
      conditions.push(
        or(
          ilike(products.name, `%${query.search}%`),
          ilike(products.sku, `%${query.search}%`),
          ilike(products.description, `%${query.search}%`)
        )
      );
    }

    if (query.categoryId) {
      conditions.push(eq(products.categoryId, query.categoryId));
    }

    if (query.status) {
      conditions.push(eq(products.status, query.status));
    }

    const whereClause = and(...conditions);

    const rows = await db
      .select({
        product: products,
        category: categories,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(whereClause)
      .orderBy(desc(products.createdAt))
      .limit(limit)
      .offset(offset);

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(products)
      .where(whereClause);

    const items: ProductWithDetails[] = rows.map((r) => ({
      ...r.product,
      category: r.category,
    }));

    return {
      items,
      total: Number(countResult?.count || 0),
    };
  }

  async findById(organizationId: string, id: string): Promise<ProductWithDetails | undefined> {
    const [row] = await db
      .select({
        product: products,
        category: categories,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(eq(products.organizationId, organizationId), eq(products.id, id)));

    if (!row) return undefined;

    // Aggregate stock for this product across warehouses
    const [stockAgg] = await db
      .select({
        totalOnHand: sql<number>`COALESCE(SUM(${stocks.quantityOnHand}), 0)`,
        totalReserved: sql<number>`COALESCE(SUM(${stocks.quantityReserved}), 0)`,
        totalAvailable: sql<number>`COALESCE(SUM(${stocks.quantityAvailable}), 0)`,
      })
      .from(stocks)
      .where(and(eq(stocks.organizationId, organizationId), eq(stocks.productId, id)));

    return {
      ...row.product,
      category: row.category,
      stockSummary: {
        totalOnHand: Number(stockAgg?.totalOnHand || 0),
        totalReserved: Number(stockAgg?.totalReserved || 0),
        totalAvailable: Number(stockAgg?.totalAvailable || 0),
      },
    };
  }

  async findBySku(organizationId: string, sku: string): Promise<ProductEntity | undefined> {
    const [item] = await db
      .select()
      .from(products)
      .where(and(eq(products.organizationId, organizationId), eq(products.sku, sku)));
    return item;
  }

  async create(data: NewProductEntity): Promise<ProductEntity> {
    const [created] = await db.insert(products).values(data).returning();
    return created;
  }

  async update(
    organizationId: string,
    id: string,
    data: Partial<NewProductEntity>
  ): Promise<ProductEntity | undefined> {
    const [updated] = await db
      .update(products)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(products.organizationId, organizationId), eq(products.id, id)))
      .returning();
    return updated;
  }

  async delete(organizationId: string, id: string): Promise<boolean> {
    const result = await db
      .delete(products)
      .where(and(eq(products.organizationId, organizationId), eq(products.id, id)))
      .returning();
    return result.length > 0;
  }
}
