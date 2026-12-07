# TarunaERP — Frontend & Backend Module Completion Checklist

> **Snapshot Date:** 2026-12-07 (`feat/Platform` branch)  
> **Scope:** Audited directly against [v1.routes.ts](file:///e:/Codes/TarunaERP/server/src/routes/v1.routes.ts), `server/src/modules/`, `server/src/platform/`, [AppRouter.tsx](file:///e:/Codes/TarunaERP/client/src/app/router/AppRouter.tsx), and `client/src/features/`.

---

## Executive Summary

| Category | Total | Backend Complete | Backend Partial | Backend Not Started | Frontend Complete | Frontend Partial | Frontend Not Started |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Core Platform & Identity** | 7 | 7 | 0 | 0 | 6 | 1 | 0 |
| **ERP Business Modules (`ERP:*`)** | 5 | 4 | 1 | 0 | 4 | 0 | 1 |
| **Extended Product Suites (`E-COMMERCE`, `WEBSITE`)** | 2 | 0 | 0 | 2 | 0 | 0 | 2 |
| **Public Marketing Site** | 1 | — *(N/A)* | — | — | 1 | 0 | 0 |

### Overall Totals (Across 14 Application/Product Modules)
- **Full-Stack Production Modules Complete (Backend + Frontend):** **10 / 14**
  - **Core Platform (6):** Authentication, Organizations & Onboarding, RBAC & Entitlements, Subscription Lifecycle Governance, Tenant Workspace Dashboard, Platform Owner Global Admin Console *(plus 5 of 6 Tenant Platform Services complete; Attachments UI pending)*
  - **ERP Business Modules (4):** CRM, Sales, Purchase, Human Resources (HR)
- **Partially Complete (Backend Only / Unmounted):** **1 / 14**
  - **Inventory (`ERP:inventory`):** Backend code exists under [modules/inventory](file:///e:/Codes/TarunaERP/server/src/modules/inventory/index.ts), but is unmounted in [v1.routes.ts](file:///e:/Codes/TarunaERP/server/src/routes/v1.routes.ts) and has no frontend slice.
- **Entitlement Placeholders Only (Catalog + Onboarding Selection):** **2 / 14**
  - **E-Commerce (`E-COMMERCE:ecommerce`)** and **Website Builder (`WEBSITE:website`)**
- **Tenant Platform Services (Sub-feature Check):** **5 Complete Full-Stack, 1 Backend-Only** (`attachments`)

---

## 1. Core Platform & Identity Modules Checklist

| Module | Backend Status | Frontend Status | Backend Scope Verified | Frontend Scope Verified | Known Gaps / Notes |
|---|---|---|---|---|---|
| **Authentication (`auth`)** | [x] Complete | [x] Complete | `POST /register`, `/login`, `/refresh`, `/logout`, `GET /me`, `POST /logout-all`, `POST /change-password` | `LoginPage`, `RegisterPage`, `ModuleSelectionPage`, `useAuth`, JWT memory token + refresh interceptor | No dedicated Change Password settings form in tenant UI |
| **Organizations & Onboarding (`organization` / `onboarding`)** | [x] Complete | [x] Complete | `POST|GET /organizations`, `?includeSuspended=true`, `GET /current`, `GET /:id`, `GET /:id/subscription`, `/history` | `OnboardingPage`, `ChooseAppsPage`, `BusinessInfoPage`, `WorkspaceReadyPage`, `CustomerWorkspacePage`, `OrganizationsPage`, `OrganizationSwitcher`, `CreateOrganizationModal` | Onboarding flow integrates canonical `selectedModules` selection cleanly |
| **RBAC & Access Control (`rbac`, `/me`)** | [x] Complete | [x] Complete | `/roles` CRUD + `PUT /:id/permissions`, `/members` list/detail + role assign/remove, `/permissions`, `/me/permissions`, `/me/entitlements` | `RolesPage`, `RoleModal`, `RolePermissionMatrix`, `MembersPage`, `AssignRoleModal`, `RoutePermissionGuard`, `usePermissions` | No member email invitation API/UI (`POST /members/invite` does not exist; roles attach to existing org members) |
| **Subscription & Entitlements (`subscriptions`)** | [x] Complete | [x] Complete | `SUPPORTED_ENTITLEMENT_CATALOG` (7 pairs), fail-closed evaluator, provisioning, `requireActiveSubscription*`, `requireModule`, `requireOrganizationOwnerRecovery` | `TenantSubscriptionPage`, `RequireModule`, `TenantEntitlementsCard`, `TenantRecoveryBanner`, `TenantSubscriptionHistoryCard`, `useTenantSubscription` | Tenant billing upgrade/checkout portal is read-only recovery guidance (plan lifecycle managed via Platform Admin) |
| **Tenant Workspace Dashboard (`dashboard`)** | [x] Complete | [x] Complete | `GET /api/v1/dashboard/summary` (SQL counts, multi-currency buckets, partial-permission & entitlement gating) | `TenantDashboardPage`, `WorkspaceDashboardEntry`, `DashboardModulesGrid`, `WorkspaceSummaryCards`, `WorkspaceActivityNotifications`, `invalidateDashboardSummaries` | Cross-dashboard cache invalidation wired across CRM, Sales, Purchase, HR mutations |
| **Tenant Platform Services (`platform/services`, `platform/modules`)** | [x] Complete | [~] Partial (5/6) | Settings, Notifications (`unread-count`, `read`, `read-all`), Activities, Audit Logs, Modules inspection, **Attachments** (upload/metadata/download/delete) | `SettingsPage`, `NotificationsPage` + `NotificationBell`, `ActivitiesPage` + `ActivityTimeline`, `AuditLogsPage`, `ModuleRegistryPage` | **Attachments frontend missing** (no attachment API client, hooks, or UI uploader/viewer) |
| **Platform Owner Admin Console (`platform/admin`)** | [x] Complete | [x] Complete | `GET /overview`, global orgs + status, subscriptions assign/renew/cancel/schedule-cancel/suspend/restore, entitlement override/reset, plans CRUD + activate/deactivate, global audit logs & preview, `/modules`, `/users` | `PlatformAdminConsolePage`, `PlatformAdminOrganizationDetailPage`, `PlatformAdminPlansPage`, `PlatformAdminAuditLogsPage`, admin modals, `PlatformOwnerRouteGuard`, `organizationHeaderPolicy` | Strict global boundary enforced (no `X-Organization-ID` sent) |

---

## 2. ERP Domain Modules Checklist (`ProductKey: "ERP"`)

### 2.1 CRM (`ERP:crm`) — Complete (Backend & Frontend)
- **Backend ([server/src/modules/CRM](file:///e:/Codes/TarunaERP/server/src/modules/CRM/index.ts)):** [x] Complete
  - [x] `requireActiveSubscription()` + `requireModule('ERP', 'crm')` router guard
  - [x] CRM Dashboard (`GET /api/v1/crm/dashboard`, `/metrics`, `/pipeline`, `/activities` with `?period=all|month|30d|quarter`)
  - [x] Leads (CRUD + `POST /:id/assign` + `POST /:id/convert`)
  - [x] Opportunities (CRUD)
  - [x] CRM Customers (`/api/v1/crm/customers` CRUD)
  - [x] Contacts (CRUD)
  - [x] Activities (CRUD)
  - [x] Follow-ups (CRUD + `POST /:id/complete`)
- **Frontend ([client/src/features/crm](file:///e:/Codes/TarunaERP/client/src/features/crm/routes.tsx)):** [x] Complete
  - [x] `RequireModule('ERP', 'crm')` + `RoutePermissionGuard` on all routes
  - [x] `CrmDashboardPage` (period-scoped queries, `crm.dashboard.view` isolation, multi-currency recent opportunities)
  - [x] `LeadsPage` & `LeadDetailPage` (+ `LeadModal`, `LeadConvertModal`)
  - [x] `OpportunitiesPage` (+ `OpportunityModal`)
  - [x] `ContactsPage` (+ `ContactModal`)
  - [x] `ActivitiesPage` (+ `ActivityModal`)
  - [x] `FollowupsPage` (+ `FollowupModal`)
  - [ ] *Minor Gap:* Dedicated `/crm/customers` page is not present in frontend routes (customer UI resides in `/sales/customers`).

### 2.2 Sales (`ERP:sales`) — Complete (Backend & Frontend)
- **Backend ([server/src/modules/sales](file:///e:/Codes/TarunaERP/server/src/modules/sales/index.ts)):** [x] Complete
  - [x] `requireActiveSubscription()` + `requireModule('ERP', 'sales')` router guard
  - [x] Sales Dashboard (`GET /api/v1/sales/dashboard/summary` SQL metrics + currency buckets + section permissions)
  - [x] Customers (CRUD)
  - [x] Quotations (CRUD + status transitions)
  - [x] Sales Orders (CRUD + `from-quotation` + status transitions)
  - [x] Invoices (CRUD + `from-sales-order` + status transitions + direct payment)
  - [x] Payments (List, invoice filter, create, void/refund status, delete)
- **Frontend ([client/src/features/sales](file:///e:/Codes/TarunaERP/client/src/features/sales/routes.tsx)):** [x] Complete
  - [x] `RequireModule('ERP', 'sales')` + `RoutePermissionGuard` on all routes
  - [x] `SalesDashboardPage` (SQL summary cards, safe error classification, multi-currency receivables, permission-gated `limit: 5` recents)
  - [x] `CustomersPage`, `QuotationsPage`, `OrdersPage`, `InvoicesPage`, `PaymentsPage` + modals & line-item editor

### 2.3 Purchase (`ERP:purchase`) — Complete (Backend & Frontend)
- **Backend ([server/src/modules/purchase](file:///e:/Codes/TarunaERP/server/src/modules/purchase/index.ts)):** [x] Complete
  - [x] `requireActiveSubscription()` + `requireModule('ERP', 'purchase')` router guard
  - [x] Purchase Dashboard (`GET /api/v1/purchase/dashboard/summary` SQL metrics + outstanding & overdue multi-currency payables)
  - [x] Suppliers (CRUD)
  - [x] Purchase Requests (CRUD + status transition)
  - [x] Purchase Orders (CRUD + status transition)
  - [x] Receipts / GRN (CRUD + status transition)
  - [x] Supplier Bills (CRUD + status transition + `POST /:id/payment`)
- **Frontend ([client/src/features/purchase](file:///e:/Codes/TarunaERP/client/src/features/purchase/routes.tsx)):** [x] Complete
  - [x] `RequireModule('ERP', 'purchase')` + standardized `RoutePermissionGuard` on all routes
  - [x] `PurchaseDashboardPage` (SQL summary cards, safe error classification, multi-currency payables, permission-gated `limit: 5` recents)
  - [x] `SuppliersPage`, `PurchaseRequestsPage`, `PurchaseOrdersPage`, `ReceiptsPage`, `SupplierBillsPage` + modals & line-item editor

### 2.4 Human Resources (`ERP:hr`) — Complete (Backend & Frontend)
- **Backend ([server/src/modules/hr](file:///e:/Codes/TarunaERP/server/src/modules/hr/index.ts)):** [x] Complete
  - [x] `requireActiveSubscription()` + `requireModule('ERP', 'hr')` router guard
  - [x] HR Dashboard (`GET /api/v1/hr/dashboard/summary` SQL metrics, UTC date attendance summary, multi-currency expenses)
  - [x] Departments (CRUD)
  - [x] Employees (CRUD + status transition)
  - [x] Attendance (CRUD)
  - [x] Leave (CRUD + approval status transition)
  - [x] Expenses (CRUD + approval/reimbursement status transition)
- **Frontend ([client/src/features/hr](file:///e:/Codes/TarunaERP/client/src/features/hr/routes.tsx)):** [x] Complete
  - [x] `RequireModule('ERP', 'hr')` + standardized `RoutePermissionGuard` on all routes
  - [x] `HrDashboardPage` (SQL summary cards, UTC date label, safe error classification, multi-currency expenses, permission-gated `limit: 5` recents)
  - [x] `DepartmentsPage`, `EmployeesPage`, `EmployeeDetailPage`, `AttendancePage`, `LeavePage`, `ExpensesPage` + modals

### 2.5 Inventory (`ERP:inventory`) — Backend Partial / Unmounted, Frontend Not Implemented
- **Backend ([server/src/modules/inventory](file:///e:/Codes/TarunaERP/server/src/modules/inventory/index.ts)):** [~] Partial
  - [x] Drizzle schema tables (`server/src/database/schema/inventory/`) & permission definitions (`inventory.permissions.ts`)
  - [x] Sub-routers implemented for `categories`, `warehouses`, `products`, `stock`, `transfers`, `adjustments`
  - [ ] **Missing:** Router is **not mounted** in [v1.routes.ts](file:///e:/Codes/TarunaERP/server/src/routes/v1.routes.ts)
  - [ ] **Missing:** Top-level `requireActiveSubscription()` + `requireModule('ERP', 'inventory')` guard on `inventoryRouter`
  - [ ] **Missing:** Inventory Dashboard SQL summary endpoint (`GET /api/v1/inventory/dashboard/summary`) and integration into `TenantDashboardPage`
- **Frontend:** [ ] Not Started
  - [ ] No `client/src/features/inventory/` directory, routes, API clients, hooks, or pages (listed as *"Inventory (Preview) — UI coming soon"* in [ModuleSelectionPage.tsx](file:///e:/Codes/TarunaERP/client/src/features/auth/pages/ModuleSelectionPage.tsx#L86-L90))

---

## 3. Extended Product Suites & Public Site Checklist

| Module / Surface | Backend Status | Frontend Status | Notes |
|---|---|---|---|
| **E-Commerce (`E-COMMERCE:ecommerce`)** | [ ] Not Started | [ ] Not Started | Present in `SUPPORTED_ENTITLEMENT_CATALOG` and onboarding UI selection; no backend schema/module or frontend storefront feature implemented |
| **Website Builder (`WEBSITE:website`)** | [ ] Not Started | [ ] Not Started | Present in `SUPPORTED_ENTITLEMENT_CATALOG` and onboarding UI selection; no tenant CMS backend/frontend module implemented |
| **Public Marketing Site (`client/src/public-site`)** | — *(N/A)* | [x] Complete | 7 public routes (`LandingPage`, `PlatformPage`, `SolutionsPage`, `IndustriesPage`, `PricingPage`, `ResourcesPage`, `ContactPage`); contact page has no dedicated backend submission endpoint yet |

---

## 4. Recommended Next Milestones to Reach 100% ERP + Platform Completion

1. **Mount & Secure Inventory Backend:** Attach `requireAuth`, `requireOrganization`, `requireActiveSubscription()`, `requireModule('ERP', 'inventory')` to `inventoryRouter`, add `GET /api/v1/inventory/dashboard/summary`, and mount `/inventory` in [v1.routes.ts](file:///e:/Codes/TarunaERP/server/src/routes/v1.routes.ts).
2. **Build Inventory Frontend (`client/src/features/inventory/`):** Implement Dashboard, Categories, Warehouses, Products, Stock Levels / Low-Stock Alerts, Transfers, and Adjustments pages wired to `invalidateDashboardSummaries`, `RoutePermissionGuard`, and `RequireModule('ERP', 'inventory')`.
3. **Add Platform Attachments UI + Auth Password UI:** Build frontend API client/hooks/uploader for `/api/v1/platform/attachments` and wire a Change Password section into `SettingsPage` / user profile.
4. *(Optional)* Implement CRM Customers standalone page (`/crm/customers`), Member Invitation flow, and E-Commerce / Website product modules as planned roadmap phases.
