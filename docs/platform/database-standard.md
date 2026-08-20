# PostgreSQL & Drizzle Database Standards

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Applies to:** Platform and all Business Modules (CRM, Sales, Inventory, etc.)

---

## 1. Core Principles

TarunaERP uses **PostgreSQL** with **Drizzle ORM** for type-safe database access. To maintain uniformity across modules developed by independent teams, all database tables and queries must adhere to these standard conventions.

---

## 2. Naming Conventions

### 2.1. Table Naming
- **Plural & snake_case:** Tables must always be pluralized and written in lowercase snake_case.
- **Module Prefixes (where applicable):** Optional for domain disambiguation (e.g., `sales_orders`, `purchase_orders`, `crm_leads`).
- **Junction / Pivot Tables:** Plural combination of both entities (e.g. `role_permissions`, `user_organizations`).

### 2.2. Column Naming
- **PostgreSQL Column Names:** Always `snake_case` (e.g., `first_name`, `order_date`, `organization_id`, `created_at`).
- **Drizzle TypeScript Identifiers:** Always `camelCase` mapped explicitly to the snake_case column:
  ```typescript
  firstName: text('first_name').notNull(),
  organizationId: uuid('organization_id').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  ```

---

## 3. Primary Keys & UUID Strategy

- **Primary Keys:** Every table MUST use a UUID v4 primary key.
- **Generation:** Handled natively by PostgreSQL using `defaultRandom()`.
- **Definition Pattern:**
  ```typescript
  id: uuid('id').defaultRandom().primaryKey(),
  ```

---

## 4. Timestamps & Audit Fields

Every persistent table MUST include standard timestamp tracking:

```typescript
createdAt: timestamp('created_at').defaultNow().notNull(),
updatedAt: timestamp('updated_at').defaultNow().notNull(),
```

For auditable business records, optional actor tracking fields:
```typescript
createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
updatedById: uuid('updated_by_id').references(() => users.id, { onDelete: 'set null' }),
```

---

## 5. Multi-Tenancy (`organization_id`) Convention

- **Tenant Scoping:** All business records belonging to a tenant MUST include `organization_id`:
  ```typescript
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  ```
- **Composite Indexes:** Always index the tenant column alongside primary/lookup fields for query performance:
  ```typescript
  (table) => ({
    orgIdIdx: index('table_org_id_idx').on(table.organizationId),
    orgStatusIdx: index('table_org_status_idx').on(table.organizationId, table.status),
  })
  ```
- *Note for Phase 1:* The `organization_id` convention is established here as a mandatory standard; actual Organization schemas and seeders will be populated during Phase 2.

---

## 6. Foreign Keys & Referential Actions

- Always define explicit foreign keys using Drizzle's `.references()`.
- **Cascade Rules:**
  - Tenant cascade: `{ onDelete: 'cascade' }` when parent organization is removed.
  - User references: `{ onDelete: 'set null' }` or `{ onDelete: 'restrict' }` to preserve audit trails when a user account is removed.
  - Parent-child line items: `{ onDelete: 'cascade' }` (e.g., deleting an invoice deletes its line items).

---

## 7. Soft Deletion Policy

Critical business records (e.g., Invoices, General Ledger, Employees, Orders) must NOT be physically deleted with `DELETE FROM`. Instead, use:
1. **Explicit Status Column:** `status: text('status', { enum: ['DRAFT', 'ACTIVE', 'CANCELLED', 'ARCHIVED'] })`
2. **Nullable Deleted Timestamp:** `deletedAt: timestamp('deleted_at')`

---

## 8. Drizzle Migration Rules

1. **Never edit existing applied migration files:** Once a migration has run against shared databases, never edit its `.sql` file. Generate a new forward migration.
2. **Schema Separation:** Keep module schemas in their respective module folder (`src/modules/<module>/infrastructure/database/schema.ts`) and re-export them in `server/src/database/schema/index.ts`.
3. **Execution Commands:**
   - `npm --prefix server run db:generate` (Generate SQL migration diffs).
   - `npm --prefix server run db:migrate` (Execute pending migrations).
   - `npm --prefix server run db:studio` (Launch visual database UI).
