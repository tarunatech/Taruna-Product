# TarunaERP Architecture Guidelines

This document defines the structural conventions, three-layer authorization/entitlement governance, frontend/backend layering, and multi-currency/API standards used across **TarunaERP**.

---

## High-Level Design Principles

1. **Three-Layer Access Governance**: Every capability is gated by (1) Global Platform Role (`PLATFORM_OWNER`), (2) Organization Subscription & Canonical Module Entitlements, and (3) Organization-Scoped RBAC Permissions.
2. **Strict Tenant Isolation**: All tenant endpoints derive identity and scope server-side from `requireAuth` + `requireOrganization` (`X-Organization-ID`), never trusting client-supplied cross-tenant identifiers.
3. **Layered Backend Slices**: Domain modules follow `Routes -> Validators -> Controllers -> Services -> Repositories -> Drizzle ORM`, with reusable cross-cutting governance under `server/src/platform/`.
4. **Feature-Sliced Frontend**: Client code is organized under `client/src/features/` by domain (`auth`, `onboarding`, `dashboard`, `crm`, `sales`, `purchase`, `hr`, `platform`), backed by React Query with strict `organizationId`-scoped keys.
5. **Single Source of Truth (Zod)**: Request schemas (`body`, `query`, `params`), client forms, and startup env/subscription/currency configuration are validated with **Zod**.
6. **Zero Silent Currency Assumptions**: Neither backend SQL summaries nor client formatters fall back to `USD` when currencies differ or are missing; multi-currency totals are returned and rendered grouped by currency (`UNKNOWN` / missing handled explicitly).
7. **Standardized API Envelopes**: Every JSON endpoint responds via `ApiResponse` with consistent `success`, `statusCode`, `message`, `timestamp`, and structured `error` / `meta` payloads.

---

## Three-Layer Authorization & Governance Model

### Layer 1: Global Platform Role (`PLATFORM_OWNER`)
- **Backend**: Protected via `requirePlatformRole('PLATFORM_OWNER')`, which reloads authoritative `users.platform_role` and `users.status` from PostgreSQL on each request so stale JWTs cannot retain demoted privileges.
- **Tenant Isolation**: `/api/v1/platform/admin/*` operates globally with zero dependency on `req.context` or `X-Organization-ID`.
- **Frontend**: `client/src/app/api/` enforces `organizationHeaderPolicy` so `X-Organization-ID` is automatically omitted on `/platform/admin/*` routes. UI routes under `/app/platform/admin/*` are guarded by `PlatformOwnerRouteGuard`; `/onboarding/*`, `/app/onboarding`, and `/dashboard` redirect `PLATFORM_OWNER` users directly to the Platform Admin console.

### Layer 2: Organization Subscription & Canonical Entitlements
- **Catalog (`SUPPORTED_ENTITLEMENT_CATALOG`)**: Exactly 7 canonical `(productKey, moduleKey)` pairs:
  - `ERP`: `sales`, `crm`, `purchase`, `inventory`, `hr`
  - `E-COMMERCE`: `ecommerce`
  - `WEBSITE`: `website`
- **Evaluator (`server/src/platform/subscriptions/subscriptionEvaluator.service.ts`)**: Fail-closed evaluation verifies subscription lifecycle state (`TRIALING`, `ACTIVE`, `EXPIRED`, `CANCELLED`, `SUSPENDED`), period expiry timestamps, and completeness of persisted entitlement rows (`SUBSCRIPTION_INTEGRITY_ERROR` HTTP `500` on missing/corrupt rows).
- **Middleware Tiers**:
  - `requireActiveSubscription()` + `requireModule(productKey, moduleKey)`: Applied at the top of `/sales`, `/crm`, `/purchase`, and `/hr`.
  - `requireActiveSubscriptionForMutations()`: Applied on `/roles`, `/members`, `/platform/settings`, and `/platform/attachments` to block `POST`/`PUT`/`PATCH`/`DELETE` when workspaces are restricted while preserving recovery/read paths.
  - `requireOrganizationOwnerRecovery('organizationId')`: Authorizes active Tenant Owners (`owner` role) to inspect `/organizations/:organizationId/subscription*` even when the org or subscription is `SUSPENDED`, `EXPIRED`, or `CANCELLED`, without weakening `requireOrganization`.
  - **Fail-Closed UI Guards**: `RequireModule` gates domain feature routes cleanly using `/me/entitlements`.

### Layer 3: Organization-Scoped RBAC
- **Backend**: `requireOrganization` verifies `ACTIVE` membership and `ACTIVE` organization status, populating `req.context` (`roleSlugs`, `permissions`). Route handlers enforce `requirePermission(...)` or `requireAnyPermission(...)`. System `owner` role (`role.slug === 'owner'`) resolves full tenant access inside active workspaces (never elevating to Layer 1 `PLATFORM_OWNER` or bypassing Layer 2 module entitlements).
- **Dashboard Summary Partial-Access Pattern**: Tenant (`/api/v1/dashboard/summary`) and Module (`/sales/dashboard/summary`, `/purchase/dashboard/summary`, `/hr/dashboard/summary`) summaries evaluate subscription, module entitlement, and per-section `*.view` permissions independently so partial-role users receive their permitted SQL KPIs without failing the page or leaking forbidden sections.
- **Frontend**: `RoutePermissionGuard` consistently gates CRM, Sales, Purchase, HR, and Tenant Platform routes cleanly after permissions settle.

---

## Client Architecture (`client/`)

Built with **React**, **TypeScript**, **Vite**, **React Router**, and **TanStack React Query**.

```
client/src/
├── app/
│   ├── api/                     # Axios instance, JWT refresh, organizationHeaderPolicy, useOrganizationId
│   ├── config/                  # Client environment validation
│   ├── providers/               # AuthContext, QueryClientProvider, ThemeContext
│   ├── router/                  # AppRouter.tsx (ProtectedRoute, PublicOnlyRoute, NonPlatformOwnerRoute, WorkspaceDashboardEntry, withModuleGuard)
│   └── store/                   # App-wide client state
│
├── components/
│   ├── common/                  # Route guards (RequireModule, RoutePermissionGuard, PlatformOwnerRouteGuard)
│   ├── layout/                  # MainLayout, Sidebar, Header, WorkspaceShell
│   ├── ui/                      # Primitives (Button, Card, Modal, FeedbackAlert, Table, etc.)
│   └── widgets/                 # Composite widgets (StatsCard with skeleton/error/safe fallback, DataTable)
│
├── features/                    # Domain slices
│   ├── auth/                    # Login, Register, ModuleSelectionPage, onboarding routing helpers
│   ├── onboarding/              # First-time workspace setup & post-onboarding screens
│   ├── dashboard/               # TenantDashboardPage + invalidateDashboardSummaries cache helper
│   ├── crm/                     # CRM dashboard (period-scoped), leads, opportunities, contacts, activities, followups
│   ├── sales/                   # Sales dashboard (SQL summary + currency breakdown), customers, quotes, orders, invoices, payments
│   ├── purchase/                # Purchase dashboard (SQL summary), suppliers, requests, orders, receipts, bills
│   ├── hr/                      # HR dashboard (SQL summary + UTC date attendance), employees, departments, attendance, leave, expenses
│   └── platform/                # Organizations, Tenant Subscription recovery, RBAC UI, Settings, Notifications, Audit, Activities, Platform Admin Console
│
├── public-site/                 # Public marketing pages (/, /platform, /solutions, /industries, /pricing, /resources, /contact)
├── constants/                   # ROUTES, permission & module constants, navigation metadata
├── utils/                       # apiError.ts (`extractApiError`, `classifyDashboardApiError`), multi-currency formatters
└── styles/                      # Global CSS tokens & responsive layout rules
```

### Frontend Dashboard & Cache Conventions
1. **Organization-Scoped React Query Keys**: All tenant queries include `organizationId` in the query key tuple and disable fetches (`enabled: Boolean(orgId) && hasPermission`) when switching orgs or lacking section permission.
2. **Cross-Dashboard Mutation Invalidation**: All dashboard-affecting CRM, Sales, Purchase, and HR mutations call `invalidateDashboardSummaries(queryClient, scope, orgId)` from `features/dashboard/utils/dashboardInvalidation.ts`, refreshing both the module summary and Tenant Workspace summary simultaneously.
3. **Safe Error Classification**: Dashboards use `classifyDashboardApiError(error, fallback)` (`client/src/utils/apiError.ts`) to distinguish `401`, `403`, `5xx`, and `network` errors without surfacing raw SQL/server diagnostics to users, paired with section-level `Retry` buttons on retryable failures.
4. **Responsive Grid Containment**: Multi-column dashboard grids use `minmax(min(100%, ...), 1fr)` and `minWidth: 0` on card containers to prevent horizontal overflow on narrow mobile viewports.

---

## Server Architecture (`server/`)

Built with **Node.js**, **Express**, **TypeScript**, and **Drizzle ORM** (PostgreSQL).

```
server/src/
├── app.ts                       # Middleware pipeline: requestId -> security -> cors -> body/cookie parsers -> requestLogger -> /health -> /api/v1 -> 404 -> errorHandler
├── server.ts                    # Startup lifecycle: DB ping -> bootstrapPlatformModules() -> PermissionRegistry.syncToDatabase() -> listen -> graceful shutdown
├── config/
│   ├── index.ts                 # Env configuration (Zod validated)
│   ├── cors.ts                  # CORS allowlist
│   └── subscriptionConfig.ts    # Strict currency allowlist, trial days bounds (1..365), trial modules validation (no silent fallbacks)
│
├── common/
│   ├── auth/                    # Password hashing (scrypt/bcrypt) & JWT token lifecycle
│   ├── errors/                  # AppError / HttpErrors subclasses (incl. SubscriptionIntegrityError)
│   ├── middleware/              # auth, organizationContext, organizationOwnerRecovery, platformRole, rbac, subscription, validation, requestId, logging, security, error
│   ├── responses/               # ApiResponse class (success, created, list, noContent, error)
│   └── utils/                   # logger, asyncHandler, moduleSummaryHelpers, currency helpers
│
├── database/
│   ├── db.ts                    # PostgreSQL pool & Drizzle instance
│   ├── schema/                  # Modular schemas: auth, crm, features, hr, inventory, organization, platform, purchase, rbac, sales, subscription
│   ├── relations/               # Drizzle table relations
│   └── migrations / seed scripts
│
├── platform/                    # Cross-cutting SaaS control plane & shared platform services
│   ├── admin/                   # Global PLATFORM_OWNER endpoints, plans, org admin, subscription lifecycle, entitlement overrides, global audit logs
│   ├── contracts/               # Shared API, audit, events, modules, organization, rbac, notifications, settings contracts
│   ├── events/                  # In-memory domain event bus
│   ├── modules/                 # Module registry, bootstrap, lifecycle management
│   ├── rbac/                    # System roles & PermissionRegistry DB sync
│   ├── services/                # Tenant Audit Logs, Settings, Notifications, Attachments, Activities
│   └── subscriptions/           # subscriptionEvaluator, subscriptionProvisioning, subscriptionSummary
│
├── modules/                     # Domain vertical slices
│   ├── auth/                    # Identity, JWT sessions, password management
│   ├── organization/            # Tenant creation, membership listing, Owner recovery summary/history
│   ├── rbac/                    # Roles, Members, Permissions, /me/permissions & /me/entitlements
│   ├── dashboard/               # Tenant Workspace SQL summary (/api/v1/dashboard/summary)
│   ├── CRM/                     # Dashboard, Leads, Opportunities, CRM Customers, Contacts, Activities, Follow-ups
│   ├── sales/                   # Dashboard summary, Customers, Quotations, Orders, Invoices, Payments
│   ├── purchase/                # Dashboard summary, Suppliers, Requests, Orders, Receipts, Supplier Bills
│   ├── hr/                      # Dashboard summary, Departments, Employees, Attendance (UTC date semantics), Leave, Expenses
│   └── inventory/               # Categories, Warehouses, Products, Stock, Transfers, Adjustments (defined; not yet mounted in v1.routes.ts)
│
└── routes/
    ├── health.routes.ts         # /health, /health/live, /health/ready
    └── v1.routes.ts             # Mounts /platform/admin, /platform/modules, /platform, /auth, /organizations, /roles, /members, /permissions, /me, /dashboard, /sales, /crm, /purchase, /hr + dynamic registry router
```

### Server Startup & Shutdown Lifecycle (`server.ts`)
1. Verify PostgreSQL connectivity (`checkDatabaseConnection()`). Fail fast if unreachable.
2. Initialize registered platform modules in topological dependency order (`bootstrapPlatformModules()`).
3. Sync all module permission definitions into the database (`PermissionRegistry.syncToDatabase()`).
4. Start Express HTTP listener (`config.app.port`).
5. On `SIGTERM` / `SIGINT`, stop accepting HTTP connections, tear down platform modules in reverse dependency order, drain the DB pool, and exit cleanly (with 10s forced shutdown fallback).

---

## Error Handling & API Response Standard

Never return raw database errors or unhandled stack traces to clients. Throw `AppError` / subclasses from `common/errors/HttpErrors.ts` (`BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `ValidationError`, `SubscriptionIntegrityError`). Global `error.middleware.ts` catches all errors and emits `ApiResponse.error(...)`:

```json
{
  "success": false,
  "statusCode": 403,
  "message": "Your organization does not have an active entitlement for this module.",
  "error": {
    "code": "MODULE_NOT_ENTITLED",
    "message": "Your organization does not have an active entitlement for this module.",
    "details": null
  },
  "timestamp": "2026-12-07T12:00:00.000Z"
}
```
