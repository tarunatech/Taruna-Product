# TarunaERP REST API Specification

> **Base URL:** `http://localhost:5000/api/v1`  
> **Health Check Base URL:** `http://localhost:5000/health`  
> **Format:** JSON  
> **Content-Type:** `application/json`

---

## Authentication & Request Scoping Headers

| Header | Description | Required | Example |
|---|---|---|---|
| `Authorization` | JWT access token obtained via Login / Register / Refresh | Protected endpoints | `Bearer eyJhbGciOi...` |
| `X-Organization-ID` | Active tenant organization UUID (also accepted via route/query where supported) | Tenant-scoped endpoints | `e2a45b81-c7d9-4f32-bb19-4a9b9a6df012` |
| `Content-Type` | MIME type for payload bodies | JSON mutations | `application/json` |

> **Scope Rules:**
> - **Public / Auth (`/health/*`, `/api/v1/auth/register|login|refresh|logout`)**: No `X-Organization-ID` required.
> - **Global User & Recovery (`/api/v1/auth/me|logout-all|change-password`, `POST|GET /api/v1/organizations`, `GET /api/v1/organizations/:organizationId/subscription*`)**: Requires `Authorization`, omits `X-Organization-ID`.
> - **Global Platform Admin (`/api/v1/platform/admin/*`)**: Requires `Authorization` + `platform_role = PLATFORM_OWNER`. Client must **never** send `X-Organization-ID`.
> - **Tenant Endpoints (`/api/v1/dashboard/*`, `/api/v1/me/*`, `/api/v1/roles/*`, `/api/v1/members/*`, `/api/v1/permissions/*`, `/api/v1/platform/*`, `/api/v1/sales/*`, `/api/v1/crm/*`, `/api/v1/purchase/*`, `/api/v1/hr/*`)**: Require both `Authorization` and `X-Organization-ID`.

---

## Authorization, Subscription & Module Enforcement Layers

1. **Global Platform Authority (`requirePlatformRole`)**: Verified against authoritative database `users.platform_role` and `users.status` on every `/platform/admin/*` request.
2. **Organization Context (`requireOrganization`)**: Verifies `ACTIVE` user membership and `ACTIVE` organization status, populating `req.context` (`roleSlugs`, `permissions`).
3. **Subscription & Canonical Entitlements (`requireActiveSubscription`, `requireActiveSubscriptionForMutations`, `requireModule`)**:
   - Domain routers (`/sales`, `/crm`, `/purchase`, `/hr`) enforce `requireActiveSubscription()` and `requireModule('ERP', '<module>')`.
   - Core tenant mutations (`/roles`, `/members`, `/platform/settings`, `/platform/attachments`) enforce `requireActiveSubscriptionForMutations()` (blocking `POST`/`PUT`/`PATCH`/`DELETE` when subscription is expired/cancelled/suspended while permitting read recovery where applicable).
   - Summary & read endpoints (`GET /dashboard/summary`, `GET /me/entitlements`, `GET /organizations/:organizationId/subscription*`) remain accessible when workspaces are expired/restricted so the UI can render exact availability states or Owner recovery guidance.
4. **Organization RBAC (`requirePermission`, `requireAnyPermission`)**: Checks effective organization permissions (system `owner` role resolves full tenant access).

---

## Standard API Response Envelopes

### Success / Single Resource (`200 OK`, `201 Created`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Operation completed successfully",
  "data": {},
  "meta": null,
  "timestamp": "2026-12-07T12:00:00.000Z"
}
```

### Paginated List (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Records retrieved successfully",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "totalPages": 3
  },
  "timestamp": "2026-12-07T12:00:00.000Z"
}
```

### Standard Error (`4xx` / `5xx`)
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Request validation failed",
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "email",
        "message": "Invalid email address",
        "code": "invalid_string"
      }
    ]
  },
  "timestamp": "2026-12-07T12:00:00.000Z"
}
```

> **Canonical `StandardErrorCode` values:** `BAD_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `ORGANIZATION_ACCESS_DENIED`, `ORGANIZATION_SUSPENDED`, `SUBSCRIPTION_REQUIRED`, `SUBSCRIPTION_EXPIRED`, `SUBSCRIPTION_CANCELLED`, `SUBSCRIPTION_SUSPENDED`, `MODULE_NOT_ENTITLED`, `SUBSCRIPTION_INTEGRITY_ERROR`, `RESOURCE_NOT_FOUND`, `CONFLICT`, `VALIDATION_ERROR`, `RATE_LIMIT_EXCEEDED`, `INTERNAL_SERVER_ERROR`, `SERVICE_UNAVAILABLE`.

---

## Table of Contents

1. [Health & System (`/health`)](#1-health--system-health)
2. [Authentication (`/api/v1/auth`)](#2-authentication-apiv1auth)
3. [Organizations & Tenant Subscription Recovery (`/api/v1/organizations`)](#3-organizations--tenant-subscription-recovery-apiv1organizations)
4. [RBAC & Self Context (`/api/v1/roles`, `/members`, `/permissions`, `/me`)](#4-rbac--self-context)
5. [Tenant Workspace Dashboard (`/api/v1/dashboard`)](#5-tenant-workspace-dashboard-apiv1dashboard)
6. [Sales Module (`/api/v1/sales`)](#6-sales-module-apiv1sales)
7. [CRM Module (`/api/v1/crm`)](#7-crm-module-apiv1crm)
8. [Purchase Module (`/api/v1/purchase`)](#8-purchase-module-apiv1purchase)
9. [Human Resources Module (`/api/v1/hr`)](#9-human-resources-module-apiv1hr)
10. [Inventory Module (`server/src/modules/inventory` — Currently Unmounted)](#10-inventory-module-currently-unmounted)
11. [Tenant Platform Modules & Services (`/api/v1/platform`)](#11-tenant-platform-modules--services-apiv1platform)
12. [Platform Owner Global Administration (`/api/v1/platform/admin`)](#12-platform-owner-global-administration-apiv1platformadmin)

---

## 1. Health & System (`/health`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | System operational status, app name, version, environment, uptime seconds, and timestamp |
| `GET` | `/health/live` | Public | Process liveness probe (`status: "alive"`) |
| `GET` | `/health/ready` | Public | Readiness probe executing PostgreSQL connectivity check (`503 SERVICE_UNAVAILABLE` if unreachable) |

---

## 2. Authentication (`/api/v1/auth`)

| Method | Endpoint | Auth | Request Body / Notes |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | `{ email, password, firstName?, lastName?, name? }` (requires `firstName`+`lastName` or `name`) |
| `POST` | `/api/v1/auth/login` | Public | `{ email, password }` |
| `POST` | `/api/v1/auth/refresh` | Public | `{ refreshToken? }` (supports cookie or body refresh token rotation) |
| `POST` | `/api/v1/auth/logout` | Public | Revokes current session / clears auth cookies |
| `GET` | `/api/v1/auth/me` | `requireAuth` | Returns authenticated user identity (`id`, `email`, `firstName`, `lastName`, `platformRole`, etc.) |
| `POST` | `/api/v1/auth/logout-all` | `requireAuth` | Revokes all active sessions for the authenticated user |
| `POST` | `/api/v1/auth/change-password` | `requireAuth` | `{ currentPassword, newPassword }` |

---

## 3. Organizations & Tenant Subscription Recovery (`/api/v1/organizations`)

| Method | Endpoint | Middleware | Description |
|---|---|---|---|
| `POST` | `/api/v1/organizations` | `requireAuth` | Create tenant organization (`{ name, slug?, currency?, timezone?, selectedModules? }`) and provision default Owner + trial/subscription entitlements |
| `GET` | `/api/v1/organizations` | `requireAuth` | List organizations where user has active membership; pass `?includeSuspended=true` to include `SUSPENDED` orgs where the user holds the `owner` role |
| `GET` | `/api/v1/organizations/current` | `requireAuth`, `requireOrganization` | Return resolved `req.context` and active organization details |
| `GET` | `/api/v1/organizations/:organizationId/subscription` | `requireAuth`, `requireOrganizationOwnerRecovery('organizationId')` | Owner recovery read of current subscription summary, effective status, and 7 canonical module entitlements (works even when org or subscription is suspended/expired/cancelled) |
| `GET` | `/api/v1/organizations/:organizationId/subscription/history` | `requireAuth`, `requireOrganizationOwnerRecovery('organizationId')` | Paginated subscription lifecycle history (`?page=1&limit=10`, max limit `50`) |
| `GET` | `/api/v1/organizations/:id` | `requireAuth` | Fetch organization details by ID (for authorized member) |

> **Canonical Product/Module Entitlement Catalog (`SUPPORTED_ENTITLEMENT_CATALOG`):**
> `ERP:sales`, `ERP:crm`, `ERP:purchase`, `ERP:inventory`, `ERP:hr`, `E-COMMERCE:ecommerce`, `WEBSITE:website`.

---

## 4. RBAC & Self Context

All endpoints below require `requireAuth` and `requireOrganization`. Role and Member routes also apply `requireActiveSubscriptionForMutations()`.

### 4.1 Roles (`/api/v1/roles`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/roles` | List organization roles | `platform.role.view` |
| `GET` | `/api/v1/roles/:id` | Get single role with assigned permissions | `platform.role.view` |
| `POST` | `/api/v1/roles` | Create custom role | `platform.role.create` |
| `PATCH` | `/api/v1/roles/:id` | Update role name/description | `platform.role.update` |
| `DELETE` | `/api/v1/roles/:id` | Delete custom role | `platform.role.delete` |
| `PUT` | `/api/v1/roles/:id/permissions` | Replace role permission set | `platform.role.assign` |

### 4.2 Members (`/api/v1/members`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/members` | List members in the active organization | `platform.member.view` |
| `GET` | `/api/v1/members/:membershipId` | Get membership details and roles | `platform.member.view` |
| `POST` | `/api/v1/members/:membershipId/roles` | Assign role to member (`{ roleId }`) | `platform.member.assign_role` |
| `DELETE` | `/api/v1/members/:membershipId/roles/:roleId` | Remove role from member | `platform.member.remove_role` |

### 4.3 Permissions (`/api/v1/permissions`) & Self Context (`/api/v1/me`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/permissions` | List registered permission definitions | `platform.role.view` |
| `GET` | `/api/v1/me/permissions` | Current user's effective permissions & roles in active org | Authenticated member |
| `GET` | `/api/v1/me/entitlements` | Workspace accessibility, `effectiveStatus`, and per-module entitlement flags (`isEnabled`, `isAccessible`) | Authenticated member |

---

## 5. Tenant Workspace Dashboard (`/api/v1/dashboard`)

| Method | Endpoint | Middleware | Description |
|---|---|---|---|
| `GET` | `/api/v1/dashboard/summary` | `requireAuth`, `requireOrganization` | SQL-aggregated workspace summary across `modules.{sales,purchase,hr}` and `team` |

- Intentionally omits blanket `requireActiveSubscription()` so expired/suspended workspaces receive `workspaceAccessible: false`, `effectiveStatus`, and per-module `availability` (`available` | `workspace_restricted` | `module_disabled` | `permission_denied`) without querying unauthorized business tables.
- Multi-currency totals (`outstandingReceivablesByCurrency`, `unpaidBillsByCurrency`, `submittedExpensesByCurrency`) are grouped per currency without synthetic `USD` conversion or fallback; `hasMixedCurrencies: true` nulls the scalar total.

---

## 6. Sales Module (`/api/v1/sales`)

> Router guard: `requireAuth` -> `requireOrganization` -> `requireActiveSubscription()` -> `requireModule('ERP', 'sales')`.

```
Sales Lifecycle:
Customer ──> Quotation ──> Sales Order ──> Invoice ──> Payment
```

### 6.1 Sales Dashboard (`/api/v1/sales/dashboard`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/sales/dashboard/summary` | Sectioned SQL summary (`customers`, `quotations`, `orders`, `invoices`, `payments`) filtered per section permission and multi-currency buckets | Any of: `sales.customer.view`, `sales.order.view`, `sales.invoice.view`, `sales.payment.view` |

### 6.2 Customers (`/api/v1/sales/customers`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/sales/customers` | List customers (`?page=&limit=&search=`) | `sales.customer.view` |
| `GET` | `/api/v1/sales/customers/:id` | Get customer details | `sales.customer.view` |
| `POST` | `/api/v1/sales/customers` | Create customer | `sales.customer.create` |
| `PUT` | `/api/v1/sales/customers/:id` | Update customer | `sales.customer.edit` |
| `DELETE` | `/api/v1/sales/customers/:id` | Soft-delete / deactivate customer | `sales.customer.delete` |

### 6.3 Quotations (`/api/v1/sales/quotations`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/sales/quotations` | List quotations (`?status=&customerId=`) | `sales.order.view` |
| `GET` | `/api/v1/sales/quotations/:id` | Get quotation with line items & customer | `sales.order.view` |
| `POST` | `/api/v1/sales/quotations` | Create quotation | `sales.order.create` |
| `PUT` | `/api/v1/sales/quotations/:id` | Update quotation | `sales.order.create` |
| `PATCH` | `/api/v1/sales/quotations/:id/status` | Update quotation status (`SENT`, `ACCEPTED`, `REJECTED`, `EXPIRED`) | `sales.order.create` |
| `DELETE` | `/api/v1/sales/quotations/:id` | Delete quotation | `sales.order.delete` |

### 6.4 Sales Orders (`/api/v1/sales/orders`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/sales/orders` | List sales orders (`?status=&customerId=&quotationId=`) | `sales.order.view` |
| `GET` | `/api/v1/sales/orders/:id` | Get order with line items | `sales.order.view` |
| `POST` | `/api/v1/sales/orders/from-quotation` | Convert accepted quotation into Sales Order | `sales.order.create` |
| `POST` | `/api/v1/sales/orders` | Create Sales Order directly | `sales.order.create` |
| `PUT` | `/api/v1/sales/orders/:id` | Update Sales Order | `sales.order.update` |
| `PATCH` | `/api/v1/sales/orders/:id/status` | Update status (`CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`) | `sales.order.update` |
| `DELETE` | `/api/v1/sales/orders/:id` | Delete DRAFT/CANCELLED order | `sales.order.delete` |

### 6.5 Invoices (`/api/v1/sales/invoices`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/sales/invoices` | List invoices (`?status=&customerId=&salesOrderId=&overdue=`) | `sales.invoice.view` |
| `GET` | `/api/v1/sales/invoices/:id` | Get invoice details | `sales.invoice.view` |
| `POST` | `/api/v1/sales/invoices/from-sales-order` | Convert Sales Order into Invoice | `sales.invoice.create` |
| `POST` | `/api/v1/sales/invoices` | Create invoice directly | `sales.invoice.create` |
| `PUT` | `/api/v1/sales/invoices/:id` | Update draft invoice | `sales.invoice.update` |
| `PATCH` | `/api/v1/sales/invoices/:id/status` | Update status (`SENT`, `PAID`, `OVERDUE`, `CANCELLED`) | `sales.invoice.update` |
| `PATCH` | `/api/v1/sales/invoices/:id/payment` | Record payment against invoice | `sales.invoice.payment` |
| `DELETE` | `/api/v1/sales/invoices/:id` | Delete DRAFT/CANCELLED invoice | `sales.invoice.delete` |

### 6.6 Payments (`/api/v1/sales/payments`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/sales/payments` | List payments (`?invoiceId=&customerId=&paymentMethod=&status=`) | `sales.payment.view` |
| `GET` | `/api/v1/sales/payments/invoice/:invoiceId` | Get payments for an invoice | `sales.payment.view` |
| `GET` | `/api/v1/sales/payments/:id` | Get payment details | `sales.payment.view` |
| `POST` | `/api/v1/sales/payments` | Record payment (`CASH`, `BANK_TRANSFER`, `CHEQUE`, `ONLINE`, `UPI`) | `sales.payment.create` |
| `PATCH` | `/api/v1/sales/payments/:id/status` | Void or refund payment | `sales.payment.refund` |
| `DELETE` | `/api/v1/sales/payments/:id` | Delete FAILED/VOIDED payment | `sales.payment.delete` |

---

## 7. CRM Module (`/api/v1/crm`)

> Router guard: `requireAuth` -> `requireOrganization` -> `requireActiveSubscription()` -> `requireModule('ERP', 'crm')`.

### 7.1 CRM Dashboard (`/api/v1/crm/dashboard`)
| Method | Endpoint | Query Params | Description | Permission |
|---|---|---|---|---|
| `GET` | `/api/v1/crm/dashboard` | `?period=all\|month\|30d\|quarter` | Unified CRM metrics, stage pipeline, and recent items | `crm.dashboard.view` |
| `GET` | `/api/v1/crm/dashboard/metrics` | `?period=all\|month\|30d\|quarter` | Alias returning CRM metrics payload | `crm.dashboard.view` |
| `GET` | `/api/v1/crm/dashboard/pipeline` | `?period=all\|month\|30d\|quarter` | Alias returning CRM metrics payload | `crm.dashboard.view` |
| `GET` | `/api/v1/crm/dashboard/activities` | `?period=all\|month\|30d\|quarter` | Alias returning CRM metrics payload | `crm.dashboard.view` |

### 7.2 Leads (`/api/v1/crm/leads`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/crm/leads` | List leads | `crm.leads.view` |
| `GET` | `/api/v1/crm/leads/:id` | Get lead by ID | `crm.leads.view` |
| `POST` | `/api/v1/crm/leads` | Create lead | `crm.leads.create` |
| `PUT` | `/api/v1/crm/leads/:id` | Update lead | `crm.leads.update` |
| `POST` | `/api/v1/crm/leads/:id/assign` | Assign lead owner | `crm.leads.assign` |
| `POST` | `/api/v1/crm/leads/:id/convert` | Convert lead into Customer / Contact / Opportunity | `crm.leads.convert` |
| `DELETE` | `/api/v1/crm/leads/:id` | Delete lead | `crm.leads.delete` |

### 7.3 Opportunities (`/api/v1/crm/opportunities`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/crm/opportunities` | List opportunities | `crm.opportunities.view` |
| `GET` | `/api/v1/crm/opportunities/:id` | Get opportunity details | `crm.opportunities.view` |
| `POST` | `/api/v1/crm/opportunities` | Create opportunity | `crm.opportunities.create` |
| `PUT` | `/api/v1/crm/opportunities/:id` | Update opportunity (including stage progression) | `crm.opportunities.update` |
| `DELETE` | `/api/v1/crm/opportunities/:id` | Delete opportunity | `crm.opportunities.delete` |

### 7.4 CRM Customers (`/api/v1/crm/customers`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/crm/customers` | List CRM customer accounts | `crm.customers.view` |
| `GET` | `/api/v1/crm/customers/:id` | Get CRM customer account | `crm.customers.view` |
| `POST` | `/api/v1/crm/customers` | Create CRM customer account | `crm.customers.create` |
| `PUT` | `/api/v1/crm/customers/:id` | Update CRM customer account | `crm.customers.update` |
| `DELETE` | `/api/v1/crm/customers/:id` | Delete CRM customer account | `crm.customers.delete` |

### 7.5 Contacts (`/api/v1/crm/contacts`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/crm/contacts` | List contacts | `crm.contacts.view` |
| `GET` | `/api/v1/crm/contacts/:id` | Get contact by ID | `crm.contacts.view` |
| `POST` | `/api/v1/crm/contacts` | Create contact | `crm.contacts.create` |
| `PUT` | `/api/v1/crm/contacts/:id` | Update contact | `crm.contacts.update` |
| `DELETE` | `/api/v1/crm/contacts/:id` | Delete contact | `crm.contacts.delete` |

### 7.6 Activities (`/api/v1/crm/activities`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/crm/activities` | List CRM activities | `crm.activities.view` |
| `GET` | `/api/v1/crm/activities/:id` | Get activity by ID | `crm.activities.view` |
| `POST` | `/api/v1/crm/activities` | Log activity (`CALL`, `MEETING`, `EMAIL`, `NOTE`, `TASK`) | `crm.activities.create` |
| `PUT` | `/api/v1/crm/activities/:id` | Update activity | `crm.activities.update` |
| `DELETE` | `/api/v1/crm/activities/:id` | Delete activity | `crm.activities.delete` |

### 7.7 Follow-ups (`/api/v1/crm/followups`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/crm/followups` | List follow-ups | `crm.followups.view` |
| `GET` | `/api/v1/crm/followups/:id` | Get follow-up by ID | `crm.followups.view` |
| `POST` | `/api/v1/crm/followups` | Schedule follow-up | `crm.followups.create` |
| `PUT` | `/api/v1/crm/followups/:id` | Update follow-up | `crm.followups.update` |
| `POST` | `/api/v1/crm/followups/:id/complete` | Mark follow-up completed | `crm.followups.update` |
| `DELETE` | `/api/v1/crm/followups/:id` | Delete follow-up | `crm.followups.delete` |

---

## 8. Purchase Module (`/api/v1/purchase`)

> Router guard: `requireAuth` -> `requireOrganization` -> `requireActiveSubscription()` -> `requireModule('ERP', 'purchase')`.

### 8.1 Purchase Dashboard (`/api/v1/purchase/dashboard`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/purchase/dashboard/summary` | Sectioned SQL summary (`suppliers`, `requests`, `orders`, `receipts`, `bills` with outstanding & overdue payables grouped by currency) | Any of: `purchase.supplier.view`, `purchase.request.view`, `purchase.order.view`, `purchase.receipt.view`, `purchase.bill.view` |

### 8.2 Suppliers (`/api/v1/purchase/suppliers`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/purchase/suppliers` | List suppliers | `purchase.supplier.view` |
| `GET` | `/api/v1/purchase/suppliers/:id` | Get supplier details | `purchase.supplier.view` |
| `POST` | `/api/v1/purchase/suppliers` | Create supplier | `purchase.supplier.create` |
| `PUT` | `/api/v1/purchase/suppliers/:id` | Update supplier | `purchase.supplier.edit` |
| `DELETE` | `/api/v1/purchase/suppliers/:id` | Delete supplier | `purchase.supplier.delete` |

### 8.3 Purchase Requests (`/api/v1/purchase/requests`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/purchase/requests` | List purchase requests | `purchase.request.view` |
| `GET` | `/api/v1/purchase/requests/:id` | Get request details | `purchase.request.view` |
| `POST` | `/api/v1/purchase/requests` | Create purchase request | `purchase.request.create` |
| `PUT` | `/api/v1/purchase/requests/:id` | Update purchase request | `purchase.request.update` |
| `PATCH` | `/api/v1/purchase/requests/:id/status` | Transition status (`SUBMITTED`, `APPROVED`, `REJECTED`, etc.) | `purchase.request.approve` |
| `DELETE` | `/api/v1/purchase/requests/:id` | Delete purchase request | `purchase.request.delete` |

### 8.4 Purchase Orders (`/api/v1/purchase/orders`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/purchase/orders` | List purchase orders | `purchase.order.view` |
| `GET` | `/api/v1/purchase/orders/:id` | Get PO details | `purchase.order.view` |
| `POST` | `/api/v1/purchase/orders` | Create purchase order | `purchase.order.create` |
| `PUT` | `/api/v1/purchase/orders/:id` | Update purchase order | `purchase.order.update` |
| `PATCH` | `/api/v1/purchase/orders/:id/status` | Transition PO status | `purchase.order.update` |
| `DELETE` | `/api/v1/purchase/orders/:id` | Delete purchase order | `purchase.order.delete` |

### 8.5 Receipts / GRN (`/api/v1/purchase/receipts`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/purchase/receipts` | List goods receipts | `purchase.receipt.view` |
| `GET` | `/api/v1/purchase/receipts/:id` | Get receipt details | `purchase.receipt.view` |
| `POST` | `/api/v1/purchase/receipts` | Create goods receipt | `purchase.receipt.create` |
| `PUT` | `/api/v1/purchase/receipts/:id` | Update receipt | `purchase.receipt.update` |
| `PATCH` | `/api/v1/purchase/receipts/:id/status` | Update receipt status | `purchase.receipt.update` |
| `DELETE` | `/api/v1/purchase/receipts/:id` | Delete receipt | `purchase.receipt.delete` |

### 8.6 Supplier Bills (`/api/v1/purchase/bills`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/purchase/bills` | List supplier bills | `purchase.bill.view` |
| `GET` | `/api/v1/purchase/bills/:id` | Get supplier bill details | `purchase.bill.view` |
| `POST` | `/api/v1/purchase/bills` | Create supplier bill | `purchase.bill.create` |
| `PUT` | `/api/v1/purchase/bills/:id` | Update supplier bill | `purchase.bill.update` |
| `PATCH` | `/api/v1/purchase/bills/:id/status` | Update bill status | `purchase.bill.update` |
| `POST` | `/api/v1/purchase/bills/:id/payment` | Record payment against supplier bill | `purchase.bill.payment` |
| `DELETE` | `/api/v1/purchase/bills/:id` | Delete supplier bill | `purchase.bill.delete` |

---

## 9. Human Resources Module (`/api/v1/hr`)

> Router guard: `requireAuth` -> `requireOrganization` -> `requireActiveSubscription()` -> `requireModule('ERP', 'hr')`.

### 9.1 HR Dashboard (`/api/v1/hr/dashboard`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/hr/dashboard/summary` | Sectioned SQL summary (`employees`, `departments`, `attendance` for UTC `YYYY-MM-DD`, `leave`, multi-currency `expenses`) | Any of: `hr.employee.view`, `hr.department.view`, `hr.attendance.view`, `hr.leave.view`, `hr.expense.view` |

### 9.2 Departments (`/api/v1/hr/departments`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/hr/departments` | List departments | `hr.department.view` |
| `GET` | `/api/v1/hr/departments/:id` | Get department details | `hr.department.view` |
| `POST` | `/api/v1/hr/departments` | Create department | `hr.department.create` |
| `PUT` | `/api/v1/hr/departments/:id` | Update department | `hr.department.edit` |
| `DELETE` | `/api/v1/hr/departments/:id` | Delete department | `hr.department.delete` |

### 9.3 Employees (`/api/v1/hr/employees`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/hr/employees` | List employees | `hr.employee.view` |
| `GET` | `/api/v1/hr/employees/:id` | Get employee details | `hr.employee.view` |
| `POST` | `/api/v1/hr/employees` | Create employee | `hr.employee.create` |
| `PUT` | `/api/v1/hr/employees/:id` | Update employee | `hr.employee.edit` |
| `PATCH` | `/api/v1/hr/employees/:id/status` | Update employee status | `hr.employee.edit` |
| `DELETE` | `/api/v1/hr/employees/:id` | Delete employee | `hr.employee.delete` |

### 9.4 Attendance (`/api/v1/hr/attendance`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/hr/attendance` | List attendance records | `hr.attendance.view` |
| `GET` | `/api/v1/hr/attendance/:id` | Get attendance record | `hr.attendance.view` |
| `POST` | `/api/v1/hr/attendance` | Record attendance entry | `hr.attendance.create` |
| `PUT` | `/api/v1/hr/attendance/:id` | Update attendance entry | `hr.attendance.edit` |
| `DELETE` | `/api/v1/hr/attendance/:id` | Delete attendance entry | `hr.attendance.delete` |

### 9.5 Leave Management (`/api/v1/hr/leave`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/hr/leave` | List leave requests | `hr.leave.view` |
| `GET` | `/api/v1/hr/leave/:id` | Get leave request | `hr.leave.view` |
| `POST` | `/api/v1/hr/leave` | Submit leave request | `hr.leave.create` |
| `PUT` | `/api/v1/hr/leave/:id` | Update leave request | `hr.leave.create` |
| `PATCH` | `/api/v1/hr/leave/:id/status` | Approve / reject / update leave request status | `hr.leave.approve` |
| `DELETE` | `/api/v1/hr/leave/:id` | Delete leave request | `hr.leave.delete` |

### 9.6 Expenses (`/api/v1/hr/expenses`)
| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `GET` | `/api/v1/hr/expenses` | List expense claims | `hr.expense.view` |
| `GET` | `/api/v1/hr/expenses/:id` | Get expense claim | `hr.expense.view` |
| `POST` | `/api/v1/hr/expenses` | Submit expense claim | `hr.expense.create` |
| `PUT` | `/api/v1/hr/expenses/:id` | Update expense claim | `hr.expense.create` |
| `PATCH` | `/api/v1/hr/expenses/:id/status` | Approve / reject / reimburse expense claim | `hr.expense.approve` |
| `DELETE` | `/api/v1/hr/expenses/:id` | Delete expense claim | `hr.expense.delete` |

---

## 10. Inventory Module *(Currently Unmounted)*

> Sub-routers are implemented under `server/src/modules/inventory/` (`inventoryRouter`), but `inventoryRouter` is not yet mounted in [v1.routes.ts](file:///e:/Codes/TarunaERP/server/src/routes/v1.routes.ts). Planned route groups under `inventoryRouter`:
> - `/categories`: `GET /tree`, `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id`
> - `/warehouses`: `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id/default`, `DELETE /:id`
> - `/products`: `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id`
> - `/stock`: `GET /low-stock`, `GET /product/:productId`, `GET /warehouse/:warehouseId`, `GET /`
> - `/transfers`: `GET /`, `GET /:id`, `POST /`, `PATCH /:id/send`, `PATCH /:id/complete`, `PATCH /:id/cancel`
> - `/adjustments`: `GET /`, `GET /:id`, `POST /`, `PATCH /:id/apply`, `PATCH /:id/cancel`

---

## 11. Tenant Platform Modules & Services (`/api/v1/platform`)

> All tenant platform endpoints below require `requireAuth` and `requireOrganization`. `settings` and `attachments` also enforce `requireActiveSubscriptionForMutations()`.

| Group | Method | Endpoint | Description | Permission |
|---|---|---|---|---|
| Modules | `GET` | `/api/v1/platform/modules` | List registered runtime modules and statuses | `platform.organization.view` or `platform.settings.view` |
| Modules | `GET` | `/api/v1/platform/modules/:id` | Inspect module metadata & permissions count | `platform.settings.view` or `platform.role.view` |
| Settings | `GET` | `/api/v1/platform/settings` | Read org settings (`?module=` optional filter) | `platform.settings.view` |
| Settings | `GET` | `/api/v1/platform/settings/:key` | Get single setting by key | `platform.settings.view` |
| Settings | `PUT` | `/api/v1/platform/settings/:key` | Upsert setting (`{ module?, value }`) | `platform.settings.update` |
| Notifications | `GET` | `/api/v1/platform/notifications` | List notifications (`?isRead=&page=&limit=`) | `platform.notification.view` |
| Notifications | `GET` | `/api/v1/platform/notifications/unread-count` | Unread notifications count | `platform.notification.view` |
| Notifications | `PATCH` | `/api/v1/platform/notifications/:id/read` | Mark single notification read | `platform.notification.update` |
| Notifications | `PATCH` | `/api/v1/platform/notifications/read-all` | Mark all user notifications read | `platform.notification.update` |
| Attachments | `POST` | `/api/v1/platform/attachments` | Upload attachment (`contentBase64`, `filename`, `mimeType`, `entityType`, `entityId`, `module?`, `isPublic?`) | `platform.attachment.create` |
| Attachments | `GET` | `/api/v1/platform/attachments/:id` | Get attachment metadata | `platform.attachment.view` |
| Attachments | `GET` | `/api/v1/platform/attachments/:id/download` | Download raw attachment binary stream | `platform.attachment.view` |
| Attachments | `DELETE` | `/api/v1/platform/attachments/:id` | Delete attachment | `platform.attachment.delete` |
| Activities | `GET` | `/api/v1/platform/activities` | Query entity activity timeline (`?module=&entityType=&entityId=&activityType=&page=&limit=`) | `platform.activity.view` |
| Audit Logs | `GET` | `/api/v1/platform/audit-logs` | Query tenant audit logs (`?module=&entityType=&entityId=&actorUserId=&action=&page=&limit=`) | `platform.audit.view` |

---

## 12. Platform Owner Global Administration (`/api/v1/platform/admin`)

> **Strict Global Boundary:** Every route below runs `requireAuth` -> `requirePlatformRole('PLATFORM_OWNER')`. No `X-Organization-ID` header is accepted or required.

### 12.1 Platform Overview, Users & Modules
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/platform/admin/overview` | Global SaaS telemetry summary: tenants, users, subscriptions breakdown, plans summary, and multi-currency MRR totals |
| `GET` | `/api/v1/platform/admin/users` | Paginated read-only global user directory (`?page=&limit=`, omits credentials/hashes) |
| `GET` | `/api/v1/platform/admin/modules` | Global registered module catalog metadata |

### 12.2 Global Tenant Organizations & Status
| Method | Endpoint | Query / Body | Description |
|---|---|---|---|
| `GET` | `/api/v1/platform/admin/organizations` | `?page=1&limit=20&search=&status=ACTIVE\|SUSPENDED` | List all tenant organizations with member counts and active modules |
| `GET` | `/api/v1/platform/admin/organizations/:organizationId` | — | Full org detail: members, subscription integrity diagnostics, entitlements, history preview, global audit preview |
| `PATCH` | `/api/v1/platform/admin/organizations/:id/status` | `{ status: 'ACTIVE' \| 'SUSPENDED', reason }` | Suspend or activate organization globally with mandatory audit reason |

### 12.3 Organization Subscription Lifecycle & Entitlement Overrides
| Method | Endpoint | Query / Body | Description |
|---|---|---|---|
| `GET` | `/api/v1/platform/admin/organizations/:organizationId/subscriptions` | `?page=1&limit=20` | Current subscription, effective evaluated status, integrity check, and paginated history |
| `POST` | `/api/v1/platform/admin/organizations/:organizationId/subscription/assign-plan` | `{ planId, billingCycle: 'MONTHLY' \| 'YEARLY' \| 'TRIAL', startAt?, periodEnd?, trialDays?, reason }` | Assign plan, supersede active row, sync baseline entitlements (preserving addons/overrides where configured) |
| `POST` | `/api/v1/platform/admin/organizations/:organizationId/subscription/renew` | `{ planId?, billingCycle: 'MONTHLY' \| 'YEARLY', startAt?, periodEnd?, reason }` | Renew subscription into next paid period |
| `POST` | `/api/v1/platform/admin/organizations/:organizationId/subscription/cancel` | `{ reason }` | Immediately cancel current subscription |
| `POST` | `/api/v1/platform/admin/organizations/:organizationId/subscription/schedule-cancel` | `{ reason }` | Schedule end-of-period cancellation |
| `POST` | `/api/v1/platform/admin/organizations/:organizationId/subscription/suspend` | `{ reason }` | Suspend subscription while preserving pre-suspension status |
| `POST` | `/api/v1/platform/admin/organizations/:organizationId/subscription/restore` | `{ reason }` | Restore suspended subscription (or transition to expired/cancelled if period elapsed) |
| `PATCH` | `/api/v1/platform/admin/organizations/:organizationId/entitlements` | `{ productKey, moduleKey, isEnabled, reason }` | Set manual `MANUAL_OVERRIDE` for one canonical entitlement pair |
| `POST` | `/api/v1/platform/admin/organizations/:organizationId/entitlements/reset` | `{ productKey, moduleKey, reason }` | Reset override/addon back to active subscription baseline |

### 12.4 Subscription Plans (`/api/v1/platform/admin/plans`) & Global Audit (`/api/v1/platform/admin/audit-logs`)
| Method | Endpoint | Query / Body | Description |
|---|---|---|---|
| `GET` | `/api/v1/platform/admin/plans` | `?page=1&limit=20&isActive=true\|false&isPublic=true\|false&search=` | List commercial & system subscription plans with subscriber counts |
| `GET` | `/api/v1/platform/admin/plans/:planId` | — | Get single plan detail |
| `POST` | `/api/v1/platform/admin/plans` | `{ code, name, description?, currency, priceMonthlyCents, priceYearlyCents, trialDays?, defaultEntitlements, limits?, isActive?, isPublic?, reason }` | Create commercial plan (`currency` validated against ISO allowlist `USD, INR, EUR, GBP, AED, SGD, AUD, CAD`) |
| `PATCH` | `/api/v1/platform/admin/plans/:planId` | `{ name?, description?, currency?, priceMonthlyCents?, priceYearlyCents?, trialDays?, defaultEntitlements?, limits?, isPublic?, reason }` | Update permitted plan fields with immutable snapshot protection |
| `POST` | `/api/v1/platform/admin/plans/:planId/activate` | `{ reason }` | Activate subscription plan |
| `POST` | `/api/v1/platform/admin/plans/:planId/deactivate` | `{ reason }` | Deactivate plan without disrupting active subscribers |
| `GET` | `/api/v1/platform/admin/audit-logs/preview` | `?limit=6` (max `20`) | Compact global audit feed for Platform Overview dashboard |
| `GET` | `/api/v1/platform/admin/audit-logs` | `?page=1&limit=20&targetType=&targetOrganizationId=&actorUserId=&action=&from=&to=` | Paginated, filterable global platform audit feed |
