import { eq, sql, desc, or, ilike, and, lte } from 'drizzle-orm';
import { db } from '../../../../database/db';
import { stocks, products, warehouses, StockEntity, NewStockEntity } from '../../../../database/schema';
import { StockQueryDto } from '../dto/stock.dto';
import { StockWithDetails } from '../types/stock.types';

export class StockRepository {
  async findAll(
    organizationId: string,
    query: StockQueryDto
  ): Promise<{ items: StockWithDetails[]; total: number }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const offset = (page - 1) * limit;

    const conditions: any[] = [eq(stocks.organizationId, organizationId)];

    if (query.productId) {
      conditions.push(eq(stocks.productId, query.productId));
    }

    if (query.warehouseId) {
      conditions.push(eq(stocks.warehouseId, query.warehouseId));
    }

    if (query.search) {
      conditions.push(
        or(
          ilike(products.name, `%${query.search}%`),
          ilike(products.sku, `%${query.search}%`),
          ilike(warehouses.name, `%${query.search}%`),
          ilike(warehouses.code, `%${query.search}%`)
        )
      );
    }

    if (query.lowStockOnly) {
      conditions.push(lte(stocks.quantityOnHand, products.reorderLevel));
    }

    const whereClause = and(...conditions);

    const rows = await db
      .select({
        stock: stocks,
        product: products,
        warehouse: warehouses,
      })
      .from(stocks)
      .innerJoin(products, eq(stocks.productId, products.id))
      .innerJoin(warehouses, eq(stocks.warehouseId, warehouses.id))
      .where(whereClause)
      .orderBy(desc(stocks.updatedAt))
      .limit(limit)
      .offset(offset);

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(stocks)
      .innerJoin(products, eq(stocks.productId, products.id))
      .innerJoin(warehouses, eq(stocks.warehouseId, warehouses.id))
      .where(whereClause);

    const items: StockWithDetails[] = rows.map((r) => ({
      ...r.stock,
      product: r.product,
      warehouse: r.warehouse,
      isLowStock: r.stock.quantityOnHand <= r.product.reorderLevel,
    }));

    return {
      items,
      total: Number(countResult?.count || 0),
    };
  }

  async findByProductAndWarehouse(
    organizationId: string,
    productId: string,
    warehouseId: string
  ): Promise<StockEntity | undefined> {
    const [item] = await db
      .select()
      .from(stocks)
      .where(
        and(
          eq(stocks.organizationId, organizationId),
          eq(stocks.productId, productId),
          eq(stocks.warehouseId, warehouseId)
        )
      );
    return item;
  }

  async findByProductId(organizationId: string, productId: string): Promise<StockWithDetails[]> {
    const rows = await db
      .select({
        stock: stocks,
        product: products,
        warehouse: warehouses,
      })
      .from(stocks)
      .innerJoin(products, eq(stocks.productId, products.id))
      .innerJoin(warehouses, eq(stocks.warehouseId, warehouses.id))
      .where(and(eq(stocks.organizationId, organizationId), eq(stocks.productId, productId)))
      .orderBy(desc(stocks.quantityOnHand));

    return rows.map((r) => ({
      ...r.stock,
      product: r.product,
      warehouse: r.warehouse,
      isLowStock: r.stock.quantityOnHand <= r.product.reorderLevel,
    }));
  }

  async findByWarehouseId(organizationId: string, warehouseId: string): Promise<StockWithDetails[]> {
    const rows = await db
      .select({
        stock: stocks,
        product: products,
        warehouse: warehouses,
      })
      .from(stocks)
      .innerJoin(products, eq(stocks.productId, products.id))
      .innerJoin(warehouses, eq(stocks.warehouseId, warehouses.id))
      .where(and(eq(stocks.organizationId, organizationId), eq(stocks.warehouseId, warehouseId)))
      .orderBy(desc(stocks.quantityOnHand));

    return rows.map((r) => ({
      ...r.stock,
      product: r.product,
      warehouse: r.warehouse,
      isLowStock: r.stock.quantityOnHand <= r.product.reorderLevel,
    }));
  }

  async upsertStock(
    organizationId: string,
    productId: string,
    warehouseId: string,
    quantityOnHand: number,
    quantityReserved: number = 0
  ): Promise<StockEntity> {
    const quantityAvailable = Math.max(0, quantityOnHand - quantityReserved);

    const [upserted] = await db
      .insert(stocks)
      .values({
        organizationId,
        productId,
        warehouseId,
        quantityOnHand,
        quantityReserved,
        quantityAvailable,
      })
      .onConflictDoUpdate({
        target: [stocks.organizationId, stocks.productId, stocks.warehouseId],
        set: {
          quantityOnHand,
          quantityReserved,
          quantityAvailable,
          updatedAt: new Date(),
        },
      })
      .returning();

    return upserted;
  }

  async adjustStockOnHand(
    organizationId: string,
    productId: string,
    warehouseId: string,
    delta: number
  ): Promise<StockEntity> {
    const existing = await this.findByProductAndWarehouse(organizationId, productId, warehouseId);

    const currentOnHand = existing ? existing.quantityOnHand : 0;
    const currentReserved = existing ? existing.quantityReserved : 0;
    const newOnHand = Math.max(0, currentOnHand + delta);
    const newAvailable = Math.max(0, newOnHand - currentReserved);

    return this.upsertStock(organizationId, productId, warehouseId, newOnHand, currentReserved);
  }
}
