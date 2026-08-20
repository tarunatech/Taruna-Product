# 🛒 Sales Module — Implementation Plan

> **Location:** `server/src/modules/sales/`
> **Base Route:** `/api/v1/sales`
> **Tech Stack:** Express · Drizzle ORM · PostgreSQL · Zod · TypeScript

---

## Overview

The Sales module is the core revenue-tracking system of TarunaERP. It manages the full sales lifecycle:

```
Customer → Quotation → Sales Order → Invoice → Payment
```

Each step is a separate sub-module with its own controller, service, repository, mapper, DTO, validator, and routes — following the existing pattern from the `auth` and `[feature-name]` modules.

---

## Progress Tracker

| Sub-Module | Folder Structure | DB Schema | Full Implementation |
| :--- | :---: | :---: | :---: |
| Customers | ✅ Done | ✅ Done | ⬜ TODO |
| Quotations | ✅ Done | ⬜ TODO | 🟡 Stubbed |
| Sales Orders | ✅ Done | ⬜ TODO | 🟡 Stubbed |
| Invoices | ✅ Done | ⬜ TODO | ⬜ TODO |
| Payments | ✅ Done | ⬜ TODO | ⬜ TODO |
| `app.ts` route mounting | — | — | ⬜ TODO |

---

## 1. Customers (`/api/v1/sales/customers`)

### DB Schema — `customers` ✅ Created
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | PK |
| `organization_id` | `uuid` | nullable |
| `customer_code` | `text` | unique, not null |
| `name` | `text` | not null |
| `email` | `text` | unique, not null |
| `phone` | `text` | nullable |
| `address` | `text` | nullable |
| `city` | `text` | nullable |
| `state` | `text` | nullable |
| `country` | `text` | nullable |
| `postal_code` | `text` | nullable |
| `tax_number` | `text` | nullable |
| `status` | `enum` | `ACTIVE` \| `INACTIVE` \| `BLOCKED` — default `ACTIVE` |
| `created_at` | `timestamp` | auto |
| `updated_at` | `timestamp` | auto |

### API Endpoints
| Method | Route | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/sales/customers` | ✓ | List all customers (paginated, filterable) |
| `GET` | `/api/v1/sales/customers/:id` | ✓ | Get customer by ID |
| `POST` | `/api/v1/sales/customers` | ✓ | Create new customer |
| `PUT` | `/api/v1/sales/customers/:id` | ✓ | Update customer |
| `DELETE` | `/api/v1/sales/customers/:id` | ✓ Admin | Soft delete / block customer |

### What To Build
- [ ] Wire `customer.repository.ts` to Drizzle `customers` table
- [ ] Implement `customer.service.ts` (getAll, getById, create, update, delete)
- [ ] Implement `customer.controller.ts`
- [ ] Write `customer.validator.ts` (Zod schemas)
- [ ] Write `customer.dto.ts` (infer types)
- [ ] Write `customer.mapper.ts` (entity → DTO)
- [ ] Write `customer.routes.ts`

---

## 2. Quotations (`/api/v1/sales/quotations`)

### DB Schema — `quotations` ⬜ To Create
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | PK |
| `quotation_number` | `text` | unique, auto-generated (e.g. QT-0001) |
| `customer_id` | `uuid` | FK → `customers.id` |
| `status` | `enum` | `DRAFT` \| `SENT` \| `ACCEPTED` \| `REJECTED` \| `EXPIRED` |
| `total_amount` | `numeric(12,2)` | default `0` |
| `valid_until` | `timestamp` | nullable |
| `notes` | `text` | nullable |
| `created_by_id` | `uuid` | FK → `users.id` |
| `created_at` | `timestamp` | auto |
| `updated_at` | `timestamp` | auto |

### API Endpoints
| Method | Route | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/sales/quotations` | ✓ | List quotations (filter by status, customer) |
| `GET` | `/api/v1/sales/quotations/:id` | ✓ | Get quotation by ID |
| `POST` | `/api/v1/sales/quotations` | ✓ | Create new quotation |
| `PUT` | `/api/v1/sales/quotations/:id` | ✓ | Update quotation |
| `DELETE` | `/api/v1/sales/quotations/:id` | ✓ | Delete quotation |

### What To Build
- [ ] Create `server/src/database/schema/quotations.ts`
- [ ] Add `export * from './quotations'` to `schema/index.ts`
- [ ] Wire `quotation.repository.ts` to Drizzle `quotations` table
- [ ] Complete `quotation.service.ts`
- [ ] Complete `quotation.controller.ts`

---

## 3. Sales Orders (`/api/v1/sales/orders`)

### DB Schema — `sales_orders` ⬜ To Create
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | PK |
| `order_number` | `text` | unique, auto-generated (e.g. SO-0001) |
| `customer_id` | `uuid` | FK → `customers.id` |
| `quotation_id` | `uuid` | FK → `quotations.id`, nullable |
| `status` | `enum` | `PENDING` \| `CONFIRMED` \| `PROCESSING` \| `SHIPPED` \| `DELIVERED` \| `CANCELLED` |
| `total_amount` | `numeric(12,2)` | default `0` |
| `delivery_date` | `timestamp` | nullable |
| `notes` | `text` | nullable |
| `created_by_id` | `uuid` | FK → `users.id` |
| `created_at` | `timestamp` | auto |
| `updated_at` | `timestamp` | auto |

### API Endpoints
| Method | Route | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/sales/orders` | ✓ | List sales orders (filter by status, customer) |
| `GET` | `/api/v1/sales/orders/:id` | ✓ | Get order by ID |
| `POST` | `/api/v1/sales/orders` | ✓ | Create new sales order |
| `PUT` | `/api/v1/sales/orders/:id` | ✓ | Update order |
| `DELETE` | `/api/v1/sales/orders/:id` | ✓ | Cancel / delete order |

### What To Build
- [ ] Create `server/src/database/schema/salesOrders.ts`
- [ ] Add `export * from './salesOrders'` to `schema/index.ts`
- [ ] Wire `salesOrder.repository.ts` to Drizzle table
- [ ] Complete `salesOrder.service.ts`
- [ ] Complete `salesOrder.controller.ts`

---

## 4. Invoices (`/api/v1/sales/invoices`)

### DB Schema — `invoices` ⬜ To Create
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | PK |
| `invoice_number` | `text` | unique, auto-generated (e.g. INV-0001) |
| `customer_id` | `uuid` | FK → `customers.id` |
| `sales_order_id` | `uuid` | FK → `sales_orders.id`, nullable |
| `status` | `enum` | `DRAFT` \| `SENT` \| `PAID` \| `OVERDUE` \| `CANCELLED` |
| `total_amount` | `numeric(12,2)` | default `0` |
| `amount_paid` | `numeric(12,2)` | default `0` |
| `due_date` | `timestamp` | nullable |
| `notes` | `text` | nullable |
| `created_by_id` | `uuid` | FK → `users.id` |
| `created_at` | `timestamp` | auto |
| `updated_at` | `timestamp` | auto |

### API Endpoints
| Method | Route | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/sales/invoices` | ✓ | List invoices |
| `GET` | `/api/v1/sales/invoices/:id` | ✓ | Get invoice by ID |
| `POST` | `/api/v1/sales/invoices` | ✓ | Create invoice |
| `PUT` | `/api/v1/sales/invoices/:id` | ✓ | Update invoice |
| `DELETE` | `/api/v1/sales/invoices/:id` | ✓ | Cancel invoice |

### What To Build
- [ ] Create `server/src/database/schema/invoices.ts`
- [ ] Add `export * from './invoices'` to `schema/index.ts`
- [ ] Implement full `invoices/` module (all 8 layers)

---

## 5. Payments (`/api/v1/sales/payments`)

### DB Schema — `payments` ⬜ To Create
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | PK |
| `payment_number` | `text` | unique, auto-generated (e.g. PAY-0001) |
| `invoice_id` | `uuid` | FK → `invoices.id` |
| `customer_id` | `uuid` | FK → `customers.id` |
| `amount` | `numeric(12,2)` | not null |
| `payment_method` | `enum` | `CASH` \| `BANK_TRANSFER` \| `CHEQUE` \| `ONLINE` |
| `status` | `enum` | `PENDING` \| `COMPLETED` \| `FAILED` \| `REFUNDED` |
| `payment_date` | `timestamp` | not null |
| `reference` | `text` | nullable (bank ref / cheque no) |
| `notes` | `text` | nullable |
| `created_by_id` | `uuid` | FK → `users.id` |
| `created_at` | `timestamp` | auto |
| `updated_at` | `timestamp` | auto |

### API Endpoints
| Method | Route | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/sales/payments` | ✓ | List payments |
| `GET` | `/api/v1/sales/payments/:id` | ✓ | Get payment by ID |
| `POST` | `/api/v1/sales/payments` | ✓ | Record a payment |
| `PUT` | `/api/v1/sales/payments/:id` | ✓ | Update payment |
| `DELETE` | `/api/v1/sales/payments/:id` | ✓ | Cancel / reverse payment |

### What To Build
- [ ] Create `server/src/database/schema/payments.ts`
- [ ] Add `export * from './payments'` to `schema/index.ts`
- [ ] Implement full `payments/` module (all 8 layers)

---

## 6. Sales Module Router

A top-level router in `server/src/modules/sales/index.ts` will combine all sub-routes:

```ts
import { Router } from 'express';
import { customerRoutes }   from './customers/routes/customer.routes';
import { quotationRoutes }  from './quotations/routes/quotation.routes';
import { salesOrderRoutes } from './orders/routes/salesOrder.routes';
import { invoiceRoutes }    from './invoices/routes/invoice.routes';
import { paymentRoutes }    from './payments/routes/payment.routes';

const salesRouter = Router();

salesRouter.use('/customers',  customerRoutes);
salesRouter.use('/quotations', quotationRoutes);
salesRouter.use('/orders',     salesOrderRoutes);
salesRouter.use('/invoices',   invoiceRoutes);
salesRouter.use('/payments',   paymentRoutes);

export { salesRouter };
```

---

## 7. `app.ts` Route Mounting

After the sales router is ready, mount it in `app.ts`:

```ts
import { salesRouter } from './modules/sales';

// inside createApp()
app.use('/api/v1/sales', salesRouter);
```

---

## 8. DB Schemas Still To Create

| File | Table | Status |
| :--- | :--- | :--- |
| `schema/customers.ts` | `customers` | ✅ Done |
| `schema/quotations.ts` | `quotations` | ⬜ TODO |
| `schema/salesOrders.ts` | `sales_orders` | ⬜ TODO |
| `schema/invoices.ts` | `invoices` | ⬜ TODO |
| `schema/payments.ts` | `payments` | ⬜ TODO |

> After all schemas are created, run:
> ```bash
> npm run db:generate   # generate migration SQL
> npm run db:migrate    # apply to database
> ```

---

## 9. Entity Relationship Diagram

```
users
 └──< quotations   (created_by_id)
 └──< sales_orders (created_by_id)
 └──< invoices     (created_by_id)
 └──< payments     (created_by_id)

customers
 └──< quotations   (customer_id)
 └──< sales_orders (customer_id)
 └──< invoices     (customer_id)
 └──< payments     (customer_id)

quotations
 └──< sales_orders (quotation_id)

sales_orders
 └──< invoices     (sales_order_id)

invoices
 └──< payments     (invoice_id)
```

---

## 10. Recommended Implementation Order

Follow this sequence to respect FK dependencies:

1. ✅ `customers` schema + full module
2. ⬜ `quotations` schema + full module
3. ⬜ `sales_orders` schema + full module
4. ⬜ `invoices` schema + full module
5. ⬜ `payments` schema + full module
6. ⬜ Wire `sales/index.ts` router
7. ⬜ Mount `/api/v1/sales` in `app.ts`
8. ⬜ Run DB migrations
9. ⬜ Write tests (`server/tests/sales.test.ts`)
