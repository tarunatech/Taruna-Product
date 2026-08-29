# PostgreSQL Database Migrations Guide

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Tooling:** Drizzle ORM / Drizzle Kit

---

## 1. Overview

Database schema migrations in TarunaERP are managed using **Drizzle Kit**. Schema definitions live in TypeScript files under `server/src/database/schema/` (and within module `infrastructure/database/schema.ts` directories), and Drizzle Kit generates declarative SQL migration files in `server/drizzle/`.

---

## 2. Standard Migration Workflow

All migration commands must be run from the repository root or within the `server/` directory:

```bash
# 1. Generate SQL migration files from modified TypeScript schemas
npm --prefix server run db:generate

# 2. Apply pending migrations against the PostgreSQL database
npm --prefix server run db:migrate

# 3. Inspect database tables and records via Drizzle Studio UI
npm --prefix server run db:studio
```

---

## 3. Creating a New Migration (Step-by-Step)

1. **Define / Edit TypeScript Schema:**
   Add or update tables in `src/database/schema/` (or your business module's schema file).
   ```typescript
   export const orders = pgTable('orders', {
     id: uuid('id').defaultRandom().primaryKey(),
     organizationId: uuid('organization_id').notNull(),
     orderNumber: text('order_number').notNull().unique(),
     createdAt: timestamp('created_at').defaultNow().notNull(),
     updatedAt: timestamp('updated_at').defaultNow().notNull(),
   });
   ```
2. **Re-export in Schema Index:**
   Ensure the new table is exported from `server/src/database/schema/index.ts`.
3. **Generate the SQL Migration:**
   ```bash
   npm --prefix server run db:generate
   ```
   Drizzle Kit compares TypeScript schemas with prior snapshots and outputs a new sequential SQL migration file in `server/drizzle/`.
4. **Apply Migration:**
   ```bash
   npm --prefix server run db:migrate
   ```

---

## 4. Production Migration Rules & Best Practices

1. **Immutable Migration History:**
   - NEVER modify or delete existing `.sql` files in `server/drizzle/` once they have been committed or executed on shared environments.
   - Always create a new forward migration if adjustments are needed.
2. **Zero-Downtime & Backward Compatibility:**
   - **Adding Columns:** Always add new columns as nullable (`.nullable()`) or provide a safe default value (`.default(...)`) so old server versions continue to function during rolling deploys.
   - **Dropping Columns (Expand & Contract Pattern):** First stop writing to the column in code -> deploy server -> generate migration to drop column -> deploy migration.
   - **Renaming Columns:** Avoid direct column renames in production. Add the new column, dual-write, backfill, then remove the legacy column.
3. **Index Creation:**
   - In production databases with large datasets, create composite indexes concurrently to avoid table locks.

---

## 5. Rollback Strategy

Drizzle ORM uses a forward-migration philosophy. To roll back changes:
1. Revert or alter the TypeScript schema to the previous desired state.
2. Run `npm --prefix server run db:generate` to generate a compensating forward migration.
3. Apply the compensating migration with `npm --prefix server run db:migrate`.
