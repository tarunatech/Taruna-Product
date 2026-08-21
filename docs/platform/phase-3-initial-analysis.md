# Phase 3 Initial Analysis: Role-Based Access Control (RBAC) & Permission System

**Date:** 2026-08-21  
**Status:** Completed Analysis  
**Milestone:** Phase 3 — Platform Authorization Layer  
**Platform:** TarunaERP Modular Monolith

---

## 1. Overview & Baseline Inspection

Phase 2 established a robust identity, authentication, and multi-tenant organization context foundation:
- `users`: Core identity table with normalized email and bcrypt passwords.
- `organizations`: Tenant root entity (`id`, `name`, `slug`, `status`).
- `organization_memberships`: Join table between `users` and `organizations` (`status: 'ACTIVE' | 'INVITED' | 'SUSPENDED'`).
- `sessions`: Refresh token rotation and reuse detection.
- `requireAuth`: Injects `req.auth = { userId, email }`.
- `requireOrganization`: Validates active membership against PostgreSQL and injects `req.context = { organizationId, userId, userEmail, roleId: '', roleName: '', permissions: [] }`.

Phase 3 builds the authorization layer ("What are you allowed to do?") on top of Phase 2 ("Who are you?" and "Which organization are you operating in?").

---

## 2. Authorization-Related Structures Inherited from Phase 2

1. **Request Context Placeholder:**
   - In `server/src/common/middleware/organizationContext.middleware.ts`, `req.context` was designed with placeholder fields for Phase 3:
     ```typescript
     req.context = {
       organizationId: org.id,
       organizationSlug: org.slug,
       userId,
       userEmail,
       roleId: '',
       roleName: '',
       permissions: [],
     };
     ```
2. **Contracts (`server/src/platform/contracts/rbac/rbac.types.ts`):**
   - `PermissionDefinition` (`key`, `name`, `description`, `group`, `module`).
   - `RoleDefinition` (`id`, `organizationId`, `name`, `isSystemRole`, `permissions`).
   - `IPermissionChecker` (`hasPermission`, `hasAnyPermission`, `hasAllPermissions`).
3. **Database Transactions (`server/src/database/db.ts`):**
   - Ready for atomic multi-entity transactions during organization creation (Organization + System Roles + Role Permissions + Creator Membership + Owner Role Assignment).

---

## 3. Integration Points & Key Architectural Requirements

1. **Organization-Scoped Roles:**
   - Roles MUST belong to a specific `organization_id`. There are no global roles that bleed across tenants.
   - Each organization initializes with 3 default system roles upon creation: `OWNER`, `ADMIN`, `MEMBER`.
   - Organizations can define unlimited custom roles (`is_system = false`).
2. **Multi-Role Support & Permission Union:**
   - A membership can hold multiple roles simultaneously via `organization_membership_roles`.
   - Effective permissions for a user in an organization represent the mathematical `UNION` of permissions across all their active roles in that organization.
3. **Permission Catalog:**
   - Permissions are immutable, stable dot-notation strings: `<module>.<resource>.<action>` (e.g. `platform.role.view`, `sales.order.create`).
   - Managed centrally in the database `permissions` table and supported by an extensible `PermissionRegistry`.
4. **Authorization Middleware (`requirePermission`):**
   - Executes after `requireAuth` and `requireOrganization`.
   - Evaluates effective permissions and returns standard `403 Forbidden` (`FORBIDDEN`) if the user lacks the required permission.
5. **System Role & Owner Protection:**
   - System roles (`is_system = true`) cannot be deleted or renamed.
   - An organization must ALWAYS have at least one active `OWNER`. Operations attempting to remove or demote the last remaining owner are rejected.
6. **No Permissions in JWT:**
   - Permissions are resolved dynamically per request / session cache to ensure immediate revocation when permissions change.

---

## 4. Files Expected to Change & New Files to Create

### Backend Database Schema & Migrations:
- `[NEW]` `server/src/database/schema/roles.ts` (`roles` table)
- `[NEW]` `server/src/database/schema/permissions.ts` (`permissions`, `role_permissions`, `organization_membership_roles` tables)
- `[MODIFY]` `server/src/database/schema/index.ts` (export new tables)
- `[NEW]` `server/src/database/migrate-phase-3.ts` (migration script for DDL synchronization)

### Platform RBAC Module:
- `[NEW]` `server/src/platform/rbac/permissionRegistry.ts` (Platform permission registry)
- `[NEW]` `server/src/common/middleware/rbac.middleware.ts` (`requirePermission` middleware)
- `[NEW]` `server/src/modules/rbac/` (controllers, services, repositories, validators, dto, routes for roles, permissions, member role assignment)
- `[MODIFY]` `server/src/modules/organization/services/organization.service.ts` & `organization.repository.ts` (transactional initialization of system roles upon org creation)
- `[MODIFY]` `server/src/common/middleware/organizationContext.middleware.ts` (populate roles & permissions in `req.context`)
- `[MODIFY]` `server/src/routes/v1.routes.ts` (mount `/roles`, `/permissions`, `/members`)

### Frontend Foundation:
- `[NEW]` `client/src/features/auth/hooks/usePermissions.ts` (reactive permission hook)
- `[NEW]` `client/src/components/common/RequirePermission.tsx` (conditional UI gating)

### Tests:
- `[NEW]` `server/tests/phase-3-rbac.test.ts` (comprehensive RBAC test suite)

### Documentation:
- `[NEW]` `docs/platform/rbac-implementation.md`
- `[MODIFY]` `docs/platform/developer-guide.md`
- `[NEW]` `docs/platform/phase-3-completion.md`
