# TarunaERP High-Level Architecture

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Layer:** Platform & Enterprise System Topology

---

## 1. System Topology & Architecture Diagram

TarunaERP is designed as a modular, API-first enterprise Business OS. It enables rapid parallel development across independent business modules while strictly isolating core horizontal infrastructure within the Platform layer.

```
+-----------------------------------------------------------------------------------+
|                                 REACT FRONTEND                                    |
|   App Shell | Dynamic Nav | Org Switcher | Theme | Perm Gates | Feature Slices    |
+-----------------------------------------------------------------------------------+
                                         |
                                         | HTTPS (JSON REST API / JWT / Org Context)
                                         v
+-----------------------------------------------------------------------------------+
|                               EXPRESS REST API                                    |
|   Global Middleware (CORS, Request ID, Rate Limit, Auth, Tenant Context, Errors)  |
+-----------------------------------------------------------------------------------+
                      |                                       |
                      v                                       v
+------------------------------------+   +------------------------------------------+
|         PLATFORM SERVICES          |   |            BUSINESS MODULES              |
|  - Identity & Auth (JWT/Sessions)  |   |  - CRM                                   |
|  - Multi-Tenancy & Org Context     |   |  - Sales & Quotations                    |
|  - RBAC & Permission Engine        |   |  - Purchase & Vendors                    |
|  - Event Bus & Outbox Dispatcher   |<--+  - Inventory & Warehousing               |
|  - Audit Log Collector             |   |  - Accounting & Ledger                   |
|  - File & Storage Abstraction      |   |  - HR & Payroll                          |
|  - Multi-Channel Notifications     |   |  - Projects & Manufacturing              |
|  - Settings & Config Management    |   |  - POS & Industry Packs                  |
|  - Module & Menu Registries        |   |                                          |
+------------------------------------+   +------------------------------------------+
                      |                                       |
                      +-------------------+-------------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
|                               PERSISTENCE LAYER                                   |
|                             PostgreSQL Database                                   |
|   (Platform Schemas: orgs, users, roles, perms, audit_logs, files, settings)     |
|   (Module Schemas: crm_*, sales_*, inventory_*, accounting_*, hr_*)              |
+-----------------------------------------------------------------------------------+
                                          |
             +----------------------------+----------------------------+
             |                                                         |
             v                                                         v
+-----------------------------+                           +-------------------------+
|     REDIS (Optional Infra)  |                           |  OBJECT STORAGE (S3)    |
| - Caching & Session Store   |                           | - Raw file blobs        |
| - Pub/Sub & Event Queues    |                           | - Invoices, Receipts    |
| - Rate Limiting counters    |                           | - User document storage |
+-----------------------------+                           +-------------------------+
```

---

## 2. Layer Responsibilities

### 2.1. React Frontend Layer
- **App Shell & Layout:** Root navigation shell (`MainLayout`, `Sidebar`, `Header`), responsive containers, dark/light themes.
- **Platform Contexts:** `AuthProvider`, `OrganizationProvider`, `PermissionContext`, `ToastProvider`.
- **Dynamic Navigation:** Renders sidebar and header links dynamically based on active modules and current user's granted permissions.
- **Domain Feature Slices:** Isolated UI screens, state hooks, and API fetchers for CRM, Sales, Inventory, etc.

### 2.2. Express API Gateway & Middleware Layer
- **Request Pipeline:**
  1. `Request ID Generator`: Injects `x-request-id` into header and logger context.
  2. `CORS & Security`: Origin validation, security headers.
  3. `Authentication`: Validates Bearer JWT, resolves user identity.
  4. `Tenant Context Injection`: Identifies active `organization_id`, validates user membership, and populates `req.context`.
  5. `Route Dispatcher`: Routes traffic to `/api/v1/auth`, `/api/v1/organizations`, `/api/v1/sales`, etc.
  6. `Global Error Handler`: Formats unhandled exceptions and `AppError` subclasses into standard JSON responses.

### 2.3. Platform Services Layer
- Houses horizontal engines: Auth, Organization Management, Role-Based Access Control (RBAC), Event Bus, File Service, Notification Service, Audit Logger, Settings Engine.
- Exposes typed contracts and services for internal consumption by business modules.
- **Rule:** Platform services MUST NEVER import or depend on business module services or tables.

### 2.4. Business Modules Layer
- Encapsulates domain logic (calculations, document generation, business workflows).
- Adheres to the standard modular architecture (`domain`, `application`, `infrastructure`, `presentation`).
- Consumes Platform APIs for multi-tenancy, authorization, files, events, and notifications.

### 2.5. Persistence Layer (PostgreSQL)
- Relational schema managed via Drizzle ORM.
- Strict multi-tenant isolation: all business tables enforce `organization_id` foreign keys and composite indexes `(organization_id, id)`.
- Transaction support across domain operations.

### 2.6. Supporting Infrastructure (Optional / Extensible)
- **Redis:** Used for caching frequently accessed settings/permissions, distributed lock management, and BullMQ/event queuing when scaled horizontally.
- **Object Storage (S3 / MinIO / GCS):** Abstracted through Platform `FileService` for blob storage.
- **Search Engine (Elasticsearch / Meilisearch):** Future extension for full-text search across invoices, leads, and orders.

---

## 3. Dependency Flow & Circular Dependency Prevention

### Strict Dependency Hierarchy:
```
Business Module  ───▶  Platform Contracts & Services  ───▶  Core Infrastructure
```

### Dependency Rules:
1. **Unidirectional:** Dependencies flow from high-level business modules down to the platform layer. The platform layer NEVER depends upward on any business module.
2. **Contract Inversion:** If Platform needs to notify a module of a lifecycle event (e.g. `organization.suspended`), it dispatches an event via the Event Bus. Platform does not call `salesService.deactivate()`.
3. **Cross-Module Decoupling:** Business modules must NOT import code directly from sibling business modules. Inter-module coordination happens strictly via:
   - **Event Bus:** Asynchronous domain events (e.g. `sales.order.approved`).
   - **Public Platform Interfaces:** Generic data registries.

---

## 4. End-to-End Request Lifecycle

```
Client (React)
   │  HTTPS POST /api/v1/sales/orders (Headers: Authorization: Bearer <jwt>, x-org-id: <org_id>)
   ▼
[1] Request ID Middleware (attaches x-request-id)
   ▼
[2] Authentication Middleware (validates JWT, attaches req.user)
   ▼
[3] Tenant Context Middleware (validates user has active membership in x-org-id, attaches req.context.organizationId)
   ▼
[4] RBAC Authorization Middleware (validates req.context has 'sales.order.create' permission)
   ▼
[5] Input Validation Middleware (Zod parses req.body against CreateOrderSchema)
   ▼
[6] Module Controller (SalesOrderController.createOrder)
   ▼
[7] Module Service (SalesOrderService.createOrder)
   │  ├── Calculates order totals, discounts, taxes
   │  ├── Calls SalesOrderRepository.create(data, orgId) -> PostgreSQL
   │  ├── Calls Platform AuditService.log({ action: 'CREATE', entity: 'sales_order', ... })
   │  └── Publishes Event: 'sales.order.created' via Platform EventBus
   ▼
[8] Standard Response Formatter (ApiResponse.created(res, orderDto))
   ▼
Client receives standard JSON response
```
