# TarunaERP — Backend Flow & RBAC Architecture Guide

**Scope:** Verified as-implemented backend execution flow, request pipeline, multi-tenancy, domain modules, platform services, and a deep dive into the **Roles & Permissions (RBAC)** subsystem—including the exact inconsistencies and pain points in the current code.

---

## 1. High-Level Backend Architecture

TarunaERP's backend (`server/src/`) is an Express + TypeScript modular monolith backed by PostgreSQL and Drizzle ORM.

```text
server/src/
├── server.ts            # Process entry: DB check, module bootstrap, HTTP listen, SIGTERM/SIGINT
├── app.ts               # Express app & global middleware pipeline
├── config/              # Zod-validated env config & CORS options
├── routes/
│   ├── health.routes.ts # /health, /health/live, /health/ready
│   └── v1.routes.ts     # /api/v1 mount point for platform & domain routers
├── common/
│   ├── auth/            # Password hashing (bcryptjs), JWT access & SHA-256 refresh helpers, cookies
│   ├── errors/          # AppError, HttpErrors, PostgreSQL error mapper
│   ├── middleware/      # requestId, security, logging, requireAuth, requireOrganization, requirePermission, validateRequest, errorHandler
│   ├── responses/       # ApiResponse standard JSON envelopes
│   └── types/           # Express Request augmentation (req.id, req.auth, req.user, req.context)
├── database/
│   ├── db.ts            # pg.Pool + Drizzle ORM instance (schema + relations)
│   ├── schema/          # Drizzle table definitions (auth, organization, rbac, platform, crm, sales, purchase, hr, inventory, features)
│   ├── relations/       # Drizzle relational mappings
│   ├── migrate*.ts      # Migration scripts
│   └── seed.ts          # Initial dev seed script
├── platform/
│   ├── contracts/       # Shared TypeScript interfaces & constants (api, rbac, organization, events, modules, services)
│   ├── rbac/            # In-memory PermissionRegistry & PLATFORM_PERMISSIONS catalog
│   ├── events/          # InMemoryEventBus (pub/sub)
│   ├── modules/         # ModuleRegistry, DependencyResolver (Kahn's topological sort), moduleBootstrap
│   └── services/        # Reusable services (audit, sequence, settings, notifications, attachments, activities) & /api/v1/platform routes
└── modules/
    ├── auth/            # /api/v1/auth
    ├── organization/    # /api/v1/organizations
    ├── rbac/            # /api/v1/roles, /api/v1/members, /api/v1/permissions, /api/v1/me
    ├── CRM/             # /api/v1/crm/*
    ├── sales/           # /api/v1/sales/*
    ├── purchase/        # /api/v1/purchase/*
    ├── hr/              # /api/v1/hr/*
    └── inventory/       # Exists in code, currently NOT mounted in v1.routes.ts
```

---

## 2. Server Startup & Shutdown Lifecycle

Entrypoint: [`server.ts`](../server/src/server.ts)

```mermaid
sequenceDiagram
    autonumber
    participant S as server.ts (startServer)
    participant App as app.ts (createApp)
    participant DB as database/db.ts
    participant Boot as moduleBootstrap.ts
    participant MR as platformModuleRegistry

    S->>App: createApp() (builds Express middleware + v1Router)
    S->>DB: checkDatabaseConnection() ("SELECT 1 as health_check")
    DB-->>S: { ok, latencyMs } (warns if failed, does not abort startup)
    S->>Boot: bootstrapPlatformModules()
    Boot->>MR: registry.initializeAll(ModuleContext)
    MR-->>Boot: Topological init (only modules registered in MR)
    S->>S: app.listen(PORT, default 5000)
```

### Important Runtime Reality: Static vs. Dynamic Module Mounting
Although [`moduleBootstrap.ts`](../server/src/platform/modules/bootstrap/moduleBootstrap.ts) and [`moduleRegistry.ts`](../server/src/platform/modules/registry/moduleRegistry.ts) implement topological module initialization and dynamic `/api/v1/:moduleId` mounting:
- **In actual server runtime**, none of the domain modules (`CRM`, `sales`, `purchase`, `hr`, `inventory`) call `platformModuleRegistry.register(...)`.
- Instead, [`v1.routes.ts`](../server/src/routes/v1.routes.ts) mounts `salesRouter`, `crmRouter`, `purchaseRouter`, and `hrRouter` **statically**.
- `platformModuleRegistry.getRouter()` is mounted at the bottom of `v1Router`, but at runtime `platformModuleRegistry.list()` is empty unless populated in tests.
- **`inventoryRouter`** ([`server/src/modules/inventory/index.ts`](../server/src/modules/inventory/index.ts)) is **not mounted** in `v1.routes.ts` and not registered in `platformModuleRegistry`.

### Graceful Shutdown
On `SIGTERM` or `SIGINT` in [`server.ts`](../server/src/server.ts):
1. Stops accepting new HTTP connections (`server.close()`).
2. Calls `shutdownPlatformModules()` (shuts down registered modules in reverse dependency order and shuts down `platformEventBus`).
3. Calls `closeDatabasePool()` (`pool.end()`).
4. Enforces a 10-second timeout before `process.exit(1)`.

---

## 3. Express Request Pipeline & API Routing

### 3.1 Global Middleware Order ([`app.ts`](../server/src/app.ts))
Every incoming HTTP request traverses these layers in exact order:
1. **`requestIdMiddleware`**: Reads or generates `X-Request-ID`, sets `req.id` and response header.
2. **`securityMiddleware`**: Sets security HTTP headers.
3. **`cors(corsOptions)`**: Applies CORS allowlist (defaults to `CORS_ORIGIN=http://localhost:5173`).
4. **Body & Cookie Parsers**: `express.json({ limit: '10mb' })`, `express.urlencoded`, `cookieParser()`.
5. **`requestLogger`**: Structured HTTP logging.
6. **Health Routes (`/health`)**: Unauthenticated `GET /health`, `GET /health/live`, `GET /health/ready`.
7. **API v1 Router (`/api/v1`)**: [`v1.routes.ts`](../server/src/routes/v1.routes.ts).
8. **404 Fallback**: Returns `404 RESOURCE_NOT_FOUND` JSON envelope.
9. **`errorHandler`** ([`error.middleware.ts`](../server/src/common/middleware/error.middleware.ts)): Maps PostgreSQL errors (`mapDatabaseError`), formats `AppError` instances (`400`, `401`, `403`, `404`, `409`, `422`), and hides stack traces in production for `500` errors.

### 3.2 Complete `/api/v1` Mount Map ([`v1.routes.ts`](../server/src/routes/v1.routes.ts))

| Mount Prefix | Router | Auth (`requireAuth`) | Org (`requireOrganization`) | RBAC (`requirePermission`) |
| :--- | :--- | :--- | :--- | :--- |
| `/api/v1/auth` | `authRoutes` | Only `/me`, `/logout-all`, `/change-password` | No | No |
| `/api/v1/organizations` | `organizationRoutes` | Yes (all) | Only `/current` | No |
| `/api/v1/roles` | `roleRoutes` | Yes (all) | Yes (all) | Yes (`platform.role.*`) |
| `/api/v1/members` | `memberRoutes` | Yes (all) | Yes (all) | Yes (`platform.member.*`) |
| `/api/v1/permissions` | `permissionRoutes` | Yes (all) | Yes (all) | Yes (`platform.role.view`) |
| `/api/v1/me` | `meRoutes` | Yes (all) | Yes (all) | No (returns caller's own roles & perms) |
| `/api/v1/platform/modules` | `platformModuleRoutes` | Yes (all) | Yes (all) | No |
| `/api/v1/platform/*` | `platformServiceRoutes` | Yes (all) | Yes (all) | Yes (`platform.*`) |
| `/api/v1/sales/*` | `salesRouter` | Yes (all) | Yes (all) | Yes (`sales.*`) |
| `/api/v1/crm/*` | `crmRouter` | Yes (all) | Yes (all) | Yes (`crm.*`) |
| `/api/v1/purchase/*` | `purchaseRouter` | Yes (all) | Yes (all) | Yes (`purchase.*`) |
| `/api/v1/hr/*` | `hrRouter` | Yes (all) | Yes (all) | Yes (`hr.*`) |
| *(Unmounted)* | `inventoryRouter` | Defined on sub-routes | Defined on sub-routes | Defined (`inventory.*`) |

---

## 4. Protected Request Flow (Step-by-Step)

When a client calls any tenant-scoped, permission-protected endpoint (e.g., `POST /api/v1/sales/orders`), the request flows through **three security gates** before hitting the controller:

```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant A as requireAuth
    participant O as requireOrganization
    participant R as requirePermission
    participant V as validateRequest (Zod)
    participant Ctrl as Controller -> Service -> Repo
    participant DB as PostgreSQL

    C->>A: Request + Bearer JWT + X-Organization-ID
    A->>A: Verify JWT signature, expiry, type === 'access'
    A-->>O: Sets req.auth & req.user = { userId, email }

    O->>DB: SELECT organization_memberships (orgId, userId)
    O->>DB: SELECT organizations (orgId)
    Note over O: Requires membership.status === 'ACTIVE' & org.status === 'ACTIVE'
    O->>DB: getUserRoleNames(userId, orgId)
    O->>DB: getEffectivePermissions(userId, orgId)
    O-->>R: Sets req.context = { organizationId, organizationSlug, userId, userEmail, roleId: '', roleName, permissions }

    R->>DB: getUserRoleNames(userId, orgId) [QUERIED AGAIN!]
    alt any role.name.toLowerCase() === 'owner'
        R-->>V: Bypass permission check (Owner full access)
    else non-Owner
        R->>R: Check req.context.permissions includes required key(s)
        alt missing permission
            R-->>C: 403 ForbiddenError
        end
    end

    V->>V: Zod parse req.body / req.query / req.params
    V->>Ctrl: Execute business logic scoped to req.context.organizationId
    Ctrl->>DB: Drizzle query filtered by organization_id
    Ctrl-->>C: 200/201 ApiResponse envelope
```

### Detailed Behavior of Each Gate

1. **`requireAuth`** ([`auth.middleware.ts`](../server/src/common/middleware/auth.middleware.ts))
   - Requires `Authorization: Bearer <accessToken>`.
   - Calls `verifyAccessToken(token)` (`jsonwebtoken` using `config.auth.jwtAccessSecret`, requiring `decoded.type === 'access'`).
   - Attaches `req.auth` and `req.user` (`{ userId: decoded.sub, email: decoded.email }`).
   - **Important:** JWTs contain **no organization ID, no roles, and no permissions**.

2. **`requireOrganization`** ([`organizationContext.middleware.ts`](../server/src/common/middleware/organizationContext.middleware.ts))
   - Extracts `organizationId` in priority order:
     1. `req.headers['x-organization-id']`
     2. `req.params.organizationId`
     3. `req.query.organizationId`
   - Rejects with `400 BadRequestError` if missing.
   - Verifies a row exists in `organization_memberships` for `(organizationId, userId)` with `status === 'ACTIVE'` (`403 ForbiddenError` otherwise).
   - Verifies `organizations` row exists with `status === 'ACTIVE'` (`403 ForbiddenError` otherwise).
   - Queries `rbacRepo.getUserRoleNames(userId, cleanOrgId)` and `rbacRepo.getEffectivePermissions(userId, cleanOrgId)`.
   - Sets `req.context`:
     ```ts
     {
       organizationId: org.id,
       organizationSlug: org.slug,
       userId,
       userEmail,
       roleId: '', // Always empty string
       roleName: roles.join(', ') || 'Member',
       permissions: permissions,
     }
     ```

3. **`requirePermission(key | key[])`** & **`requireAnyPermission(keys)`** ([`rbac.middleware.ts`](../server/src/common/middleware/rbac.middleware.ts))
   - Requires `req.auth` and `req.context.organizationId`.
   - Re-queries `rbacRepo.getUserRoleNames(userId, organizationId)` from PostgreSQL.
   - Checks `userRoles.some((r) => r.toLowerCase() === 'owner')`.
   - If Owner: skips permission comparison and proceeds.
   - If not Owner: checks `effectivePermissions` (re-querying DB if `context.permissions.length === 0`) against all required keys (`requirePermission`) or any required key (`requireAnyPermission`). Throws `403 ForbiddenError` on failure.

---

## 5. Authentication & Session Flow

Source: [`auth.routes.ts`](../server/src/modules/auth/routes/auth.routes.ts), [`auth.controller.ts`](../server/src/modules/auth/controllers/auth.controller.ts), [`auth.service.ts`](../server/src/modules/auth/services/auth.service.ts).

1. **`POST /api/v1/auth/register`**
   - Normalizes email, checks uniqueness (`409 ConflictError` if exists), hashes password with `bcryptjs` (salt cost 12), inserts into `users` (`status: 'ACTIVE'`). Does **not** create an organization or session.
2. **`POST /api/v1/auth/login`**
   - Verifies user exists, `user.status === 'ACTIVE'`, and password matches `passwordHash`.
   - Updates `users.lastLoginAt`.
   - Generates a random 40-byte hex refresh token, hashes it with SHA-256 (`hashRefreshToken`), and stores a row in `sessions` (`expiresAt` = now + 7d, `ipAddress`, `userAgent`).
   - Issues a 15m JWT access token (`{ sub, email, type: 'access' }`), sets the raw refresh token in an `HttpOnly` cookie (`refreshToken`), and returns `{ user, accessToken, token }`.
3. **`POST /api/v1/auth/refresh`**
   - Reads refresh token from cookie (or body fallback via `getRefreshTokenFromRequest`), hashes it, and looks up `sessions`.
   - **Reuse Detection:** If `session.revokedAt !== null`, it revokes **all** sessions for that `userId` and returns `401`.
   - Otherwise verifies expiration and `user.status === 'ACTIVE'`, rotates the refresh token in-place (`updateSessionToken`), sets new cookie, and returns a new access token.
4. **`POST /api/v1/auth/logout` / `POST /api/v1/auth/logout-all` / `POST /api/v1/auth/change-password`**
   - Revokes current session (`logout`) or all sessions (`logoutAll`, `changePassword`) and clears cookie.
5. **`GET /api/v1/auth/me`**
   - Protected by `requireAuth` only; returns `users` profile without org or role info.

---

## 6. Organization Creation & Membership Flow

Source: [`organization.routes.ts`](../server/src/modules/organization/routes/organization.routes.ts), [`organization.service.ts`](../server/src/modules/organization/services/organization.service.ts), [`organization.repository.ts`](../server/src/modules/organization/repositories/organization.repository.ts).

- `GET /api/v1/organizations`: Lists all `ACTIVE` organizations where the user has an `ACTIVE` row in `organization_memberships`.
- `GET /api/v1/organizations/current`: Runs `requireOrganization` and returns `{ context: req.context, organization }`.
- `GET /api/v1/organizations/:id`: Checks `organization_memberships` (`ACTIVE`) and returns organization metadata.
- **`POST /api/v1/organizations`** (`createWithMembership` transaction):
  1. Calls `PermissionRegistry.syncToDatabase()` (inserts any in-memory registered permissions into `permissions` table with `ON CONFLICT DO NOTHING`).
  2. Inserts the new `organizations` row (`status: 'ACTIVE'`).
  3. Creates **3 system roles** (`isSystem: true`) for this organization in `roles`:
     - **`Owner`** (`slug: 'owner'`) → gets **ALL** rows currently in `permissions` table.
     - **`Admin`** (`slug: 'admin'`) → gets all rows in `permissions` where `!p.key.includes('.delete')`.
     - **`Member`** (`slug: 'member'`) → gets all rows in `permissions` where `p.key.endsWith('.view')`.
  4. Inserts an `ACTIVE` `organization_memberships` row for the creating `userId`.
  5. Inserts an `organization_membership_roles` row linking that membership to `Owner`.

> **Missing Capability Notice:** There is currently **no backend endpoint** to invite or add another user to an organization (`organization_memberships` is only written by `POST /api/v1/organizations` or `seed.ts`).

---

## 7. Roles & Permissions (RBAC) Flow in Detail

### 7.1 Database Schema ([`roles.ts`](../server/src/database/schema/rbac/roles.ts), [`permissions.ts`](../server/src/database/schema/rbac/permissions.ts), [`memberships.ts`](../server/src/database/schema/organization/memberships.ts))

```text
users (global)
  │ 1:N
  ▼
organization_memberships (organization_id, user_id, status: ACTIVE|INVITED|SUSPENDED)
  │
  │ M:N via organization_membership_roles (membership_id, role_id)
  ▼
roles (id, organization_id, name, slug, description, is_system)
  │   UNIQUE(organization_id, slug)
  │
  │ M:N via role_permissions (role_id, permission_id)
  ▼
permissions (id, key [UNIQUE], name, description, module, resource, action)
```

Key design points:
- **Roles are strictly tenant-scoped** (`roles.organization_id` is NOT NULL). Every organization has its own copy of `Owner`, `Admin`, `Member`, plus any custom roles it creates.
- **Permissions are global** (`permissions.key` is globally unique, formatted `<module>.<resource>.<action>`).
- **Multi-Role Union:** A single `organization_memberships` record can have **multiple** rows in `organization_membership_roles`. Effective permissions are computed by `RbacRepository.getEffectivePermissions(userId, organizationId)` as a `SELECT DISTINCT permissions.key` joining:
  `organization_memberships (ACTIVE)` ➔ `organization_membership_roles` ➔ `roles (same org)` ➔ `role_permissions` ➔ `permissions`.

### 7.2 Permission Registration Flow (`PermissionRegistry`)
Source: [`permissionRegistry.ts`](../server/src/platform/rbac/permissionRegistry.ts)

1. `permissionRegistry.ts` defines `PLATFORM_PERMISSIONS` (19 keys, e.g., `platform.role.*`, `platform.member.*`, `platform.organization.*`, `platform.audit.view`, `platform.settings.*`, `platform.notification.*`, `platform.attachment.*`, `platform.activity.view`) and calls `PermissionRegistry.register(PLATFORM_PERMISSIONS)` at module import time.
2. Each business module defines its permissions in `server/src/modules/<mod>/permissions/<mod>.permissions.ts` and calls `PermissionRegistry.register(...)` at import time:
   - `sales`: imported in `modules/sales/index.ts` (18 keys)
   - `purchase`: imported in `modules/purchase/index.ts` (22 keys)
   - `hr`: imported in `modules/hr/index.ts` (20 keys)
   - `inventory`: imported in `modules/inventory/index.ts` (21 keys — though `inventory` router is unmounted)
   - `CRM`: defined in `modules/CRM/permissions/crm.permissions.ts` (27 keys), **but NOT imported in `modules/CRM/index.ts`**.
3. `PermissionRegistry.syncToDatabase()` is **not** called at server startup. It runs lazily during:
   - `OrganizationRepository.createWithMembership()`
   - `RbacService.listPermissions()` (`GET /api/v1/permissions`)
   - `RbacService.createRole()` (`POST /api/v1/roles`)
   - `RbacService.setRolePermissions()` (`PUT /api/v1/roles/:id/permissions`)

### 7.3 RBAC Endpoints & Rules ([`rbac.service.ts`](../server/src/modules/rbac/services/rbac.service.ts))

| Endpoint | Permission Required | Behavior & Rules |
| :--- | :--- | :--- |
| `GET /api/v1/permissions` | `platform.role.view` | Calls `PermissionRegistry.syncToDatabase()`, returns all rows from `permissions` table. |
| `GET /api/v1/me/permissions` | *(None beyond auth+org)* | Returns `{ userId, organizationId, roles, permissions }` from `rbacRepo`. |
| `GET /api/v1/roles` | `platform.role.view` | Lists all roles in the org along with each role's `permissions` keys. |
| `GET /api/v1/roles/:id` | `platform.role.view` | Returns single role + permissions in the org. |
| `POST /api/v1/roles` | `platform.role.create` | Creates custom role (`isSystem: false`), slugifies name/slug, checks `(org, slug)` uniqueness, validates all permission keys exist in DB, writes `roles` + `role_permissions` in a transaction. |
| `PATCH /api/v1/roles/:id` | `platform.role.update` | Blocks modifying `name` if `role.isSystem === true`, **allows** updating `description` on system roles. |
| `DELETE /api/v1/roles/:id` | `platform.role.delete` | Blocks if `role.isSystem === true` or if `countAssignedMembers(role.id) > 0`. |
| `PUT /api/v1/roles/:id/permissions` | `platform.role.assign` | Validates permission keys exist, atomically deletes & replaces all `role_permissions` for `roleId`. **Does NOT check `isSystem`**. |
| `GET /api/v1/members` | `platform.member.view` | Lists org memberships joined with `users`, plus each member's assigned roles (`id, name, slug, isSystem`). |
| `GET /api/v1/members/:membershipId` | `platform.member.view` | Returns single member + assigned roles. |
| `POST /api/v1/members/:membershipId/roles` | `platform.member.assign_role` | Verifies membership and role both belong to `organizationId`, inserts into `organization_membership_roles` (`onConflictDoNothing`). |
| `DELETE /api/v1/members/:membershipId/roles/:roleId` | `platform.member.remove_role` | If `role.slug === 'owner'`, checks `countActiveOwners(organizationId) <= 1` and blocks removing the last active Owner (`400 BadRequestError`). |

---

## 8. Domain Modules & Platform Services Flow

### 8.1 Domain Module Internal Layering
All domain modules (`CRM`, `sales`, `purchase`, `hr`, `inventory`) follow the same 6-layer pattern per resource:
1. **`routes/*.routes.ts`**: Applies `requireAuth`, `requireOrganization`, per-endpoint `requirePermission(...)`, and `validateRequest(...)`.
2. **`validators/*.validator.ts`**: Zod schemas for `body`, `query`, `params`.
3. **`controllers/*.controller.ts`**: Extracts `req.context!.organizationId`, `req.context!.userId`, `req.params/query/body`, invokes service, returns `ApiResponse`.
4. **`services/*.service.ts`**: Business rules, status state machines, cross-repo validation, financial calculations, and (in newer modules like `inventory`) direct calls to `platformAuditService` / `platformEventBus`.
5. **`repositories/*.repository.ts`**: Drizzle queries always filtering by `organizationId`.
6. **`mappers/*.mapper.ts` & `dto/*.dto.ts`**: Maps DB rows to response DTOs.

### 8.2 Platform Services (`server/src/platform/services/`)
Exposed both as singletons (`platformServices`) and HTTP endpoints under `/api/v1/platform/*`:
- **Sequence (`sequence.service.ts`)**: Atomic PostgreSQL `INSERT ... ON CONFLICT DO UPDATE` on `platform_sequences` for gapless per-org numbers (e.g., `SO-00001`).
- **Audit (`audit.service.ts`)**: Writes immutable `old_values`/`new_values` JSONB logs to `platform_audit_logs`; read via `GET /api/v1/platform/audit-logs` (`platform.audit.view`).
- **Settings (`settings.service.ts`)**: Per-org, per-module JSONB key/value settings in `platform_settings` (`/api/v1/platform/settings`).
- **Notifications (`notification.service.ts`)**: User-targeted in-app notifications in `platform_notifications` (`/api/v1/platform/notifications`).
- **Attachments (`attachment.service.ts`)**: File upload/download metadata in `platform_attachments` (`/api/v1/platform/attachments`).
- **Activities (`activity.service.ts`)**: Entity activity timeline in `platform_activities` (`/api/v1/platform/activities`).

---

## 9. Why Roles & Permissions Are Currently Confusing (Verified Code Findings)

If you are planning to refactor or redesign roles, here are the exact sources of confusion and bugs in the current backend implementation:

### 1. `Owner` Check Uses `role.name` in Middleware vs `role.slug` in Service
- **Middleware (`rbac.middleware.ts:37-38, 90-91`)**: Calls `getUserRoleNames()`, which returns `roles.name`, and checks `r.toLowerCase() === 'owner'`.
- **Service/Repo (`rbac.service.ts:338`, `rbac.repository.ts:238`)**: Checks `role.slug === 'owner'`.
- **Impact:** Role `name` is **not unique** per organization (only `(organization_id, slug)` is unique). Anyone with `platform.role.create` could create a custom role named `"Owner"` (slug `"custom-owner"`) and bypass all `requirePermission` checks, or renaming/localizing a name breaks the bypass check.

### 2. `Owner` Superuser Bypass vs. `GET /api/v1/me/permissions` Mismatch
- In `requirePermission`, an `Owner` bypasses permission checks completely—even if `role_permissions` is missing entries.
- **However**, `GET /api/v1/me/permissions` (which the frontend uses to hide/show UI navigation and buttons) only returns rows explicitly present in `role_permissions`.
- Since `Owner` permissions are only copied into `role_permissions` **once** at organization creation time (`createWithMembership`), any permissions added later (or missing at creation time, like `CRM` permissions!) are **missing** from `GET /api/v1/me/permissions` for existing `Owner` users.

### 3. `Admin` and `Member` Default Provisioning Is Overly Broad & Risky
In [`organization.repository.ts:119-139`](../server/src/modules/organization/repositories/organization.repository.ts#L119-L139):
- **`Admin`** gets `!p.key.includes('.delete')`. This means `Admin` automatically receives `platform.role.create`, `platform.role.update`, `platform.role.assign`, and `platform.member.assign_role`—allowing an `Admin` to assign the `Owner` role to themselves or edit `Owner`'s permissions!
- **`Member`** gets `p.key.endsWith('.view')`. This gives every basic `Member` read access to **all** sensitive `.view` endpoints: `platform.audit.view`, `platform.role.view`, `platform.member.view`, `platform.settings.view`, `hr.employee.view`, `hr.expense.view`, `sales.invoice.view`, etc.

### 4. System Roles (`isSystem: true`) Are Half-Protected
- `deleteRole` blocks deleting `isSystem: true` roles.
- `updateRole` blocks changing `name` when `isSystem: true`, but allows changing `description`.
- **`setRolePermissions` (`PUT /api/v1/roles/:id/permissions`) has NO `isSystem` check at all**—so `Owner`, `Admin`, and `Member` permissions can be wiped or overwritten via API.

### 5. Documentation vs. Implementation Drift
- [`PROJECT_DOCUMENTATION.md`](../docs/PROJECT_DOCUMENTATION.md) mentions 4 system roles (`Owner`, `Admin`, `Member`, `Viewer`), and [`docs/platform/rbac.md`](../docs/platform/rbac.md) describes a global `SUPER_ADMIN` role.
- **In code:** There is **no `Viewer` system role** and **no `SUPER_ADMIN` role** anywhere in the database or middleware (`isSuperAdmin` only exists as an unused optional field on the `OrganizationContext` TypeScript interface).
- [`permissions.constants.ts`](../server/src/platform/contracts/rbac/permissions.constants.ts) lists outdated keys (`platform.roles.view`, `platform.files.upload`) that do not match [`permissionRegistry.ts`](../server/src/platform/rbac/permissionRegistry.ts) (`platform.role.view`, `platform.attachment.create`).

### 6. Confusing `OrganizationContext` & Duplicate DB Queries on Every Request
- `OrganizationContext` ([`organization.types.ts:39-50`](../server/src/platform/contracts/organization/organization.types.ts#L39-L50)) contains singular `roleId: string` and `roleName: string`, even though users have **multiple** roles via `organization_membership_roles`.
- `requireOrganization` sets `roleId: ''` and `roleName: roles.join(', ') || 'Member'` (reporting `'Member'` even if the user has **0 roles**!).
- Then `requirePermission` immediately runs **another** DB query (`rbacRepo.getUserRoleNames`) on every single route, and re-queries `getEffectivePermissions` whenever `context.permissions` is empty (such as when a user genuinely has 0 permissions).

### 7. Permission Sync & Module Registration Gaps
- `CRM` permissions (`server/src/modules/CRM/permissions/crm.permissions.ts`) are **not imported** in `server/src/modules/CRM/index.ts`, so `PermissionRegistry` does not automatically register CRM permissions during normal server startup.
- `PermissionRegistry.syncToDatabase()` is not executed on server startup and uses `.onConflictDoNothing()`, so permission metadata edits never update existing DB rows.
- `seed.ts` creates `admin@tarunaerp.com`, `Taruna Enterprise HQ`, and a membership row, **but creates zero roles and zero role assignments**, leaving the seeded admin with no roles or permissions.
- Action verbs are inconsistent across modules (`.update` vs `.edit`, `.create` reused on `PUT` in HR Leave/Expense, `sales.order.*` reused for Quotations).
- There is no member invite/creation API to add users to an organization so roles can actually be assigned to non-creator users via normal product flow.
