# Platform REST API Standard & Contract

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Applies to:** All Platform and Business Module Endpoints

---

## 1. URL Structure & Versioning

All endpoints in TarunaERP must follow the standardized URL convention:

```
https://api.tarunaerp.com/api/v1/:moduleName/:resourceName
```

### Examples:
- `GET    /api/v1/users` (List users)
- `POST   /api/v1/users` (Create user)
- `GET    /api/v1/users/:id` (Get user by ID)
- `PATCH  /api/v1/users/:id` (Partially update user)
- `DELETE /api/v1/users/:id` (Delete/Archive user)
- `POST   /api/v1/sales/orders` (Create sales order in Sales module)
- `GET    /api/v1/inventory/items/:id/stock` (Sub-resource query in Inventory module)
- `POST   /api/v1/sales/orders/:id/approve` (State transition action)

### Rules:
1. **Lowercase & Hyphenated:** Resource collections must be plural and in lowercase kebab-case (e.g. `/sales-orders`, `/tax-rates`).
2. **Standard REST Verbs:**
   - `GET`: Read operations (idempotent, safe, no side effects).
   - `POST`: Create new resources or trigger complex actions (e.g. `/orders/:id/cancel`).
   - `PATCH`: Partial updates. (Prefer `PATCH` over `PUT` in business modules).
   - `DELETE`: Remove or soft-delete a resource.
3. **No Trailing Slashes:** Endpoints must not end with a trailing slash (`/api/v1/users` not `/api/v1/users/`).

---

## 2. Standard API Response Formats

Every single API endpoint must return a consistent JSON payload structure.

### 2.1. Single Resource Response (Success)

```json
{
  "success": true,
  "data": {
    "id": "so_94b1a4f0",
    "orderNumber": "SO-2026-001",
    "customerName": "Acme Corp",
    "totalAmount": 1450.00,
    "status": "DRAFT",
    "createdAt": "2026-08-20T10:30:00.000Z",
    "updatedAt": "2026-08-20T10:30:00.000Z"
  },
  "meta": null
}
```

### 2.2. Paginated List Response (Success)

```json
{
  "success": true,
  "data": [
    {
      "id": "so_94b1a4f0",
      "orderNumber": "SO-2026-001",
      "customerName": "Acme Corp",
      "totalAmount": 1450.00,
      "status": "CONFIRMED"
    },
    {
      "id": "so_94b1a4f1",
      "orderNumber": "SO-2026-002",
      "customerName": "Globex Inc",
      "totalAmount": 2890.50,
      "status": "DRAFT"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
  }
}
```

### 2.3. Standard Error Response

```json
{
  "success": false,
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "Sales order with ID 'so_94b1a4f0' does not exist in the active organization",
    "details": null
  }
}
```

### 2.4. Validation Error Response (422 / 400)

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Input validation failed for request payload",
    "details": [
      {
        "field": "customerEmail",
        "message": "Invalid email address format"
      },
      {
        "field": "items[0].quantity",
        "message": "Quantity must be greater than 0"
      }
    ]
  }
}
```

---

## 3. Standard Error Codes & HTTP Status Mapping

| HTTP Status | Error Code (`error.code`) | Description & Use Case |
| :--- | :--- | :--- |
| **400 Bad Request** | `BAD_REQUEST` | Malformed JSON syntax or missing required headers. |
| **401 Unauthorized** | `UNAUTHORIZED` | Missing, expired, or invalid JWT authentication token. |
| **403 Forbidden** | `FORBIDDEN` | Authenticated user lacks required permission (e.g. `sales.order.approve`). |
| **403 Forbidden** | `ORGANIZATION_ACCESS_DENIED` | User is not a member of the requested organization. |
| **404 Not Found** | `RESOURCE_NOT_FOUND` | Requested entity ID does not exist in the tenant database. |
| **409 Conflict** | `CONFLICT` | Unique constraint violation (e.g. duplicate SKU, duplicate order number). |
| **422 Unprocessable** | `VALIDATION_ERROR` | Schema validation failed against Zod schema rules. |
| **429 Too Many Requests** | `RATE_LIMIT_EXCEEDED` | Request threshold exceeded. |
| **500 Internal Error** | `INTERNAL_SERVER_ERROR` | Unhandled runtime exception. |

---

## 4. Query Parameter Conventions (List Endpoints)

Every collection endpoint supporting lists must implement standard query parameter handling:

### 4.1. Pagination
- `page`: 1-based page index (Default: `1`).
- `limit`: Number of items per page (Default: `20`, Max: `100`).
- Offset formula: `offset = (page - 1) * limit`.

### 4.2. Sorting
- Format: `sort=fieldName:asc` or `sort=fieldName:desc`.
- Multi-column sort: `sort=status:asc,createdAt:desc`.

### 4.3. Filtering
- Exact match: `status=ACTIVE`
- Range filter: `createdAt[gte]=2026-01-01&createdAt[lte]=2026-12-31`
- In-set filter: `status[in]=DRAFT,CONFIRMED`

### 4.4. Full-Text Search
- `search=acme`: Matches against primary search fields (name, orderNumber, email) configured on the repository.

---

## 5. Enterprise HTTP Headers

All requests and responses should use the following standard headers:

| Header | Type | Description |
| :--- | :--- | :--- |
| `Authorization` | Request | `Bearer <jwt_token>` required for all protected endpoints. |
| `x-organization-id` | Request | Optional header when user has multiple organizations; defaults to user active org. |
| `x-request-id` | Request/Response | Unique UUID generated per request for distributed tracing in logs. |
| `Idempotency-Key` | Request (Optional) | Client-generated UUID for critical POST operations (payments, order finalization) to prevent duplicate execution. |
| `X-RateLimit-Limit` | Response | Total allowed requests within current time window. |
| `X-RateLimit-Remaining` | Response | Remaining requests available in current time window. |
| `X-RateLimit-Reset` | Response | Unix timestamp when the rate limit quota resets. |

---

## 6. Request Validation Contract (Zod)

Every module route must attach `validateRequest({ body, query, params })` using Zod schemas before hitting the controller:

```typescript
import { z } from 'zod';

export const createSalesOrderSchema = z.object({
  customerId: z.string().uuid(),
  orderDate: z.string().datetime(),
  items: z.array(
    z.object({
      itemId: z.string().uuid(),
      quantity: z.number().positive('Quantity must be greater than 0'),
      unitPrice: z.number().nonnegative(),
      discountPercent: z.number().min(0).max(100).default(0),
    })
  ).min(1, 'Sales order must contain at least one item'),
  notes: z.string().max(500).optional(),
});

export type CreateSalesOrderDto = z.infer<typeof createSalesOrderSchema>;
```
