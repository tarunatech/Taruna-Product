# Role-Based Access Control (RBAC) & Permission Architecture

**Date:** 2026-08-21  
**Status:** Approved Platform Standard  
**Layer:** Platform Security & Authorization Engine (`/api/v1/roles`, `/api/v1/members`, `/api/v1/permissions`)

---

## 1. Overview

TarunaERP implements a fine-grained, organization-scoped Role-Based Access Control (RBAC) system. The authorization layer answers **"What are you allowed to do?"**, building upon the identity and tenant context layers:

```
Request ──► [ requireAuth ] ──► [ requireOrganization ] ──► [ requirePermission(...) ] ──► Controller
             (Who are you?)      (Which organization?)        (What can you do?)
```

---

## 2. Organization-Scoped RBAC Model

All roles in TarunaERP belong to a specific tenant organization. Roles are never global and do not bleed across organization boundaries.

```
+-----------------------------------------------------------------------------------+
|                              ORGANIZATION (TENANT)                                |
+-----------------------------------------------------------------------------------+
        |                                                    |
        | 1:N                                                | 1:N
        v                                                    v
+-----------------------------+                     +-------------------------------+
|  ORGANIZATION MEMBERSHIPS   |                     |            ROLES              |
|   (User in Organization)    |                     |  (Owner, Admin, Custom Roles) |
+-----------------------------+                     +-------------------------------+
        │                                                    │
        │                       1:N                          │
        └────────────────────────┬───────────────────────────┘
                                 │
                                 v
                +---------------------------------+
                |  ORGANIZATION_MEMBERSHIP_ROLES  |
                |   (Multi-Role Association)      |
                +---------------------------------+
                                 │
                                 │ Aggregates Permissions
                                 v
                +---------------------------------+
                |        ROLE_PERMISSIONS         |
                +---------------------------------+
                                 │
                                 v
                +---------------------------------+
                |       PERMISSIONS CATALOG       |
                |   (sales.order.create, etc.)    |
                +---------------------------------+
```

---

## 3. Database Schema

### 3.1 `roles` Table
Stores organization-scoped roles:

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | Primary Key | Role unique identifier |
| `organization_id` | UUID | FK -> `organizations.id` (CASCADE) | Tenant boundary |
| `name` | TEXT | Not Null | Display name (e.g. "Senior Auditor") |
| `slug` | TEXT | Not Null | URL slug unique within organization |
| `description` | TEXT | Nullable | Role description |
| `is_system` | BOOLEAN | Default `false` | `true` for system roles (`Owner`, `Admin`, `Member`) |
| `created_at` | TIMESTAMP | Default NOW() | Creation timestamp |
| `updated_at` | TIMESTAMP | Default NOW() | Modification timestamp |

- **Unique Constraint:** `(organization_id, slug)`

### 3.2 `permissions` Table
Centralized immutable catalog of all platform and business module permissions:

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | Primary Key | Unique permission identifier |
| `key` | TEXT | Unique, Not Null | Dot-notation string (`<module>.<resource>.<action>`) |
| `name` | TEXT | Not Null | Human-readable title |
| `description` | TEXT | Nullable | Permission documentation |
| `module` | TEXT | Not Null | Module identifier (`platform`, `sales`, `crm`, etc.) |
| `resource` | TEXT | Not Null | Resource target (`role`, `member`, `order`, `lead`) |
| `action` | TEXT | Not Null | Action verb (`view`, `create`, `update`, `delete`, `approve`) |
| `created_at` | TIMESTAMP | Default NOW() | Inception timestamp |

### 3.3 `role_permissions` Table
Associates permissions with roles:

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | Primary Key | Join record identifier |
| `role_id` | UUID | FK -> `roles.id` (CASCADE) | Target role |
| `permission_id` | UUID | FK -> `permissions.id` (CASCADE) | Target permission |
| `created_at` | TIMESTAMP | Default NOW() | Assignment timestamp |

- **Unique Constraint:** `(role_id, permission_id)`

### 3.4 `organization_membership_roles` Table
Connects memberships to roles, enabling **multiple roles per user**:

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | Primary Key | Association identifier |
| `membership_id` | UUID | FK -> `organization_memberships.id` (CASCADE) | User membership |
| `role_id` | UUID | FK -> `roles.id` (CASCADE) | Assigned role |
| `created_at` | TIMESTAMP | Default NOW() | Assignment timestamp |

- **Unique Constraint:** `(membership_id, role_id)`

---

## 4. System Roles & Provisioning

When a new organization is created, the system automatically initializes 3 system roles inside the creation transaction:

1. **`Owner` (`slug: 'owner'`, `is_system: true`):**
   - Holds all platform and business module permissions.
   - Automatically assigned to the organization creator.
   - Protected: cannot be deleted or stripped if it's the last remaining owner.
2. **`Admin` (`slug: 'admin'`, `is_system: true`):**
   - Holds operational and member management permissions.
3. **`Member` (`slug: 'member'`, `is_system: true`):**
   - Holds baseline view permissions.

---

## 5. Multi-Role Support & Effective Permissions (`UNION`)

A user membership can hold multiple roles simultaneously. The effective permissions are computed as the mathematical **`UNION`** of all active roles:

$$\text{Effective Permissions} = \bigcup_{r \in \text{Assigned Roles}} \text{Permissions}(r)$$

**Example:**
- Role 1 (Sales Executive): `['sales.quotation.create', 'sales.order.view']`
- Role 2 (Finance Approver): `['sales.order.approve', 'accounting.invoice.view']`
- **Effective Permissions:** `['sales.quotation.create', 'sales.order.view', 'sales.order.approve', 'accounting.invoice.view']`

---

## 6. Authorization Middleware (`requirePermission`)

```typescript
import { Router } from 'express';
import { requireAuth } from '@/common/middleware/auth.middleware';
import { requireOrganization } from '@/common/middleware/organizationContext.middleware';
import { requirePermission } from '@/common/middleware/rbac.middleware';

const router = Router();
router.use(requireAuth);
router.use(requireOrganization);

// Protecting specific route
router.post('/orders', requirePermission('sales.order.create'), orderController.create);
router.post('/orders/:id/approve', requirePermission('sales.order.approve'), orderController.approve);
```

### Authorization Error Format
When a user lacks the required permission:
```json
{
  "success": false,
  "statusCode": 403,
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not have permission to perform this action",
    "details": null
  },
  "timestamp": "2026-08-21T06:45:00.000Z"
}
```

---

## 7. Safety Constraints & Owner Protection

1. **System Role Protection:** `is_system = true` roles (`Owner`, `Admin`, `Member`) cannot be deleted or renamed.
2. **Owner Lockout Protection:** Attempting to remove the `Owner` role from the sole active owner in an organization is rejected with `400 Bad Request`. An organization must always have at least one active Owner.
3. **Tenant Isolation:** Cross-tenant role assignment is strictly prohibited. Attempting to assign an Org B role to an Org A member throws `400 Bad Request`.
4. **No Permissions in JWT:** Permissions are resolved dynamically from the database or session cache to ensure permission revocations take effect immediately.

---

## 8. RBAC API Endpoints Reference

### Roles (`/api/v1/roles`)
- `POST /api/v1/roles`: Create custom role (`platform.role.create`).
- `GET /api/v1/roles`: List organization roles with permissions (`platform.role.view`).
- `GET /api/v1/roles/:id`: Get role details and permissions (`platform.role.view`).
- `PATCH /api/v1/roles/:id`: Update role name/description (`platform.role.update`).
- `DELETE /api/v1/roles/:id`: Delete custom role (`platform.role.delete`).
- `PUT /api/v1/roles/:id/permissions`: Replace role permissions (`platform.role.assign`).

### Members (`/api/v1/members`)
- `GET /api/v1/members`: List organization members with assigned roles (`platform.member.view`).
- `GET /api/v1/members/:membershipId`: Get member details (`platform.member.view`).
- `POST /api/v1/members/:membershipId/roles`: Assign role to member (`platform.member.assign_role`).
- `DELETE /api/v1/members/:membershipId/roles/:roleId`: Remove role from member (`platform.member.remove_role`).

### User Permissions (`/api/v1/me/permissions`)
- `GET /api/v1/me/permissions`: Retrieve current user's active tenant roles and effective permissions.
