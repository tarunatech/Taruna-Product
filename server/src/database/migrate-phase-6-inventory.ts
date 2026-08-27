import { pool } from './db';
import { logger } from '../common/utils/logger';

export async function migratePhase6Inventory() {
  const client = await pool.connect();
  try {
    logger.info('Running Phase 6 Inventory database schema synchronization...');

    await client.query(`
      -- 1. Create Categories table
      CREATE TABLE IF NOT EXISTS "inventory_categories" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE CASCADE NOT NULL,
        "name" text NOT NULL,
        "code" text NOT NULL,
        "description" text,
        "parent_id" uuid,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        "updated_at" timestamp with time zone DEFAULT now() NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS "categories_org_code_idx" ON "inventory_categories" ("organization_id", "code");
      CREATE INDEX IF NOT EXISTS "categories_org_id_idx" ON "inventory_categories" ("organization_id");

      -- 2. Create Warehouses table
      CREATE TABLE IF NOT EXISTS "inventory_warehouses" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE CASCADE NOT NULL,
        "code" text NOT NULL,
        "name" text NOT NULL,
        "address" text,
        "city" text,
        "state" text,
        "country" text,
        "postal_code" text,
        "is_default" boolean DEFAULT false NOT NULL,
        "is_active" boolean DEFAULT true NOT NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        "updated_at" timestamp with time zone DEFAULT now() NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS "warehouses_org_code_idx" ON "inventory_warehouses" ("organization_id", "code");
      CREATE INDEX IF NOT EXISTS "warehouses_org_id_idx" ON "inventory_warehouses" ("organization_id");

      -- 3. Create Products table
      CREATE TABLE IF NOT EXISTS "inventory_products" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE CASCADE NOT NULL,
        "sku" text NOT NULL,
        "name" text NOT NULL,
        "description" text,
        "category_id" uuid REFERENCES "inventory_categories"("id") ON DELETE SET NULL,
        "unit_of_measure" text DEFAULT 'PCS' NOT NULL,
        "cost_price" double precision DEFAULT 0 NOT NULL,
        "selling_price" double precision DEFAULT 0 NOT NULL,
        "currency" varchar(3) DEFAULT 'USD' NOT NULL,
        "tax_rate" double precision DEFAULT 0 NOT NULL,
        "reorder_level" double precision DEFAULT 0 NOT NULL,
        "status" text DEFAULT 'ACTIVE' NOT NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        "updated_at" timestamp with time zone DEFAULT now() NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS "products_org_sku_idx" ON "inventory_products" ("organization_id", "sku");
      CREATE INDEX IF NOT EXISTS "products_org_category_idx" ON "inventory_products" ("organization_id", "category_id");
      CREATE INDEX IF NOT EXISTS "products_org_status_idx" ON "inventory_products" ("organization_id", "status");

      -- 4. Create Stocks table
      CREATE TABLE IF NOT EXISTS "inventory_stocks" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE CASCADE NOT NULL,
        "product_id" uuid REFERENCES "inventory_products"("id") ON DELETE CASCADE NOT NULL,
        "warehouse_id" uuid REFERENCES "inventory_warehouses"("id") ON DELETE CASCADE NOT NULL,
        "quantity_on_hand" double precision DEFAULT 0 NOT NULL,
        "quantity_reserved" double precision DEFAULT 0 NOT NULL,
        "quantity_available" double precision DEFAULT 0 NOT NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        "updated_at" timestamp with time zone DEFAULT now() NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS "stocks_org_prod_wh_idx" ON "inventory_stocks" ("organization_id", "product_id", "warehouse_id");
      CREATE INDEX IF NOT EXISTS "stocks_org_product_idx" ON "inventory_stocks" ("organization_id", "product_id");
      CREATE INDEX IF NOT EXISTS "stocks_org_warehouse_idx" ON "inventory_stocks" ("organization_id", "warehouse_id");

      -- 5. Create Stock Transfers table
      CREATE TABLE IF NOT EXISTS "inventory_stock_transfers" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE CASCADE NOT NULL,
        "transfer_number" text NOT NULL,
        "source_warehouse_id" uuid REFERENCES "inventory_warehouses"("id") ON DELETE RESTRICT NOT NULL,
        "destination_warehouse_id" uuid REFERENCES "inventory_warehouses"("id") ON DELETE RESTRICT NOT NULL,
        "status" text DEFAULT 'DRAFT' NOT NULL,
        "transfer_date" timestamp with time zone DEFAULT now() NOT NULL,
        "received_date" timestamp with time zone,
        "notes" text,
        "created_by_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        "updated_at" timestamp with time zone DEFAULT now() NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS "stock_transfers_org_num_idx" ON "inventory_stock_transfers" ("organization_id", "transfer_number");
      CREATE INDEX IF NOT EXISTS "stock_transfers_org_source_wh_idx" ON "inventory_stock_transfers" ("organization_id", "source_warehouse_id");
      CREATE INDEX IF NOT EXISTS "stock_transfers_org_dest_wh_idx" ON "inventory_stock_transfers" ("organization_id", "destination_warehouse_id");
      CREATE INDEX IF NOT EXISTS "stock_transfers_org_status_idx" ON "inventory_stock_transfers" ("organization_id", "status");

      -- 6. Create Stock Transfer Items table
      CREATE TABLE IF NOT EXISTS "inventory_stock_transfer_items" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE CASCADE NOT NULL,
        "transfer_id" uuid REFERENCES "inventory_stock_transfers"("id") ON DELETE CASCADE NOT NULL,
        "product_id" uuid REFERENCES "inventory_products"("id") ON DELETE RESTRICT NOT NULL,
        "quantity" double precision NOT NULL,
        "order_index" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL
      );

      CREATE INDEX IF NOT EXISTS "stock_transfer_items_org_transfer_idx" ON "inventory_stock_transfer_items" ("organization_id", "transfer_id");

      -- 7. Create Stock Adjustments table
      CREATE TABLE IF NOT EXISTS "inventory_stock_adjustments" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE CASCADE NOT NULL,
        "adjustment_number" text NOT NULL,
        "warehouse_id" uuid REFERENCES "inventory_warehouses"("id") ON DELETE RESTRICT NOT NULL,
        "status" text DEFAULT 'DRAFT' NOT NULL,
        "reason" text DEFAULT 'COUNT_DISCREPANCY' NOT NULL,
        "adjustment_date" timestamp with time zone DEFAULT now() NOT NULL,
        "notes" text,
        "created_by_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        "updated_at" timestamp with time zone DEFAULT now() NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS "stock_adjustments_org_num_idx" ON "inventory_stock_adjustments" ("organization_id", "adjustment_number");
      CREATE INDEX IF NOT EXISTS "stock_adjustments_org_wh_idx" ON "inventory_stock_adjustments" ("organization_id", "warehouse_id");
      CREATE INDEX IF NOT EXISTS "stock_adjustments_org_status_idx" ON "inventory_stock_adjustments" ("organization_id", "status");

      -- 8. Create Stock Adjustment Items table
      CREATE TABLE IF NOT EXISTS "inventory_stock_adjustment_items" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE CASCADE NOT NULL,
        "adjustment_id" uuid REFERENCES "inventory_stock_adjustments"("id") ON DELETE CASCADE NOT NULL,
        "productId" uuid REFERENCES "inventory_products"("id") ON DELETE RESTRICT,
        "product_id" uuid REFERENCES "inventory_products"("id") ON DELETE RESTRICT,
        "quantity_before" double precision NOT NULL,
        "quantity_adjusted" double precision NOT NULL,
        "quantity_after" double precision NOT NULL,
        "order_index" integer DEFAULT 0 NOT NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL
      );

      CREATE INDEX IF NOT EXISTS "stock_adjustment_items_org_adj_idx" ON "inventory_stock_adjustment_items" ("organization_id", "adjustment_id");
    `);

    logger.info('Phase 6 Inventory database schema synchronization completed successfully.');
  } catch (error) {
    logger.error('Phase 6 Inventory database migration failed:', error);
    throw error;
  } finally {
    client.release();
  }
}
