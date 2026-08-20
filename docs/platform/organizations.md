# Organization & Multi-Tenancy Architecture

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Layer:** Platform Tenant Context & Data Isolation

---

## 1. Multi-Tenant Organization Hierarchy

In TarunaERP, the primary boundary of data isolation and billing is the **Organization** (Tenant). Within an organization, operations can further branch into geographical or operational subdivisions.

```
+-------------------------------------------------------------------------+
|                              ORGANIZATION                               |
|            (Legal Entity, Tax ID, Currency, Tenant Boundary)           |
+-------------------------------------------------------------------------+
       |                                                    |
       v                                                    v
+-----------------------------+              +----------------------------+
|           BRANCH            |              |         DEPARTMENT         |
| (Warehouse, Store, Factory) |              |  (Sales, HR, Engineering)  |
+-----------------------------+              +----------------------------+
       \                                                    /
        \                                                  /
         v                                                v
+-------------------------------------------------------------------------+
|                     USERS & ORGANIZATION MEMBERSHIPS                    |
|                (Assigned Roles, Scopes, and Permissions)                |
+-------------------------------------------------------------------------+
                                    |
                                    v
+-------------------------------------------------------------------------+
|                        TENANT BUSINESS DATA                             |
|    (Customers, Orders, Invoices, Items, Ledger, Employees, Tickets)     |
+-------------------------------------------------------------------------+
```

---

## 2. Organization Context Flow

Organization context MUST be resolved securely on the backend server for every authenticated request.

```
Authenticated User (JWT)
          │
          ▼
Organization Membership Table Check
  - Verifies user is an ACTIVE member of the target Organization
          │
          ▼
Tenant Context Resolution (`req.context`)
  - `organizationId`: 'org_123'
  - `userId`: 'usr_456'
  - `branchId`: 'br_789' (optional)
  - `role`: 'SALES_MANAGER'
  - `permissions`: ['sales.order.create', 'sales.order.view', ...]
          │
          ▼
Business Operation Execution (Controllers, Services, Repositories)
  - All DB queries automatically bind `WHERE organization_id = req.context.organizationId`
```

### Critical Security Rule:
> **NEVER trust `organization_id` supplied by the frontend in request bodies or query params.**  
> The backend tenant middleware extracts and verifies the organization ID from the authenticated user session / membership token, and injects it into `req.context.organizationId`.

---

## 3. Database Schema Patterns for Multi-Tenancy

Every business module entity created in PostgreSQL MUST include `organization_id` and composite indexes.

### 3.1. Standard Platform Organization Schema (Conceptual)

```typescript
import { pgTable, text, timestamp, uuid, boolean } from 'drizzle-orm/pg-core';

export const organizations = pgTable('organizations', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  currency: text('currency').default('USD').notNull(),
  timezone: text('timezone').default('UTC').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const organizationMemberships = pgTable('organization_memberships', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  roleId: uuid('role_id').notNull(),
  isDefault: boolean('is_default').default(false).notNull(),
  status: text('status', { enum: ['ACTIVE', 'INVITED', 'SUSPENDED'] }).default('ACTIVE').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
```

### 3.2. Standard Business Entity Table Template (e.g. Customers, Invoices)

```typescript
export const customers = pgTable('customers', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  branchId: uuid('branch_id'), // Optional branch scoping
  name: text('name').notNull(),
  email: text('email'),
  phone: text('phone'),
  taxNumber: text('tax_number'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
```

---

## 4. Repository Query Scoping Contract

All repository queries in business modules MUST enforce tenant isolation at the SQL query level:

```typescript
// Correct Pattern: Enforced Tenant Scoping
export class CustomerRepository {
  async findById(id: string, organizationId: string): Promise<Customer | null> {
    const result = await db
      .select()
      .from(customers)
      .where(and(eq(customers.id, id), eq(customers.organizationId, organizationId)))
      .limit(1);
    return result[0] || null;
  }

  async list(organizationId: string, limit: number, offset: number): Promise<Customer[]> {
    return db
      .select()
      .from(customers)
      .where(eq(customers.organizationId, organizationId))
      .limit(limit)
      .offset(offset);
  }
}
```

---

## 5. Multi-Organization Support & Switching

### 5.1. Multi-Org Support per User
A single user identity (`users` table) can belong to multiple organizations (e.g. Consulting Accountant managing 5 client companies, or Enterprise Owner with 3 subsidiaries).

### 5.2. Organization Switching Flow
1. User requests list of active memberships: `GET /api/v1/organizations/my-organizations`.
2. User selects active organization via frontend dropdown.
3. Client requests an organization session or sends `x-organization-id: <selected_org_id>`.
4. Platform validates user membership in `<selected_org_id>` and sets the active tenant context.

### 5.3. Future Granular Scopes: Branch & Department
- **Branch Context:** Enables filtering inventory and POS registers to specific physical branches (e.g. `Warehouse A` vs `Warehouse B`).
- **Department Context:** Enables HR and purchase approval limits based on department hierarchy.
