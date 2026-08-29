# Platform vs Business Module Boundaries

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Audience:** Platform Engineers, Business Module Developers, Technical Leads

---

## 1. Guiding Principles & Golden Rules

### The Golden Rule of Boundaries
> **If functionality is required by almost every business module, it belongs to the Platform.**  
> **If functionality represents a specific business domain, process, or entity, it belongs to a Business Module.**

### Direction of Dependencies
```
+-------------------------------------------------------------+
|                     Business Modules                        |
|       (CRM, Sales, Inventory, Purchase, Accounting, HR)     |
+-------------------------------------------------------------+
                              |
                              | Depends on / Consumes
                              v
+-------------------------------------------------------------+
|                      Platform Layer                         |
|   (Auth, Multi-Tenancy, RBAC, Events, Audit, Files, Notifs) |
+-------------------------------------------------------------+
                              |
                              | Depends on
                              v
+-------------------------------------------------------------+
|                    Infrastructure & DB                      |
|                  (PostgreSQL, Redis, Storage)               |
+-------------------------------------------------------------+
```

- **Business Modules MAY depend on Platform contracts and public APIs.**
- **Platform must NEVER depend on business-specific implementations or entities.**
- **Business Modules must NEVER directly couple to or query another Business Module's database tables.** Cross-module workflows must use Platform Events, Domain Contracts, or Public APIs.

---

## 2. Platform Responsibilities

The Platform layer provides the horizontal enterprise substrate upon which all domain modules operate. Platform owns:

| # | Domain Area | Platform Scope & Responsibilities |
| :--- | :--- | :--- |
| **1** | **Authentication & Identity** | User credentials, password hashing, JWT creation/verification, session management, multi-factor auth (MFA), SSO/OAuth. |
| **2** | **Organizations & Multi-Tenancy** | Organization (tenant) lifecycle, branch and department structures, user organization memberships, tenant context extraction and request injection. |
| **3** | **Users & Profiles** | Central user repository, profile management, status (active/suspended), system-wide user directory. |
| **4** | **Roles & RBAC** | Role definition (organization-scoped and system-wide), role assignment to users, role inheritance. |
| **5** | **Permissions & Authorization** | Central permission registry, permission checks (`req.hasPermission('sales.order.create')`), route authorization middleware, UI permission gates. |
| **6** | **Settings Infrastructure** | Hierarchical settings storage (System -> Organization -> Module -> User), schema validation for module-contributed settings, get/set APIs. |
| **7** | **Module Registry** | Module manifest discovery, version verification, dependency resolution, runtime module enablement/disablement. |
| **8** | **Menu & Navigation Registry** | Aggregating navigation nodes contributed by modules, permission-filtered sidebar/header generation for frontend. |
| **9** | **Event System & Event Bus** | In-process and distributed pub/sub event bus, event schema validation, retry policies, outbox pattern, event dispatching. |
| **10** | **Audit Logging** | Central immutable audit store (`audit_logs`), tracking actor, organization, entity, action, before/after diffs, IP, and timestamp. |
| **11** | **Notification Infrastructure** | Multi-channel dispatch engine (In-App, Email, SMS, Push, WhatsApp, Webhooks), template rendering, recipient preference resolution. |
| **12** | **File & Document Infrastructure** | Unified storage abstraction (`FileService`), metadata tracking, signed URL generation, security scanning, tenant isolation for file assets. |
| **13** | **Workflow Engine** | State machine management, approval chains, trigger-condition-action pipelines across modules. |
| **14** | **Global Search Infrastructure** | Unified indexing interface, cross-module search querying, permission-aware search result filtering. |
| **15** | **API Infrastructure** | Standard response formatters, global error handling, rate limiting, request ID tracing, idempotency key validation. |
| **16** | **Configuration & Environment** | Validated environment configs (Zod), secrets management, feature flags. |
| **17** | **Integration Infrastructure** | Webhooks dispatcher, external API gateway routing, API key management for third-party integrations. |
| **18** | **Extension & Plugin Framework** | Standard extension points, hook lifecycle (before/after hooks), custom field infrastructure. |

---

## 3. Business Module Responsibilities

Business modules implement domain-specific business processes, calculations, workflows, and UI screens:

| Module | Core Domain Responsibilities | What It Must Delegate to Platform |
| :--- | :--- | :--- |
| **CRM** | Leads, Opportunities, Pipelines, Contacts, Accounts, Deal Stages, Customer Interactions. | Auth, User list, File attachments (via `FileService`), Audit trail, Activity notifications. |
| **Sales** | Quotations, Sales Orders, Pricing Rules, Customer Contracts, Invoicing triggers. | Auth, Tenant context, Approval workflows, PDF file storage, Customer notifications, Events (`sales.order.created`). |
| **Purchase** | Purchase Orders, Vendor RFQs, Goods Received Notes (GRN), Vendor management. | Approval rules (Workflow engine), Vendor invoice uploads, Audit logs, Events (`purchase.order.created`). |
| **Inventory** | Warehouses, Stock Levels, Serial/Batch Tracking, Stock Adjustments, Transfers, Reorder points. | Tenant isolation, Low-stock notifications, Barcode document storage, Audit history of stock movements. |
| **Accounting** | General Ledger, Chart of Accounts, Journal Entries, Accounts Payable/Receivable, Tax computations, Financial Statements. | Role-based permission checks (finance roles), Bank statement file storage, Immutable audit logging, Currency settings. |
| **HR & Payroll** | Employees, Departments, Leave Management, Attendance, Payroll runs, Salary slips. | User identity links, Payslip document storage, Leave approval workflow, In-app & email notifications. |
| **Projects & Tasks** | Projects, Milestones, Tasks, Time tracking, Kanban boards, Gantt charts. | Task assignee user lookup, Attachment storage, Task update notifications, Project settings. |
| **Manufacturing** | Bills of Materials (BOM), Production Orders, Work Centers, Routing, Quality control checks. | Audit logging, Stock event subscriptions (`inventory.stock.updated`), Equipment document storage. |
| **Helpdesk** | Support Tickets, SLAs, Ticket Queues, Knowledge Base articles, Customer feedback. | Customer identity, Ticket attachment storage, SLA breach notifications, Ticket resolution events. |
| **POS** | Point of Sale registers, Cash drawer sessions, Quick billing, Receipt generation. | Fast authorization, Receipt PDF generation/storage, Real-time inventory deduction events. |

---

## 4. Architectural Separation Rules

```
+-------------------------------------------------------------------+
|                        STRICT RULES MATRIX                        |
+-------------------------------------------------------------------+
| Can Business Modules query another module's DB tables?      | NO  |
| Can Business Modules define their own auth middleware?      | NO  |
| Can Business Modules directly connect to AWS S3 / Cloud?    | NO  |
| Can Business Modules bypass Platform RBAC?                  | NO  |
| Can Business Modules publish domain events via Platform?    | YES |
| Can Business Modules subscribe to Platform & module events? | YES |
| Can Business Modules register menu items via Platform?      | YES |
| Can Business Modules register custom settings via Platform? | YES |
+-------------------------------------------------------------------+
```

### Rule 1: Zero Cross-Module Table Imports
A module (e.g. `Sales`) must never import Drizzle tables from another module (e.g. `Inventory`) to execute joins or queries. If `Sales` needs stock availability:
- **Synchronous Need:** Sales invokes a service method exposed through an explicit public interface, or calls an internal API.
- **Asynchronous Need:** Sales emits `sales.order.created` and Inventory handles stock deduction in its own event handler.

### Rule 2: All Storage via Platform FileService
Modules must not install `@aws-sdk/client-s3` or use `fs` directly. All file uploads (invoices, receipts, avatars, attachments) must call `platform.fileService.upload(...)`.

### Rule 3: Uniform Multitenancy
Every business entity table created by any module MUST include `organization_id` foreign key referencing the platform organizations table and MUST filter by `organization_id` on every query.
