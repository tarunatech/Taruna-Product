# Phase 3 Completion Report: RBAC & Permission System

**Date:** 2026-08-21  
**Status:** Completed & Fully Validated  
**Milestone:** Phase 3 — Platform Authorization Engine  
**Platform:** TarunaERP Modular Monolith

---

## 1. Initial Analysis

Phase 2 established user identity, secure authentication, refresh token rotation, and multi-tenant organization context. Phase 3 builds the enterprise authorization layer on top of Phase 2, strictly enforcing the principle:
- **Authentication:** "Who are you?" (`requireAuth`)
- **Organization Context:** "Which organization are you operating in?" (`requireOrganization`)
- **Authorization:** "What are you allowed to do?" (`requirePermission`)

---

## 2. RBAC Architecture

```
+-----------------------------------------------------------------------------------+
|                              ORGANIZATION (TENANT)                                |
+-----------------------------------------------------------------------------------+
        │                                                    │
        │ 1:N                                                │ 1:N
        ▼                                                    ▼
+-----------------------------+                     +-------------------------------+
|  ORGANIZATION MEMBERSHIPS   |                     |            ROLES              |
|   (User in Organization)    |                     |  (Owner, Admin, Custom Roles) |
+-----------------------------+                     +-------------------------------+
        │                                                    │
        │                       1:N                          │
        └────────────────────────┬───────────────────────────┘
                                 │
                                 ▼
                +---------------------------------+
                |  ORGANIZATION_MEMBERSHIP_ROLES  |
                |   (Multi-Role Association)      |
                +---------------------------------+
                                 │
                                 │ Aggregates Permissions
                                 ▼
                +---------------------------------+
                |        ROLE_PERMISSIONS         |
                +---------------------------------+
                                 │
                                 ▼
                +---------------------------------+
                |       PERMISSIONS CATALOG       |
                |   (sales.order.create, etc.)    |
                +---------------------------------+
```

---

## 3. Database Models

Implemented using PostgreSQL & Drizzle ORM in `server/src/database/schema/`:
1. **`roles` Table:**
   - `id`: UUID (Primary Key)
   - `organization_id`: UUID (FK -> `organizations.id` ON DELETE CASCADE)
   - `name`: TEXT (Role display title)
   - `slug`: TEXT (Unique identifier within organization)
   - `description`: TEXT (Optional role summary)
   - `is_system`: BOOLEAN (True for `Owner`, `Admin`, `Member`)
   - `created_at`, `updated_at`: TIMESTAMP
   - **Constraints:** UNIQUE `(organization_id, slug)`, INDEX on `organization_id`.
2. **`permissions` Table:**
   - `id`: UUID (Primary Key)
   - `key`: TEXT (Unique dot-notation identifier, e.g. `platform.role.create`)
   - `name`: TEXT (Human readable title)
   - `description`: TEXT (Documentation)
   - `module`: TEXT (`platform`, `sales`, `crm`, etc.)
   - `resource`: TEXT (`role`, `member`, `order`, etc.)
   - `action`: TEXT (`view`, `create`, `update`, `delete`, `approve`)
   - `created_at`: TIMESTAMP
   - **Constraints:** UNIQUE `key`, INDEX on `key`, INDEX on `module`.
3. **`role_permissions` Table:**
   - `id`: UUID (Primary Key)
   - `role_id`: UUID (FK -> `roles.id` ON DELETE CASCADE)
   - `permission_id`: UUID (FK -> `permissions.id` ON DELETE CASCADE)
   - `created_at`: TIMESTAMP
   - **Constraints:** UNIQUE `(role_id, permission_id)`.
4. **`organization_membership_roles` Table:**
   - `id`: UUID (Primary Key)
   - `membership_id`: UUID (FK -> `organization_memberships.id` ON DELETE CASCADE)
   - `role_id`: UUID (FK -> `roles.id` ON DELETE CASCADE)
   - `created_at`: TIMESTAMP
   - **Constraints:** UNIQUE `(membership_id, role_id)`.

---

## 4. Roles & System Role Provisioning

- **Organization-Scoped:** Roles belong strictly to a tenant. There are no global roles that bleed across organizations.
- **Transactional Provisioning:** When an organization is created (`OrganizationRepository.createWithMembership`), the system executes a single PostgreSQL transaction that:
  1. Inserts the Organization record.
  2. Provisions system roles: `Owner`, `Admin`, and `Member`.
  3. Attaches all platform permissions to the `Owner` role.
  4. Inserts creator `organization_memberships` (`ACTIVE`).
  5. Assigns the `Owner` role to the creator in `organization_membership_roles`.

---

## 5. Permissions Catalog & Registry

- **Format:** Dot-notation standard: `<module>.<resource>.<action>` (e.g. `platform.role.view`, `sales.order.create`).
- **Platform Extensibility (`PermissionRegistry`):** Future business modules (Sales, CRM, Inventory) can register permissions during startup via:
  ```typescript
  PermissionRegistry.register([
    {
      key: 'sales.order.create',
      name: 'Create Sales Order',
      description: 'Allows drafting sales orders',
      group: 'Sales Orders',
      module: 'sales',
    }
  ]);
  ```

---

## 6. Multi-Role Support & Effective Permissions (`UNION`)

- Users can hold multiple roles in the same organization (e.g., Sales Executive + Inventory Approver).
- Effective permissions are computed via SQL distinct join as the mathematical `UNION` of all active roles.
- Permissions are never stored in JWT tokens; they are resolved dynamically from the database per session to allow immediate revocation.

---

## 7. Authorization Middleware (`requirePermission`)

- Executes after `requireAuth` and `requireOrganization`.
- Verifies that the caller holds the required permission or belongs to the `Owner` system role.
- Rejects unauthorized access with `403 Forbidden` (`FORBIDDEN`).

---

## 8. Owner Protection & Safety Rules

1. **System Role Protection:** `Owner`, `Admin`, and `Member` system roles cannot be deleted or renamed.
2. **Owner Lockout Protection:** The system enforces that an organization must always have at least one active `Owner`. Attempting to remove or demote the last remaining owner is blocked with `400 Bad Request`.
3. **Tenant Isolation:** Cross-organization role assignments are rejected with `400 Bad Request`.

---

## 9. Frontend Permission Foundation

- **`usePermissions()` (`client/src/features/auth/hooks/usePermissions.ts`):** React hook with TanStack Query caching for `hasPermission()`, `hasAnyPermission()`, and `hasAllPermissions()`.
- **`<RequirePermission>` (`client/src/components/common/RequirePermission.tsx`):** Declarative component for conditional UX rendering.
- **Frontend vs Backend Rule:** Frontend checks are strictly for UX visibility; backend authorization via `requirePermission` remains mandatory.

---

## 10. API Endpoints

| Method | Endpoint | Protection | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/roles` | `requirePermission('platform.role.create')` | Create custom organization role |
| `GET` | `/api/v1/roles` | `requirePermission('platform.role.view')` | List all organization roles |
| `GET` | `/api/v1/roles/:id` | `requirePermission('platform.role.view')` | Get role details with permissions |
| `PATCH` | `/api/v1/roles/:id` | `requirePermission('platform.role.update')` | Update custom role |
| `DELETE` | `/api/v1/roles/:id` | `requirePermission('platform.role.delete')` | Delete unassigned custom role |
| `PUT` | `/api/v1/roles/:id/permissions` | `requirePermission('platform.role.assign')` | Replace role permissions |
| `GET` | `/api/v1/members` | `requirePermission('platform.member.view')` | List members with assigned roles |
| `GET` | `/api/v1/members/:id` | `requirePermission('platform.member.view')` | Get member details with roles |
| `POST` | `/api/v1/members/:id/roles` | `requirePermission('platform.member.assign_role')` | Assign role to member |
| `DELETE` | `/api/v1/members/:id/roles/:roleId` | `requirePermission('platform.member.remove_role')` | Revoke role from member |
| `GET` | `/api/v1/permissions` | `requirePermission('platform.role.view')` | List all catalog permissions |
| `GET` | `/api/v1/me/permissions` | `requireAuth` + `requireOrganization` | Retrieve caller's effective permissions |

---

## 11. Automated Test Results

### Test Execution: `npm --prefix server test`
```
▶ Phase 1 — Backend Foundation Tests (12 tests)
  ✔ Pass (12/12)
▶ Phase 2 — Identity & Authentication Tests (21 tests)
  ✔ Pass (21/21)
▶ Phase 2 — Organization Context & Multi-Tenancy Tests (8 tests)
  ✔ Pass (8/8)
▶ Phase 3 — RBAC & Permission System Tests (25 tests)
  ✔ Permission Catalog & Registry (2 tests)
  ✔ Organization System Roles Provisioning (2 tests)
  ✔ Custom Role Management & System Role Protection (7 tests)
  ✔ Member Role Assignment & Multi-Role UNION (5 tests)
  ✔ Authorization Middleware Enforcement (4 tests)
  ✔ Owner Protection Rule (2 tests)
  ✔ Multi-Tenant Role Isolation (3 tests)
▶ Platform Contracts & Feature Tests (12 tests)
  ✔ Pass (12/12)

ℹ tests 78 | suites 30 | pass 78 | fail 0 | cancelled 0 | skipped 0
```

---

## 12. Build Results

- **Server Compilation (`npm --prefix server run build`):** `tsc` compiled with **0 errors**.
- **Client Build (`npm --prefix client run build`):** `tsc -b && vite build` built in 2.89s with **0 errors**.

---

## 13. Security Review Checklist

- [x] Permissions are organization-scoped through roles.
- [x] Cross-tenant role assignment strictly blocked.
- [x] Cross-tenant role lookup returns 404.
- [x] Non-member access to organization context returns 403.
- [x] System roles (`Owner`, `Admin`, `Member`) cannot be deleted or renamed.
- [x] Last remaining Owner cannot be removed (prevents tenant lockout).
- [x] Permissions are not stored in JWTs (resolved dynamically per request).
- [x] Generic error codes used (`FORBIDDEN`, `UNAUTHORIZED`).
- [x] No secrets committed.

---

## 14. Phase 4 Prerequisites

With Phase 3 complete and verified:
1. Business modules can now define permissions in `manifest.json` or register them via `PermissionRegistry.register()`.
2. Business routes can be protected using `requirePermission('module.resource.action')`.
3. Ready for **Phase 4: Module Registry & Event Bus Architecture**.

---

## 15. Final Stop Condition

Phase 3 is complete. In accordance with platform directives:
**STOP. Do NOT start Phase 4.**
