# Organization Context & Tenant Isolation Architecture

**Date:** 2026-08-21  
**Status:** Approved Platform Standard  
**Layer:** Platform Multi-Tenancy & Context Resolution (`/api/v1/organizations`)

---

## 1. Overview

TarunaERP is a multi-tenant business operating system. Every business entity (Customer, Order, Invoice, Warehouse, Employee, Ledger) belongs to an **Organization** (Tenant).

The Platform provides:
1. **Organization Data Model & Membership Management**
2. **Atomic Organization Creation**
3. **Tenant Context Middleware (`requireOrganization`)**
4. **Tenant Data Isolation Guarantees**

---

## 2. Multi-Tenant Organization Hierarchy

```
+-------------------------------------------------------------------------+
|                              ORGANIZATION                               |
|        (id, name, slug, currency, timezone, status: ACTIVE/SUSPENDED)   |
+-------------------------------------------------------------------------+
                                    |
                                    | 1:N
                                    v
+-------------------------------------------------------------------------+
|                       ORGANIZATION MEMBERSHIPS                          |
|         (organization_id, user_id, status: ACTIVE/INVITED/SUSPENDED)    |
+-------------------------------------------------------------------------+
                                    |
                                    | Context Established (req.context)
                                    v
+-------------------------------------------------------------------------+
|                         BUSINESS MODULE DATA                            |
|             (WHERE organization_id = req.context.organizationId)        |
+-------------------------------------------------------------------------+
```

---

## 3. Database Schema Models

### 3.1 `organizations` Table

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | Primary Key | Stable unique tenant identifier |
| `name` | TEXT | Not Null | Display name of the enterprise |
| `slug` | TEXT | Unique, Not Null | URL-safe unique slug |
| `currency` | TEXT | Default 'USD' | 3-letter ISO base currency |
| `timezone` | TEXT | Default 'UTC' | Operating timezone |
| `status` | TEXT | Default 'ACTIVE' | `ACTIVE`, `SUSPENDED` |
| `created_at` | TIMESTAMP | Default NOW() | Creation timestamp |
| `updated_at` | TIMESTAMP | Default NOW() | Modification timestamp |

### 3.2 `organization_memberships` Table

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | Primary Key | Unique membership record identifier |
| `organization_id` | UUID | FK -> `organizations.id` (CASCADE) | Organization foreign key |
| `user_id` | UUID | FK -> `users.id` (CASCADE) | User foreign key |
| `status` | TEXT | Default 'ACTIVE' | `ACTIVE`, `INVITED`, `SUSPENDED` |
| `joined_at` | TIMESTAMP | Default NOW() | Membership joining timestamp |
| `created_at` | TIMESTAMP | Default NOW() | Inception timestamp |
| `updated_at` | TIMESTAMP | Default NOW() | Modification timestamp |

**Indexes & Constraints:**
- Unique composite index on `(organization_id, user_id)` ensures a user cannot have duplicate memberships in the same organization.
- Index on `organization_id` for tenant member lookups.
- Index on `user_id` for listing user organizations.

---

## 4. Tenant Context Resolution Pipeline

```
Incoming HTTP Request (Headers: Authorization, X-Organization-ID)
                     │
                     ▼
          [ 1. requireAuth Middleware ]
   - Verifies Access JWT
   - Sets req.auth = { userId, email }
                     │
                     ▼
     [ 2. requireOrganization Middleware ]
   - Extracts X-Organization-ID header
   - Queries PostgreSQL:
       SELECT * FROM organization_memberships
       WHERE organization_id = $1 AND user_id = req.auth.userId
   - Validates membership exists & status === 'ACTIVE'
   - Validates organization exists & status === 'ACTIVE'
   - Sets req.context = { organizationId, userId, userEmail, ... }
                     │
                     ▼
        [ 3. Business Module Route Handler ]
   - Controller & Repository execute business logic:
       SELECT * FROM customers WHERE organization_id = req.context.organizationId
```

---

## 5. Tenant Isolation Rules for Developers

> [!IMPORTANT]
> **RULE 1:** Never trust `organization_id` supplied in request bodies or query parameters. Always use `req.context.organizationId`.

> [!IMPORTANT]
> **RULE 2:** Every SQL query in business modules MUST include `WHERE organization_id = req.context.organizationId` (or equivalent Drizzle condition `eq(table.organizationId, req.context.organizationId)`).

> [!WARNING]
> **RULE 3:** Never query all records without an organization filter on tenant-scoped tables. A query without `organization_id` is considered a critical security violation.

---

## 6. Organization API Endpoints

### 6.1 `POST /api/v1/organizations`
Creates a new organization and automatically grants the creator active membership in an atomic database transaction.

- **Request Headers:** `Authorization: Bearer <token>`
- **Request Body:**
  ```json
  {
    "name": "Acme Global Corp",
    "slug": "acme-global",
    "currency": "USD",
    "timezone": "America/New_York"
  }
  ```
- **Response (`201 Created`):**
  ```json
  {
    "success": true,
    "statusCode": 201,
    "data": {
      "id": "7b2c5d10-...",
      "name": "Acme Global Corp",
      "slug": "acme-global",
      "currency": "USD",
      "timezone": "America/New_York",
      "status": "ACTIVE",
      "createdAt": "2026-08-21T05:00:00.000Z"
    },
    "message": "Organization created successfully"
  }
  ```

### 6.2 `GET /api/v1/organizations`
Returns only organizations where the authenticated user is an active member. Never returns all organizations.

- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "data": [
      {
        "id": "7b2c5d10-...",
        "name": "Acme Global Corp",
        "slug": "acme-global",
        "currency": "USD",
        "timezone": "America/New_York",
        "status": "ACTIVE",
        "membershipStatus": "ACTIVE",
        "joinedAt": "2026-08-21T05:00:00.000Z"
      }
    ],
    "message": "Organizations retrieved successfully"
  }
  ```

### 6.3 `GET /api/v1/organizations/current`
Requires `requireAuth` + `requireOrganization` (`X-Organization-ID` header). Returns the current tenant context and organization details.
