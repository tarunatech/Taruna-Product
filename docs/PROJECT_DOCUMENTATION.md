# TarunaERP — Master Platform & Workflow Documentation

**Document Version:** 1.0.0  
**Platform Status:** Phases 0, 1, 2, 3, 4A, and 4B Completed & 100% Validated (128/128 Tests Passing, 0 TS Errors)  
**Architecture:** Enterprise Modular Monolith with In-Process Event Bus & Multi-Tenant Isolation  
**Target Audience:** Solution Architects, Platform Engineers, Business Module Developers, and System Operators

---

## Table of Contents

1. [Executive Summary & Platform Identity](#1-executive-summary--platform-identity)
2. [Technology Stack & Core Tooling](#2-technology-stack--core-tooling)
3. [Architecture Overview & Layered Monolith Design](#3-architecture-overview--layered-monolith-design)
4. [Platform Core Subsystems (Phases 0–4B)](#4-platform-core-subsystems-phases-04b)
   - [4.1 Backend Foundation & API Standard (Phase 1)](#41-backend-foundation--api-standard-phase-1)
   - [4.2 Identity, Authentication & Multi-Tenancy (Phase 2)](#42-identity-authentication--multi-tenancy-phase-2)
   - [4.3 RBAC & Permission Registry Subsystem (Phase 3)](#43-rbac--permission-registry-subsystem-phase-3)
   - [4.4 Platform Module Registry & Lifecycle Engine (Phase 4A)](#44-platform-module-registry--lifecycle-engine-phase-4a)
   - [4.5 Platform In-Process Event Bus (Phase 4B)](#45-platform-in-process-event-bus-phase-4b)
5. [Domain Modules & Feature Subsystems](#5-domain-modules--feature-subsystems)
   - [5.1 Identity & Organization Management](#51-identity--organization-management)
   - [5.2 Sales & Order Management System](#52-sales--order-management-system)
   - [5.3 Customer Relationship Management (CRM)](#53-customer-relationship-management-crm)
6. [Complete System Workflows & Lifecycle Sequences](#6-complete-system-workflows--lifecycle-sequences)
   - [Workflow 1: Server Startup & Topological Module Bootstrap](#workflow-1-server-startup--topological-module-bootstrap)
   - [Workflow 2: Multi-Tenant Request Lifecycle & Security Verification](#workflow-2-multi-tenant-request-lifecycle--security-verification)
   - [Workflow 3: Asynchronous Event Publishing & Isolated Consumption](#workflow-3-asynchronous-event-publishing--isolated-consumption)
   - [Workflow 4: Sales Quotation-to-Order Conversion & State Progression](#workflow-4-sales-quotation-to-order-conversion--state-progression)
   - [Workflow 5: Reverse-Order Graceful Teardown](#workflow-5-reverse-order-graceful-teardown)
7. [Developer & Contributor Guide](#7-developer--contributor-guide)
   - [7.1 Creating a New Business Module](#71-creating-a-new-business-module)
   - [7.2 Enforcing Multi-Tenant Database Isolation](#72-enforcing-multi-tenant-database-isolation)
   - [7.3 Contributing RBAC Permissions](#73-contributing-rbac-permissions)
   - [7.4 Publishing & Subscribing to Events](#74-publishing--subscribing-to-events)
8. [Database Schema & Multi-Tenancy Architecture](#8-database-schema--multi-tenancy-architecture)
9. [API Envelope & Error Standards](#9-api-envelope--error-standards)
10. [Testing, Validation & Quality Assurance](#10-testing-validation--quality-assurance)

---

## 1. Executive Summary & Platform Identity

**TarunaERP** is an enterprise-grade Business Operating System (Business OS) and ERP platform designed to serve multi-tenant organizations with high performance, strict data isolation, modular extensibility, and zero inter-module direct coupling.

### Key Architectural Pillars:
1. **Modular Monolith:** Single deployable runtime with strong logical module boundaries, preventing spaghetti architecture while avoiding microservice network overhead.
2. **Strict Multi-Tenancy:** Complete tenant isolation at the API middleware, database repository, and event bus layers.
3. **Decoupled Event-Driven Communication:** Modules communicate via an in-process, memory-based Event Bus with payload immutability and error isolation.
4. **Deterministic Topological Lifecycle:** Modules declare dependencies and initialize deterministically using Kahn's topological sort algorithm.
5. **Zero-Trust RBAC:** Centralized Permission Registry with multi-role unioning and protected Owner invariants.

---

## 2. Technology Stack & Core Tooling

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              FRONTEND CLIENT                                │
│  React 18  •  TypeScript  •  Vite  •  Tailwind CSS / Vanilla CSS  •  Axios  │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ HTTP / REST (X-Request-ID, X-Organization-ID)
┌──────────────────────────────────────▼──────────────────────────────────────┐
│                               BACKEND SERVER                                │
│  Node.js (LTS)  •  Express.js  •  TypeScript (Strict Mode)  •  Zod          │
├─────────────────────────────────────────────────────────────────────────────┤
│                          PLATFORM CORE SUBSYSTEMS                           │
│  Module Registry  •  In-Memory Event Bus  •  RBAC Permission Registry       │
├─────────────────────────────────────────────────────────────────────────────┤
│                              DATA PERSISTENCE                               │
│  PostgreSQL  •  Drizzle ORM  •  Connection Pooling (pg.Pool)                │
└─────────────────────────────────────────────────────────────────────────────┘
```

| Component | Technology | Role |
| :--- | :--- | :--- |
| **Runtime** | Node.js v20+ / TypeScript 5+ | Strongly typed server runtime with strict mode |
| **Web Framework** | Express 4.x | Fast, unopinionated routing pipeline with custom middleware |
| **ORM & Database** | Drizzle ORM + PostgreSQL | Type-safe SQL schema definitions, migrations, relational queries |
| **Validation** | Zod | Runtime schema validation for requests, configurations, and manifests |
| **Security & Auth** | bcryptjs + jsonwebtoken (JWT) | Password hashing (salt cost 12), access and refresh token management |
| **Client UI** | React 18 + Vite | Modular feature-sliced SPA with route-level permission gating |
| **Test Runner** | Node.js Native Test Runner (`node:test`) | Fast, zero-dependency integration and unit test execution |

---

## 3. Architecture Overview & Layered Monolith Design

TarunaERP organizes code into three distinct architectural layers:

```
server/src/
├── platform/            <-- PLATFORM CORE (Registry, Event Bus, RBAC, Foundation)
├── common/              <-- SHARED CROSS-CUTTING (Middleware, Errors, Logger, Status)
├── database/            <-- PERSISTENCE LAYER (Drizzle Schemas, Pools, Migrations)
└── modules/             <-- DOMAIN BUSINESS MODULES (Auth, Org, RBAC, Sales, CRM)
```

```
                                  PLATFORM CORE
                                       │
            ┌──────────────────────────┼──────────────────────────┐
            ▼                          ▼                          ▼
     Module Registry          Permission Registry             Event Bus
            │                          │                          │
            │ (Topological Order)      │ (Permission Catalog)     │ (Pub/Sub Messaging)
            ▼                          ▼                          ▼
     ModuleContext ═════════════════════════════════════════════════════
            │
            ├───► Logger (Structured Winston/Pino logger)
            ├───► Database (Drizzle ORM Instance)
            ├───► Config (Validated Environment Config)
            ├───► PermissionRegistry (Register & Verify RBAC)
            ├───► ModuleRegistry (Read-only Module Inspection)
            └───► EventBus (publish / subscribe / unsubscribe)
            │
            ▼
 ┌──────────────────────┬──────────────────────┬──────────────────────┐
 ▼                      ▼                      ▼                      ▼
CRM Module         Sales Module           Inventory Module       Accounting Module
(/api/v1/crm/*)    (/api/v1/sales/*)      (/api/v1/inventory/*)  (/api/v1/accounting/*)
```

---

## 4. Platform Core Subsystems (Phases 0–4B)

### 4.1 Backend Foundation & API Standard (Phase 1)
- **Standard API Envelope:** All HTTP endpoints return uniform JSON payloads (`ApiSuccessResponse`, `ApiListResponse`, `ApiErrorResponse`).
- **Error Hierarchy:** Root `AppError` with derived classes (`NotFoundError`, `BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `ConflictError`, `ValidationError`).
- **Health & Readiness Endpoints:**
  - `GET /health`: Liveness probe.
  - `GET /health/ready`: Deep database latency and connectivity probe.
- **Request Tracing:** `requestIdMiddleware` generates or propagates `X-Request-ID` across logs and events.

### 4.2 Identity, Authentication & Multi-Tenancy (Phase 2)
- **JWT Authentication:** Dual-token strategy with short-lived Access Tokens (15m) and Refresh Tokens (7d).
- **Tenant Context (`requireOrganization`):**
  - Requires `X-Organization-ID` header for all tenant-scoped routes.
  - Verifies user's active membership in the target organization.
  - Populates `req.context` (`organizationId`, `userId`, `roleId`, `permissions`).
  - Strict tenant isolation guarantees that User in Org A cannot access or mutate Org B data.

### 4.3 RBAC & Permission Registry Subsystem (Phase 3)
- **Central Permission Catalog:** In-memory `PermissionRegistry` holds all registered permission keys.
- **Permission Format:** `<module>.<resource>.<action>` (e.g. `sales.order.create`).
- **Multi-Role Union:** If a user has multiple roles, their effective permissions are computed as the union (`Set`) of all permissions across their active roles.
- **Owner Protection Invariants:**
  - System `Owner` role has implicit superuser privileges.
  - An organization must retain at least one Owner (cannot delete or demote the last Owner).
  - System default roles (`Owner`, `Admin`, `Member`, `Viewer`) are protected from deletion or modification.

### 4.4 Platform Module Registry & Lifecycle Engine (Phase 4A)
- **Module Contract (`PlatformModule`):** Defines `id`, `name`, `version`, `dependencies`, `permissions`, `initialize()`, `shutdown()`, and `registerRoutes()`.
- **Topological Sorting:** Resolves initialization order deterministically using Kahn's algorithm. Missing dependencies throw `ModuleDependencyError`; cycles throw `ModuleCircularDependencyError` with the exact path.
- **Lifecycle State Machine:**
  `REGISTERED` ➔ `INITIALIZING` ➔ `READY` (or `FAILED`) ➔ `SHUTTING_DOWN` ➔ `STOPPED`.
- **Namespace Route Mounting:** Sub-routers are mounted dynamically under `/api/v1/:moduleId/*`.
- **Module Inspection API:** `GET /api/v1/platform/modules` and `GET /api/v1/platform/modules/:id`.

### 4.5 Platform In-Process Event Bus (Phase 4B)
- **Contract (`PlatformEvent`):** Strongly-typed event envelope with `eventId`, `eventName`, `version`, `occurredAt`, `organizationId`, `actor`, `correlationId`, `payload`, `idempotencyKey`.
- **Regex Naming Validation:** Strict `/^[a-z][a-z0-9_-]*\.[a-z][a-z0-9_-]*\.[a-z][a-z0-9_-]+$/`.
- **Event Immutability:** Envelopes and payloads are deep-frozen (`Object.freeze`) prior to subscriber delivery.
- **Concurrent Error Isolation:** Handlers execute via `Promise.allSettled()`. One failing subscriber never prevents other subscribers from executing or crashes the publisher.
- **Lifecycle Cleanup:** Subscriptions tagged with `{ moduleId }` are automatically disposed upon `module.shutdown()`.

---

## 5. Domain Modules & Feature Subsystems

### 5.1 Identity & Organization Management
- `server/src/modules/auth/`: Registration, login, password hashing, JWT refresh, profile management.
- `server/src/modules/organization/`: Tenant workspace creation, membership invitations, multi-tenant switching.
- `server/src/modules/rbac/`: Custom role CRUD, role-permission mappings, member role assignments.

### 5.2 Sales & Order Management System
Located at `server/src/modules/sales/`:
- **Customers:** Customer profile CRUD (`/api/v1/sales/customers`).
- **Quotations:** Quotation drafting, itemized pricing, tax calculation, and status progression (`DRAFT` ➔ `SENT` ➔ `ACCEPTED` / `REJECTED` ➔ `EXPIRED`).
- **Sales Orders:** Itemized sales orders with automatic calculation of line item subtotals, tax, and order totals.
- **1-Click Conversion:** `POST /api/v1/sales/orders/from-quotation` transforms an `ACCEPTED` quotation into a confirmed sales order.
- **Fulfillment State Machine:** `DRAFT` ➔ `CONFIRMED` ➔ `PROCESSING` ➔ `SHIPPED` ➔ `DELIVERED` (or `CANCELLED`). Terminal states block further edits or deletions.

### 5.3 Customer Relationship Management (CRM)
Located at `server/src/modules/CRM/`:
- Lead capture, stage pipelines, opportunity tracking, and conversion to customer accounts.

---

## 6. Complete System Workflows & Lifecycle Sequences

### Workflow 1: Server Startup & Topological Module Bootstrap

```mermaid
sequenceDiagram
    autonumber
    participant S as Server Entry (server.ts)
    participant DB as PostgreSQL Database
    participant MR as Module Registry
    participant DR as Dependency Resolver
    participant PR as Permission Registry
    participant EB as Platform Event Bus
    participant M as Business Modules

    S->>DB: Check database connection & pool latency
    DB-->>S: Connection OK (latency < 10ms)
    S->>MR: Register platform modules (crm, sales, rbac, etc.)
    MR->>DR: Resolve initialization order (Kahn's Algorithm)
    DR-->>MR: Topological order: [crm, sales, ...]
    
    loop For each module in topological order
        MR->>M: Set state INITIALIZING
        MR->>PR: Register module.permissions
        MR->>MR: Mount module.registerRoutes(/api/v1/:moduleId/*)
        MR->>M: Invoke module.initialize(ModuleContext)
        M->>EB: Register module subscriptions (with moduleId)
        M-->>MR: Initialization Complete
        MR->>M: Set state READY
    end
    
    S->>S: Express HTTP Server listens on port 5000
    Note over S: Platform is ready to receive requests
```

---

### Workflow 2: Multi-Tenant Request Lifecycle & Security Verification

```mermaid
sequenceDiagram
    autonumber
    participant Client as Frontend Client
    participant Express as Express Pipeline
    participant AuthMW as requireAuth
    participant OrgMW as requireOrganization
    participant RbacMW as requirePermission
    participant Ctrl as Sales Controller
    participant Svc as Sales Service
    participant Repo as Sales Repository
    participant DB as PostgreSQL

    Client->>Express: POST /api/v1/sales/orders (Headers: Bearer Token, X-Org-ID: org_123, X-Request-ID: req_abc)
    Express->>AuthMW: Validate JWT Access Token
    AuthMW-->>Express: req.auth = { userId: "usr_456" }
    Express->>OrgMW: Check membership in org_123
    OrgMW-->>Express: req.context = { organizationId: "org_123", permissions: ["sales.order.create"] }
    Express->>RbacMW: Check permission "sales.order.create"
    RbacMW-->>Express: Permission Granted
    Express->>Ctrl: createOrder(req, res)
    Ctrl->>Svc: execute(dto, context)
    Svc->>Repo: insert(orderData, organizationId)
    Repo->>DB: INSERT INTO sales_orders WHERE organization_id = 'org_123'
    DB-->>Repo: Saved Record
    Repo-->>Svc: Domain Entity
    Svc-->>Ctrl: SalesOrderResponseDTO
    Ctrl-->>Client: 201 Created (ApiSuccessResponse Envelope)
```

---

### Workflow 3: Asynchronous Event Publishing & Isolated Consumption

```mermaid
sequenceDiagram
    autonumber
    participant Sales as Sales Service
    participant Bus as InMemoryEventBus
    participant Audit as Audit Handler
    participant Inv as Inventory Handler (Failing)
    participant Notif as Notification Handler

    Sales->>Bus: publish("sales.order.created", payload, org_123)
    Note over Bus: Validate name & orgId, deep freeze payload
    
    par Concurrent Execution (Promise.allSettled)
        Bus->>Audit: handler(frozenEvent)
        Audit-->>Bus: 200 OK (Audit entry logged)
    and
        Bus->>Inv: handler(frozenEvent)
        Inv--xBus: Error: "Inventory DB lock" (Caught & logged)
    and
        Bus->>Notif: handler(frozenEvent)
        Notif-->>Bus: 200 OK (Email dispatched)
    end
    
    Bus-->>Sales: Publish Complete (Sales service unaffected by Inventory error)
```

---

### Workflow 4: Sales Quotation-to-Order Conversion & State Progression

```mermaid
stateDiagram-v2
    [*] --> QuotationDraft: Create Quotation
    QuotationDraft --> QuotationSent: Send to Customer
    QuotationSent --> QuotationAccepted: Customer Accepts
    QuotationSent --> QuotationRejected: Customer Declines
    
    state "1-Click Conversion" as Conv {
        QuotationAccepted --> SalesOrderConfirmed: POST /api/v1/sales/orders/from-quotation
    }
    
    SalesOrderConfirmed --> OrderProcessing: Warehouse Processing
    OrderProcessing --> OrderShipped: Dispatch Carrier
    OrderShipped --> OrderDelivered: Proof of Delivery
    
    OrderDelivered --> [*]: Immutable Terminal State
    
    SalesOrderConfirmed --> OrderCancelled: Customer Cancel
    OrderCancelled --> [*]: Immutable Terminal State
```

---

### Workflow 5: Reverse-Order Graceful Teardown

```mermaid
sequenceDiagram
    autonumber
    participant OS as Operating System (SIGTERM)
    participant S as Server (server.ts)
    participant MR as Module Registry
    participant EB as Platform Event Bus
    participant DB as Database Pool

    OS->>S: Signal SIGTERM / SIGINT
    S->>S: Stop accepting new HTTP connections (server.close())
    
    loop For each module in REVERSE topological order [sales, crm, ...]
        MR->>MR: Set state SHUTTING_DOWN
        MR->>MR: Invoke module.shutdown(ModuleContext)
        MR->>EB: clearSubscriptions(moduleId)
        MR->>MR: Set state STOPPED
    end
    
    S->>EB: shutdown() (Clear all global listeners)
    S->>DB: closeDatabasePool() (pool.end())
    S->>OS: process.exit(0) Clean Termination
```

---

## 7. Developer & Contributor Guide

### 7.1 Creating a New Business Module

1. Create a module directory: `server/src/modules/<module-name>/`.
2. Implement `module.ts` conforming to the `PlatformModule` contract:

```typescript
// server/src/modules/inventory/module.ts
import { PlatformModule, ModuleContext, ModuleRouteContext } from '@/platform/modules';
import { inventoryRouter } from './presentation/routes/inventory.routes';

export const inventoryModule: PlatformModule = {
  id: 'inventory',
  name: 'Inventory Management',
  version: '1.0.0',
  description: 'Stock tracking, warehouses, and transfers',
  dependencies: [], // Declare dependency IDs if needed

  permissions: [
    {
      key: 'inventory.stock.view',
      name: 'View Stock',
      description: 'Allows viewing warehouse inventory levels',
      group: 'Inventory',
      module: 'inventory',
    },
    {
      key: 'inventory.stock.adjust',
      name: 'Adjust Stock',
      description: 'Allows recording stock adjustments',
      group: 'Inventory',
      module: 'inventory',
    },
  ],

  async initialize(context: ModuleContext) {
    context.logger.info('Inventory module initializing...');

    // Subscribe to platform events
    context.eventBus.subscribe(
      'sales.order.created',
      async (event) => {
        context.logger.info(`Reserve stock for order ${event.payload.orderId}`);
      },
      { moduleId: 'inventory' }
    );
  },

  async shutdown(context: ModuleContext) {
    context.logger.info('Inventory module shut down complete.');
  },

  registerRoutes({ router }: ModuleRouteContext) {
    router.use('/', inventoryRouter);
  },
};

export default inventoryModule;
```

---

### 7.2 Enforcing Multi-Tenant Database Isolation

Always bind `organizationId` from `req.context` in all repository queries:

```typescript
// Good: Strictly isolated by tenant
export class StockRepository {
  async getBySku(sku: string, organizationId: string) {
    return db
      .select()
      .from(inventoryItems)
      .where(
        and(
          eq(inventoryItems.sku, sku),
          eq(inventoryItems.organizationId, organizationId)
        )
      );
  }
}
```

---

### 7.3 Contributing RBAC Permissions

Protect routes using standard permission keys:

```typescript
import { Router } from 'express';
import { requireAuth } from '@/common/middleware/auth.middleware';
import { requireOrganization } from '@/common/middleware/organizationContext.middleware';
import { requirePermission } from '@/common/middleware/rbac.middleware';

const router = Router();
router.use(requireAuth);
router.use(requireOrganization);

router.get('/stock', requirePermission('inventory.stock.view'), controller.list);
router.post('/adjust', requirePermission('inventory.stock.adjust'), controller.adjust);
```

---

### 7.4 Publishing & Subscribing to Events

```typescript
// Publishing an Event
await context.eventBus.publish({
  eventName: 'inventory.stock.adjusted',
  version: 1,
  organizationId: context.organizationId,
  actor: { userId: context.userId },
  correlationId: req.id,
  payload: {
    sku: 'ITEM-101',
    quantityChange: -10,
    warehouseId: 'WH-01',
  },
});
```

---

## 8. Database Schema & Multi-Tenancy Architecture

All tables in the TarunaERP database adhere to enterprise schema conventions:
- Primary Keys are `UUID v4` strings (`gen_random_uuid()`).
- Business entity tables include an `organization_id` foreign key referencing `organizations(id)` with `onDelete: 'cascade'`.
- Standard audit timestamps: `created_at` (timestamp with timezone, default `now()`) and `updated_at`.

```
┌────────────────────────────────────────────────────────┐
│                     organizations                      │
│  id (UUID PK)  •  name  •  slug (Unique)  •  status    │
└───────────────────────────┬────────────────────────────┘
                            │ 1:N
       ┌────────────────────┼────────────────────┐
       ▼                    ▼                    ▼
┌──────────────┐    ┌──────────────┐    ┌─────────────────┐
│ memberships  │    │ custom_roles │    │  sales_orders   │
│ org_id (FK)  │    │ org_id (FK)  │    │  org_id (FK)    │
│ user_id (FK) │    │ name         │    │  customer_id    │
│ role_id (FK) │    │ permissions  │    │  total_amount   │
└──────────────┘    └──────────────┘    └────────┬────────┘
                                                 │ 1:N
                                                 ▼
                                        ┌─────────────────┐
                                        │ sales_order_    │
                                        │ items           │
                                        │ order_id (FK)   │
                                        │ unit_price, qty │
                                        └─────────────────┘
```

---

## 9. API Envelope & Error Standards

### Success Response Envelope:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Resource retrieved successfully",
  "data": {
    "id": "c1f7b8e2-04e8-49f3-8b77-3e1b7829d663",
    "orderNumber": "SO-2026-0001",
    "status": "CONFIRMED",
    "totalAmount": 1250.00
  },
  "meta": null,
  "timestamp": "2026-08-24T12:30:00.000Z"
}
```

### Error Response Envelope:
```json
{
  "success": false,
  "statusCode": 403,
  "message": "Forbidden: You do not have permission 'sales.order.approve'",
  "error": {
    "code": "FORBIDDEN",
    "message": "Forbidden: You do not have permission 'sales.order.approve'",
    "details": null
  },
  "timestamp": "2026-08-24T12:30:00.000Z"
}
```

---

## 10. Testing, Validation & Quality Assurance

TarunaERP maintains a zero-regression, 100% automated test suite executed via the native Node.js test runner.

### Test Coverage Baseline:
```
▶ Phase 1 — Backend Foundation Tests (12 tests)                      ✔ PASS
▶ Platform Contracts Verification (6 tests)                          ✔ PASS
▶ Feature Module Tests (1 test)                                      ✔ PASS
▶ Phase 2 — Identity & Authentication Tests (21 tests)               ✔ PASS
▶ Phase 2 — Organization Context & Multi-Tenancy Tests (8 tests)      ✔ PASS
▶ Phase 3 — RBAC & Permission System Tests (25 tests)                ✔ PASS
▶ Phase 4 — CRM Module Integration Tests (4 tests)                   ✔ PASS
▶ Phase 5 — Sales Orders Sub-Module Integration Tests (11 tests)     ✔ PASS
▶ Phase 4A — Module Registry & Lifecycle System Tests (22 tests)     ✔ PASS
▶ Phase 4B — Platform Event Bus Tests (18 tests)                     ✔ PASS

─────────────────────────────────────────────────────────────────────────────
TOTAL TESTS: 128 Passed | 51 Suites | 0 Failed | 0 Skipped
BACKEND BUILD: tsc (0 errors)
FRONTEND BUILD: tsc -b && vite build (0 errors)
─────────────────────────────────────────────────────────────────────────────
```

### Running Test & Build Commands:
```bash
# Run complete backend test suite
npm --prefix server test

# Verify backend TypeScript compilation
npm --prefix server run build

# Verify frontend TypeScript compilation & bundling
npm --prefix client run build
```
