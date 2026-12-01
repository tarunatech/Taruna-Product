# TarunaERP — Master Platform & Workflow Documentation

**Document Version:** 1.2.0 (Latest)  
**Platform Status:** Phases 0, 1, 2, 3, 4A, 4B, 4C, and Phase 5 Fully Completed & 100% Validated (144/144 Tests Passing, 0 TS Errors)  
**Architecture:** Enterprise Modular Monolith with In-Process Event Bus, Pluggable Platform Services & Multi-Tenant Isolation  
**Target Audience:** Solution Architects, Platform Engineers, Business Module Developers, and System Operators

---

## Table of Contents

1. [Executive Summary & Platform Identity](#1-executive-summary--platform-identity)
2. [Technology Stack & Core Tooling](#2-technology-stack--core-tooling)
3. [Architecture Overview & Layered Monolith Design](#3-architecture-overview--layered-monolith-design)
4. [Platform Core Subsystems (Phases 0–4C)](#4-platform-core-subsystems-phases-04c)
   - [4.1 Backend Foundation & API Standard (Phase 1)](#41-backend-foundation--api-standard-phase-1)
   - [4.2 Identity, Authentication & Multi-Tenancy (Phase 2)](#42-identity-authentication--multi-tenancy-phase-2)
   - [4.3 RBAC & Permission Registry Subsystem (Phase 3)](#43-rbac--permission-registry-subsystem-phase-3)
   - [4.4 Platform Module Registry & Lifecycle Engine (Phase 4A)](#44-platform-module-registry--lifecycle-engine-phase-4a)
   - [4.5 Platform In-Process Event Bus (Phase 4B)](#45-platform-in-process-event-bus-phase-4b)
   - [4.6 Reusable Platform Services (Phase 4C)](#46-reusable-platform-services-phase-4c)
5. [Domain Modules & Feature Subsystems](#5-domain-modules--feature-subsystems)
   - [5.1 Identity & Organization Management](#51-identity--organization-management)
   - [5.2 Sales & Order Management System](#52-sales--order-management-system)
   - [5.3 Customer Relationship Management (CRM)](#53-customer-relationship-management-crm)
   - [5.4 Purchase & Procurement Management System](#54-purchase--procurement-management-system)
   - [5.5 Human Resources (HR) & Workforce System](#55-human-resources-hr--workforce-system)
6. [Complete System Workflows & Lifecycle Sequences](#6-complete-system-workflows--lifecycle-sequences)
   - [Workflow 1: Server Startup & Topological Module Bootstrap](#workflow-1-server-startup--topological-module-bootstrap)
   - [Workflow 2: Multi-Tenant Request Lifecycle & Security Verification](#workflow-2-multi-tenant-request-lifecycle--security-verification)
   - [Workflow 3: Asynchronous Event Publishing & Isolated Consumption](#workflow-3-asynchronous-event-publishing--isolated-consumption)
   - [Workflow 4: Sales Quotation-to-Order Conversion & State Progression](#workflow-4-sales-quotation-to-order-conversion--state-progression)
   - [Workflow 5: Procure-to-Pay (P2P) Lifecycle Flow](#workflow-5-procure-to-pay-p2p-lifecycle-flow)
   - [Workflow 6: HR Leave Request & Approval Lifecycle](#workflow-6-hr-leave-request--approval-lifecycle)
   - [Workflow 7: Platform Services Consumption & Event-Driven Audit](#workflow-7-platform-services-consumption--event-driven-audit)
   - [Workflow 8: Reverse-Order Graceful Teardown](#workflow-8-reverse-order-graceful-teardown)
7. [Developer & Contributor Guide](#7-developer--contributor-guide)
   - [7.1 Creating a New Business Module](#71-creating-a-new-business-module)
   - [7.2 Enforcing Multi-Tenant Database Isolation](#72-enforcing-multi-tenant-database-isolation)
   - [7.3 Contributing RBAC Permissions](#73-contributing-rbac-permissions)
   - [7.4 Publishing & Subscribing to Events](#74-publishing--subscribing-to-events)
   - [7.5 Consuming Core Platform Services](#75-consuming-core-platform-services)
8. [Database Schema & Multi-Tenancy Architecture](#8-database-schema--multi-tenancy-architecture)
9. [API Envelope & Error Standards](#9-api-envelope--error-standards)
10. [Testing, Validation & Quality Assurance](#10-testing-validation--quality-assurance)

---

## 1. Executive Summary & Platform Identity

**TarunaERP** is an enterprise-grade Business Operating System (Business OS) and ERP platform designed to serve multi-tenant organizations with high performance, strict data isolation, modular extensibility, and zero inter-module direct coupling.

### Key Architectural Pillars:
1. **Modular Monolith:** Single deployable runtime with strong logical module boundaries, preventing spaghetti architecture while avoiding microservice network latency and operational overhead.
2. **Strict Multi-Tenancy:** Complete tenant isolation at the API middleware, database repository, file storage, and event bus layers.
3. **Decoupled Event-Driven Communication:** Modules communicate exclusively via an in-process, memory-based Event Bus with payload immutability (`Object.freeze`) and error isolation (`Promise.allSettled`).
4. **Deterministic Topological Lifecycle:** Modules declare dependencies and initialize deterministically using Kahn's topological sort algorithm, tearing down in exact reverse order.
5. **Zero-Trust RBAC:** Centralized Permission Registry with multi-role unioning and protected Owner invariants.
6. **Unified Core Platform Services:** Out-of-the-box reusable foundational services (Sequences, Audit Logs, Settings, Notifications, Attachments, Activity Timelines) provided to all modules via `ModuleContext.services`.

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
│  Sequence Engine  •  Audit Logger  •  Storage  •  Timeline  •  Settings     │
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
| **Security & Auth** | bcryptjs + jsonwebtoken (JWT) | Password hashing (salt cost 12), access (15m) and refresh token (7d) management |
| **Platform Services** | Core TypeScript Engine | Gapless sequence numbering, JSONB audit logging, attachment management |
| **Client UI** | React 18 + Vite | Modular feature-sliced SPA with route-level permission gating |
| **Test Runner** | Node.js Native Test Runner (`node:test`) | Fast, zero-dependency integration and unit test execution (144+ tests) |

---

## 3. Architecture Overview & Layered Monolith Design

TarunaERP organizes code into four distinct architectural layers:

```
server/src/
├── platform/            <-- PLATFORM CORE (Registry, Event Bus, RBAC, Services, Foundation)
│   ├── contracts/       <-- Global contracts, API envelopes, and error codes
│   ├── eventBus/        <-- In-memory event bus implementation
│   ├── modules/         <-- Module registry, dependency resolver, lifecycle engine
│   ├── rbac/            <-- In-memory permission registry & checker
│   └── services/        <-- Reusable platform services (Sequence, Audit, Settings, etc.)
├── common/              <-- SHARED CROSS-CUTTING (Middleware, Errors, Logger, Utilities)
├── database/            <-- PERSISTENCE LAYER (Drizzle Schemas, Pools, Migrations, Seeds)
└── modules/             <-- DOMAIN BUSINESS MODULES
    ├── auth/            <-- Authentication & User Management
    ├── organization/    <-- Tenant Organizations & Membership
    ├── rbac/            <-- Roles & Permissions Administration
    ├── sales/           <-- Customers, Quotations, Orders, Invoices, Payments
    ├── CRM/             <-- Leads, Opportunities, Contacts, Activities, Follow-ups
    ├── purchase/        <-- Suppliers, Purchase Requests, Purchase Orders, Receipts, Bills
    └── hr/              <-- Employees, Departments, Attendance, Leave, Expenses
```

### Architectural Control Flow & Context Injection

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
             ├───► Database (Drizzle ORM Instance & Pool)
             ├───► Config (Validated Environment Configuration)
             ├───► PermissionRegistry (Register & Verify RBAC)
             ├───► ModuleRegistry (Read-only Module Inspection)
             ├───► EventBus (publish / subscribe / unsubscribe)
             └───► Services (Platform Reusable Services):
                   ├── sequence       (Atomic gapless sequence generation)
                   ├── audit          (Immutable compliance diff logging)
                   ├── settings       (Tenant-scoped JSONB configuration)
                   ├── notifications  (In-app user notification engine)
                   ├── storage        (Tenant-isolated file attachments)
                   └── timeline       (Chronological entity activity trails)
             │
             ▼
  ┌──────────────────┬──────────────────┬──────────────────┬──────────────────┐
  ▼                  ▼                  ▼                  ▼                  ▼
CRM Module         Sales Module       Purchase Module    HR Module          Future Modules
(/api/v1/crm/*)    (/api/v1/sales/*)  (/api/v1/purchase) (/api/v1/hr/*)     (...)
```

---

## 4. Platform Core Subsystems (Phases 0–4C)

### 4.1 Backend Foundation & API Standard (Phase 1)
- **Standard API Envelope:** All HTTP endpoints return uniform JSON payloads (`ApiSuccessResponse`, `ApiListResponse`, `ApiErrorResponse`).
- **Error Hierarchy:** Root `AppError` with derived classes (`NotFoundError`, `BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `ConflictError`, `ValidationError`).
- **Health & Readiness Endpoints:**
  - `GET /health`: Liveness probe.
  - `GET /health/ready`: Deep database latency and connectivity probe.
- **Request Tracing:** `requestIdMiddleware` generates or propagates `X-Request-ID` across logs, database queries, and event envelopes.

### 4.2 Identity, Authentication & Multi-Tenancy (Phase 2)
- **JWT Authentication:** Dual-token strategy with short-lived Access Tokens (15m) and Refresh Tokens (7d).
- **Tenant Context (`requireOrganization`):**
  - Requires `X-Organization-ID` header for all tenant-scoped routes.
  - Verifies user's active membership in the target organization.
  - Populates `req.context` (`organizationId`, `userId`, `roleId`, `permissions`).
  - Strict tenant isolation guarantees that a user in Org A cannot access or mutate Org B data.

### 4.3 RBAC & Permission Registry Subsystem (Phase 3)
- **Central Permission Catalog:** In-memory `PermissionRegistry` holds all registered permission keys.
- **Permission Format:** `<module>.<resource>.<action>` (e.g. `sales.order.create`, `purchase.po.approve`, `hr.leave.approve`).
- **Multi-Role Union:** If a user has multiple roles, their effective permissions are computed as the union (`Set`) of all permissions across their active roles.
- **Owner Protection Invariants:**
  - System `Owner` role has implicit superuser privileges.
  - An organization must retain at least one Owner (cannot delete or demote the last Owner).
  - System default roles (`Owner`, `Admin`, `Member`, `Viewer`) are protected from deletion or modification.

### 4.4 Platform Module Registry & Lifecycle Engine (Phase 4A)
- **Module Contract (`PlatformModule`):** Defines `id`, `name`, `version`, `dependencies`, `permissions`, `initialize()`, `shutdown()`, and `registerRoutes()`.
- **Topological Sorting:** Resolves initialization order deterministically using Kahn's algorithm. Missing dependencies throw `ModuleDependencyError`; circular dependencies throw `ModuleCircularDependencyError` with the cycle trace.
- **Lifecycle State Machine:**
  `REGISTERED` ➔ `INITIALIZING` ➔ `READY` (or `FAILED`) ➔ `SHUTTING_DOWN` ➔ `STOPPED`.
- **Dynamic Sub-Router Mounting:** Sub-routers are mounted dynamically under `/api/v1/:moduleId/*`.
- **Module Inspection API:** `GET /api/v1/platform/modules` and `GET /api/v1/platform/modules/:id`.

### 4.5 Platform In-Process Event Bus (Phase 4B)
- **Contract (`PlatformEvent`):** Strongly typed event envelope with `eventId`, `eventName`, `version`, `occurredAt`, `organizationId`, `actor`, `correlationId`, `payload`, `idempotencyKey`.
- **Regex Naming Validation:** Strict enforcement: `/^[a-z][a-z0-9_-]*\.[a-z][a-z0-9_-]*\.[a-z][a-z0-9_-]+$/`.
- **Event Immutability:** Envelopes and payloads are deep-frozen (`Object.freeze`) prior to subscriber delivery.
- **Concurrent Error Isolation:** Handlers execute via `Promise.allSettled()`. One failing subscriber never prevents other subscribers from executing or crashes the publisher.
- **Lifecycle Cleanup:** Subscriptions tagged with `{ moduleId }` are automatically disposed upon `module.shutdown()`.

### 4.6 Reusable Platform Services (Phase 4C)
Business modules avoid reinventing common infrastructural plumbing by consuming 6 core platform services via `context.services`:

| Service | Interface | Architectural Capabilities |
| :--- | :--- | :--- |
| **Sequence Service** | `ISequenceService` | Atomic single-query PostgreSQL UPSERT row locking (`ON CONFLICT DO UPDATE`). Generates gapless, race-condition-free formatted codes (`SO-2026-0001`, `PO-2026-0001`, `INV-2026-0001`). |
| **Audit Log Service** | `IAuditLogService` | Immutable compliance logging. Records `organizationId`, `actorId`, `entityType`, `entityId`, `action`, JSONB `oldState`/`newState` diffs, IP address, and request ID. |
| **Settings Service** | `IOrganizationSettingsService` | Tenant-scoped, module-namespaced settings engine with deep JSONB merging, validation schemas, and defaults. |
| **Notification Service** | `INotificationService` | In-app notifications with user-scoping, unread counters, bulk mark-as-read, and severity indicators (`INFO`, `WARNING`, `SUCCESS`, `CRITICAL`). |
| **Storage & Attachment Service** | `IAttachmentService` | Pluggable file storage provider (Local Disk / S3 / Cloud). Enforces tenant-isolated directory paths (`/storage/:orgId/:moduleId/:fileId`), MIME-type verification, and metadata tracking. |
| **Activity / Timeline Service** | `IActivityService` | Unified chronological stream of business events across CRM, Sales, HR, and Purchase. Supports querying entity audit history. |

---

## 5. Domain Modules & Feature Subsystems

### 5.1 Identity & Organization Management
- **Auth (`/api/v1/auth`):** Registration, login, password hashing (bcrypt, salt 12), token refreshing, profile viewing, password updates.
- **Organizations (`/api/v1/organizations`):** Multi-tenant workspace creation, organization switching, member invitations.
- **RBAC (`/api/v1/roles`, `/members`, `/permissions`, `/me`):** Custom role creation, dynamic permission mapping, member role assignments, user self-entitlement inspection.

### 5.2 Sales & Order Management System
Located at `server/src/modules/sales/`:
- **Customers (`/api/v1/sales/customers`):** Customer profile management, credit limits, and billing/shipping addresses.
- **Quotations (`/api/v1/sales/quotations`):** Quotation drafting, itemized pricing, tax calculation, and status progression (`DRAFT` ➔ `SENT` ➔ `ACCEPTED` / `REJECTED` ➔ `EXPIRED`).
- **Sales Orders (`/api/v1/sales/orders`):** Itemized sales orders with automatic calculation of line item subtotals, tax, and order totals.
- **1-Click Conversion (`POST /api/v1/sales/orders/from-quotation`):** Transforms an `ACCEPTED` quotation into a confirmed sales order.
- **Fulfillment State Machine:** `DRAFT` ➔ `CONFIRMED` ➔ `PROCESSING` ➔ `SHIPPED` ➔ `DELIVERED` (or `CANCELLED`). Terminal states (`DELIVERED`, `CANCELLED`) block modifications.
- **Invoices (`/api/v1/sales/invoices`):** Commercial invoices generated from delivered sales orders.
- **Payments (`/api/v1/sales/payments`):** Accounts receivable tracking with partial and full settlement statuses.

### 5.3 Customer Relationship Management (CRM)
Located at `server/src/modules/CRM/`:
- **Dashboard (`/api/v1/crm/dashboard`):** Real-time pipeline metrics, lead conversion rates, and revenue forecasts.
- **Leads (`/api/v1/crm/leads`):** Lead capture, lead qualification scoring, status progression (`NEW` ➔ `CONTACTED` ➔ `QUALIFIED` ➔ `CONVERTED` / `DISQUALIFIED`).
- **Opportunities (`/api/v1/crm/opportunities`):** Deal management with stages (`PROSPECTING`, `QUALIFICATION`, `PROPOSAL`, `NEGOTIATION`, `CLOSED_WON`, `CLOSED_LOST`), deal value, win probability, and expected close dates.
- **Contacts (`/api/v1/crm/contacts`):** Individual client contacts linked to customer accounts.
- **Activities & Follow-ups (`/api/v1/crm/activities`, `/followups`):** Scheduling calls, meetings, tasks, and logging interaction notes.

### 5.4 Purchase & Procurement Management System
Located at `server/src/modules/purchase/`:
- **Suppliers / Vendors (`/api/v1/purchase/suppliers`):** Vendor directory, tax IDs, payment terms, and vendor performance ratings.
- **Purchase Requests (`/api/v1/purchase/requests`):** Internal purchase requisitions with approval workflows (`DRAFT` ➔ `SUBMITTED` ➔ `APPROVED` / `REJECTED`).
- **Purchase Orders (`/api/v1/purchase/orders`):** Official POs issued to suppliers with itemized lines, negotiated unit prices, delivery terms, and status progression (`DRAFT` ➔ `ISSUED` ➔ `PARTIALLY_RECEIVED` ➔ `RECEIVED` ➔ `CLOSED` / `CANCELLED`).
- **Goods Receipts (`/api/v1/purchase/receipts`):** Goods Received Notes (GRN) to inspect and verify incoming warehouse stock against POs.
- **Supplier Bills (`/api/v1/purchase/bills`):** Accounts payable vendor invoices matched against POs and receipts with 3-way matching support.

### 5.5 Human Resources (HR) & Workforce System
Located at `server/src/modules/hr/`:
- **Departments (`/api/v1/hr/departments`):** Hierarchical organizational structure and department managers.
- **Employees (`/api/v1/hr/employees`):** Employee profiles, contact info, job titles, department assignments, joining dates, and employment status.
- **Attendance (`/api/v1/hr/attendance`):** Daily check-in / check-out logging, work hours calculation, and status tags (`PRESENT`, `ABSENT`, `HALF_DAY`, `LATE`).
- **Leave Management (`/api/v1/hr/leave`):** Leave requests, leave balance deduction, and approval workflow (`PENDING` ➔ `APPROVED` / `REJECTED`).
- **HR Expenses (`/api/v1/hr/expenses`):** Employee out-of-pocket expense claims, receipts attachment, and reimbursement status (`DRAFT` ➔ `SUBMITTED` ➔ `APPROVED` ➔ `REIMBURSED` / `REJECTED`).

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
    participant PS as Platform Services
    participant EB as Platform Event Bus
    participant M as Business Modules (Sales, CRM, Purchase, HR)

    S->>DB: Check database connection & pool latency
    DB-->>S: Connection OK (latency < 20ms)
    S->>PS: Initialize Core Platform Services (Sequence, Audit, Settings, etc.)
    S->>MR: Register platform modules
    MR->>DR: Resolve initialization order (Kahn's Topological Sort)
    DR-->>MR: Topological order: [crm, sales, purchase, hr, ...]
    
    loop For each module in topological order
        MR->>M: Set state INITIALIZING
        MR->>PR: Register module.permissions
        MR->>MR: Mount module.registerRoutes(/api/v1/:moduleId/*)
        MR->>M: Invoke module.initialize(ModuleContext with context.services)
        M->>EB: Register module event subscriptions (tagged with moduleId)
        M-->>MR: Initialization Complete
        MR->>M: Set state READY
    end
    
    S->>S: Express HTTP Server listens on configured PORT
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
    participant Ctrl as Domain Controller
    participant Svc as Domain Service
    participant Repo as Domain Repository
    participant DB as PostgreSQL

    Client->>Express: POST /api/v1/sales/orders (Headers: Bearer Token, X-Organization-ID: org_123, X-Request-ID: req_abc)
    Express->>AuthMW: Validate JWT Access Token
    AuthMW-->>Express: req.auth = { userId: "usr_456" }
    Express->>OrgMW: Check membership in org_123
    OrgMW-->>Express: req.context = { organizationId: "org_123", permissions: ["sales.order.create", ...] }
    Express->>RbacMW: Check permission "sales.order.create"
    RbacMW-->>Express: Permission Granted (Multi-role union validated)
    Express->>Ctrl: createOrder(req, res)
    Ctrl->>Svc: execute(dto, context)
    Svc->>Repo: insert(orderData, organizationId)
    Repo->>DB: INSERT INTO sales_orders (organization_id = 'org_123', ...)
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
    participant Audit as Audit Handler (Platform Service)
    participant Inv as Warehouse Handler (Throws Error)
    participant Notif as Notification Handler (Platform Service)

    Sales->>Bus: publish("sales.order.created", payload, org_123)
    Note over Bus: Validate regex name, freeze payload (Object.freeze)
    
    par Concurrent Execution (Promise.allSettled)
        Bus->>Audit: handler(frozenEvent)
        Audit-->>Bus: 200 OK (Audit trail entry persisted)
    and
        Bus->>Inv: handler(frozenEvent)
        Inv--xBus: Error: "Inventory DB Lock" (Isolated & Logged)
    and
        Bus->>Notif: handler(frozenEvent)
        Notif-->>Bus: 200 OK (In-app notification generated)
    end
    
    Bus-->>Sales: Publish Complete (Publisher unaffected by Warehouse error)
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
    
    SalesOrderConfirmed --> OrderProcessing: Order Processing / Picking
    OrderProcessing --> OrderShipped: Dispatch Carrier
    OrderShipped --> OrderDelivered: Proof of Delivery Received
    
    OrderDelivered --> InvoiceIssued: Generate Commercial Invoice
    InvoiceIssued --> PaymentSettled: Receive Settlement
    PaymentSettled --> [*]: Completed
    
    OrderDelivered --> [*]: Immutable Terminal State
    SalesOrderConfirmed --> OrderCancelled: Cancellation Requested
    OrderCancelled --> [*]: Immutable Terminal State
```

---

### Workflow 5: Procure-to-Pay (P2P) Lifecycle Flow

```mermaid
stateDiagram-v2
    [*] --> PurchaseRequestDraft: Employee Creates Requisition
    PurchaseRequestDraft --> PurchaseRequestSubmitted: Submit for Approval
    PurchaseRequestSubmitted --> PurchaseRequestApproved: Department Head Approves
    PurchaseRequestSubmitted --> PurchaseRequestRejected: Requisition Declined
    
    PurchaseRequestApproved --> PurchaseOrderDraft: Generate PO for Supplier
    PurchaseOrderDraft --> PurchaseOrderIssued: Issue to Vendor
    
    PurchaseOrderIssued --> GoodsReceiptPending: Awaiting Delivery
    GoodsReceiptPending --> GoodsReceiptPartial: Partial Shipment Arrived
    GoodsReceiptPartial --> GoodsReceiptComplete: Full Shipment Inspected (GRN)
    GoodsReceiptPending --> GoodsReceiptComplete: Full Shipment Inspected (GRN)
    
    GoodsReceiptComplete --> SupplierBillMatched: 3-Way Invoice Match (PO + GRN + Bill)
    SupplierBillMatched --> SupplierBillPaid: Payment Dispatched
    SupplierBillPaid --> [*]: Completed
```

---

### Workflow 6: HR Leave Request & Approval Lifecycle

```mermaid
stateDiagram-v2
    [*] --> LeaveApplied: Employee Submits Leave Request
    LeaveApplied --> CheckBalance: Verify Available Leave Days
    
    state CheckBalance {
        [*] --> BalanceValid: Sufficient Days Available
        [*] --> BalanceInsufficient: Insufficient Balance
    }
    
    BalanceInsufficient --> LeaveRejected: Auto-rejected or Disallowed
    BalanceValid --> ManagerReview: Pending Manager Approval
    
    ManagerReview --> LeaveApproved: Manager Approves
    ManagerReview --> LeaveRejected: Manager Rejects
    
    LeaveApproved --> DeductBalance: Deduct from Leave Balance Table
    DeductBalance --> NotifyEmployee: Dispatch In-App Notification
    NotifyEmployee --> [*]: Completed
    LeaveRejected --> [*]: Completed
```

---

### Workflow 7: Platform Services Consumption & Event-Driven Audit

```mermaid
sequenceDiagram
    autonumber
    participant Module as Business Module (e.g. Sales)
    participant Ctx as ModuleContext.services
    participant Seq as SequenceService
    participant Audit as AuditLogService
    participant Notif as NotificationService
    participant DB as PostgreSQL

    Module->>Ctx: sequence.getNextNumber(orgId, "sales_order", "SO-YYYY-")
    Ctx->>Seq: Execute atomic UPSERT with row lock
    Seq->>DB: INSERT INTO sequences ... ON CONFLICT DO UPDATE
    DB-->>Seq: Sequence: 1042
    Seq-->>Module: Formatted Code: "SO-2026-1042"
    
    Module->>DB: Persist new Sales Order
    
    Module->>Ctx: audit.log({ action: "ORDER_CREATED", entityType: "SALES_ORDER", ... })
    Ctx->>Audit: Write immutable record with JSONB diff
    Audit->>DB: INSERT INTO audit_logs
    
    Module->>Ctx: notifications.notifyUser({ userId, title: "Order Confirmed", ... })
    Ctx->>Notif: Create in-app notification
    Notif->>DB: INSERT INTO notifications
```

---

### Workflow 8: Reverse-Order Graceful Teardown

```mermaid
sequenceDiagram
    autonumber
    participant OS as Operating System (SIGTERM / SIGINT)
    participant S as Server (server.ts)
    participant MR as Module Registry
    participant EB as Platform Event Bus
    participant DB as Database Pool

    OS->>S: Signal SIGTERM / SIGINT received
    S->>S: Stop accepting new HTTP requests (server.close())
    
    loop For each module in REVERSE topological order [hr, purchase, sales, crm, ...]
        MR->>MR: Set state SHUTTING_DOWN
        MR->>MR: Invoke module.shutdown(ModuleContext)
        MR->>EB: Clear subscriptions tagged with moduleId
        MR->>MR: Set state STOPPED
    end
    
    S->>EB: shutdown() (Clear all global listeners)
    S->>DB: pool.end() (Drain and close connection pool)
    S->>OS: process.exit(0) Clean Shutdown Finished
```

---

## 7. Developer & Contributor Guide

### 7.1 Creating a New Business Module

1. Create a module directory: `server/src/modules/<module-name>/`.
2. Implement `module.ts` conforming to the `PlatformModule` contract:

```typescript
import { PlatformModule, ModuleContext, ModuleRouteContext } from '@/platform/modules';
import { customRouter } from './presentation/routes/custom.routes';

export const customModule: PlatformModule = {
  id: 'inventory',
  name: 'Inventory Management',
  version: '1.0.0',
  description: 'Stock tracking, warehouses, and transfers',
  dependencies: ['sales'], // Declare upstream module dependencies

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

    // Subscribe to platform events with automatic module cleanup
    context.eventBus.subscribe(
      'sales.order.created',
      async (event) => {
        context.logger.info(`Reserve stock for order ${event.payload.orderId}`);
      },
      { moduleId: 'inventory' }
    );
  },

  async shutdown(context: ModuleContext) {
    context.logger.info('Inventory module shutdown complete.');
  },

  registerRoutes({ router }: ModuleRouteContext) {
    router.use('/', customRouter);
  },
};

export default customModule;
```

---

### 7.2 Enforcing Multi-Tenant Database Isolation

Always bind `organizationId` from `req.context` in all repository queries:

```typescript
// Strictly isolated by tenant organization ID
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
// Publishing an immutable event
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

### 7.5 Consuming Core Platform Services

Every module receives pre-configured platform services through `ModuleContext.services`:

```typescript
async initialize(context: ModuleContext) {
  // 1. Generate formatted sequence numbers
  const poNumber = await context.services.sequence.getNextNumber(
    orgId,
    'purchase_order',
    'PO-{YYYY}-'
  );

  // 2. Log compliance audit trails
  await context.services.audit.log({
    organizationId: orgId,
    actorId: userId,
    entityType: 'PURCHASE_ORDER',
    entityId: po.id,
    action: 'PO_APPROVED',
    oldState: { status: 'DRAFT' },
    newState: { status: 'ISSUED' },
  });

  // 3. Dispatch user notification
  await context.services.notifications.notifyUser({
    organizationId: orgId,
    userId: supplierOwnerId,
    title: 'PO Issued',
    message: `Purchase Order ${poNumber} has been issued.`,
    severity: 'INFO',
  });
}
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
        ┌───────────────────┼────────────────────┬────────────────────┐
        ▼                   ▼                    ▼                    ▼
 ┌──────────────┐   ┌──────────────┐     ┌──────────────┐     ┌──────────────┐
 │ memberships  │   │ custom_roles │     │ sequences    │     │ audit_logs   │
 │ org_id (FK)  │   │ org_id (FK)  │     │ org_id (FK)  │     │ org_id (FK)  │
 │ user_id (FK) │   │ name         │     │ entity_type  │     │ entity_type  │
 │ role_id (FK) │   │ permissions  │     │ current_val  │     │ old/new JSON │
 └──────────────┘   └──────────────┘     └──────────────┘     └──────────────┘
        │                   │                    │                    │
        ▼                   ▼                    ▼                    ▼
 ┌──────────────┐   ┌──────────────┐     ┌──────────────┐     ┌──────────────┐
 │ sales_orders │   │ crm_leads    │     │ purchase_ord │     │ hr_employees │
 │ org_id (FK)  │   │ org_id (FK)  │     │ org_id (FK)  │     │ org_id (FK)  │
 │ customer_id  │   │ status       │     │ supplier_id  │     │ department_id│
 │ total_amount │   │ score        │     │ total_amount │     │ status       │
 └──────┬───────┘   └──────────────┘     └──────┬───────┘     └──────────────┘
        │ 1:N                                   │ 1:N
        ▼                                       ▼
 ┌──────────────┐                        ┌──────────────┐
 │ sales_order_ │                        │ purchase_ord │
 │ items        │                        │ _items       │
 │ order_id(FK) │                        │ po_id (FK)   │
 └──────────────┘                        └──────────────┘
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
  "timestamp": "2026-11-25T10:00:00.000Z"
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
  "timestamp": "2026-11-25T10:00:00.000Z"
}
```

---

## 10. Testing, Validation & Quality Assurance

TarunaERP maintains a zero-regression, 100% automated test suite executed via the native Node.js test runner (`node:test`).

### Test Coverage Baseline:
```
▶ Phase 1 — Backend Foundation Tests (12 tests)                      ✔ PASS
▶ Platform Contracts Verification (6 tests)                          ✔ PASS
▶ Feature Module Tests (1 test)                                      ✔ PASS
▶ Phase 2 — Identity & Authentication Tests (21 tests)               ✔ PASS
▶ Phase 2 — Organization Context & Multi-Tenancy Tests (8 tests)      ✔ PASS
▶ Phase 3 — RBAC & Permission System Tests (25 tests)                ✔ PASS
▶ Phase 4 — CRM Module Integration Tests (4 tests)                   ✔ PASS
▶ Phase 4A — Module Registry & Lifecycle System Tests (22 tests)     ✔ PASS
▶ Phase 4B — Platform Event Bus Tests (18 tests)                     ✔ PASS
▶ Phase 4C — Reusable Platform Services Tests (16 tests)             ✔ PASS
▶ Phase 5 — Sales Orders Sub-Module Integration Tests (11 tests)     ✔ PASS

─────────────────────────────────────────────────────────────────────────────
TOTAL TESTS: 144 Passed | 60 Suites | 0 Failed | 0 Skipped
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
