# Backend Foundation Architecture & Developer Reference

**Date:** 2026-08-20  
**Status:** Implemented & Verified (Phase 1)  
**Layer:** Platform Backend Infrastructure (`server/`)

---

## 1. Overview

The Backend Foundation provides the core infrastructure that powers the TarunaERP modular monolith. All future platform services and domain business modules (CRM, Sales, Inventory, Purchase, Accounting, HR, etc.) build upon this foundation without re-implementing configuration, database pooling, error handling, validation, logging, or response formatting.

---

## 2. Application Architecture & Startup

### 2.1. Separation of App Factory and HTTP Startup
The backend cleanly separates Express application creation from process port binding:

- **`createApp()` ([`server/src/app.ts`](file:///e:/Codes/TarunaERP/server/src/app.ts)):** Pure factory function that constructs and configures the Express application pipeline without opening network sockets. Used directly in integration tests.
- **`startServer()` ([`server/src/server.ts`](file:///e:/Codes/TarunaERP/server/src/server.ts)):** Manages process lifecycle, startup database pings, port binding, and `SIGTERM`/`SIGINT` graceful shutdown traps.

### 2.2. Standard Middleware Pipeline Order
Every incoming request flows through this deterministic sequence:

```
[1] Request ID Middleware (`requestIdMiddleware`)
      └── Injects / preserves `X-Request-ID` and sets `req.id`
[2] Security Middleware (`securityMiddleware`)
      └── Hardens headers (X-Content-Type-Options, X-Frame-Options, HSTS)
[3] CORS Middleware (`cors(corsOptions)`)
      └── Validates origins against `config.cors`
[4] Body Parsers (`express.json`, `express.urlencoded`)
      └── Enforces limits from `config.security.bodyLimit`
[5] Structured Request Logger (`requestLogger`)
      └── Times request and outputs structured metadata on completion
[6] Health Endpoints (`/health`, `/health/live`, `/health/ready`)
[7] API Versioned Routes (`/api/v1`)
[8] 404 Route Handler (`RESOURCE_NOT_FOUND` envelope)
[9] Centralized Error Handler (`errorHandler`)
```

---

## 3. Configuration & Environment Validation

All configuration is centralized in [`server/src/config/index.ts`](file:///e:/Codes/TarunaERP/server/src/config/index.ts) with strict Zod validation on startup:

```typescript
import { config } from '@/config';

// Available categories:
config.app.port;             // number (e.g. 5000)
config.app.env;              // 'development' | 'production' | 'test'
config.app.apiPrefix;        // '/api/v1'
config.database.url;         // PostgreSQL connection string
config.database.maxConnections; // Connection pool limit
config.cors.origin;          // Allowed CORS origins
config.logging.level;        // 'debug' | 'info' | 'warn' | 'error'
config.security.bodyLimit;   // '10mb'
```

---

## 4. PostgreSQL & Database Infrastructure

- **Connection Pool:** Managed centrally in [`server/src/database/db.ts`](file:///e:/Codes/TarunaERP/server/src/database/db.ts) using `pg.Pool` and Drizzle ORM.
- **Connectivity Verification:** `checkDatabaseConnection()` executes `SELECT 1` and returns latency measurements.
- **Graceful Teardown:** `closeDatabasePool()` cleanly terminates active clients on shutdown.

---

## 5. Standard API Response & Error Handling

### 5.1. Response Formatters
All endpoints use [`ApiResponse`](file:///e:/Codes/TarunaERP/server/src/common/responses/apiResponse.ts) to guarantee consistent JSON payloads:

```typescript
import { ApiResponse } from '@/common/responses/apiResponse';

// Single Resource (200 OK)
ApiResponse.success(res, customer, 'Customer retrieved');

// Created Resource (201 Created)
ApiResponse.created(res, order, 'Order created successfully');

// Paginated List
ApiResponse.list(res, items, { page: 1, limit: 20, total: 100, totalPages: 5 });

// 204 No Content
ApiResponse.noContent(res);
```

### 5.2. Error Hierarchy & Async Handling
Throw typed `AppError` subclasses from services or controllers; the global error handler catches and formats them automatically:

```typescript
import { NotFoundError, BadRequestError, ConflictError } from '@/common/errors/HttpErrors';
import { asyncHandler } from '@/common/utils/asyncHandler';

export const getOrderById = asyncHandler(async (req: Request, res: Response) => {
  const order = await orderService.findById(req.params.id);
  if (!order) {
    throw new NotFoundError('Sales order not found');
  }
  return ApiResponse.success(res, order);
});
```

### 5.3. PostgreSQL Error Mapping
The error middleware automatically maps PostgreSQL driver errors:
- Code `23505` (Unique violation) -> `409 ConflictError`
- Code `23503` (Foreign key violation) -> `400 BadRequestError`
- Code `22P02` (Invalid UUID) -> `400 BadRequestError`

---

## 6. Request Validation (Zod)

Attach validation schemas to routes using `validateRequest`:

```typescript
import { validateRequest } from '@/common/middleware/validation.middleware';
import { z } from 'zod';

const createOrderSchema = z.object({
  customerId: z.string().uuid(),
  totalAmount: z.number().positive(),
});

router.post('/orders', validateRequest({ body: createOrderSchema }), controller.create);
```

---

## 7. Health Checks & Probes

| Endpoint | Method | Purpose | Response Code |
| :--- | :--- | :--- | :--- |
| `/health` | GET | General system status and uptime | 200 OK |
| `/health/live` | GET | Kubernetes liveness probe (process is running) | 200 OK |
| `/health/ready` | GET | Readiness probe (tests PostgreSQL connectivity) | 200 OK / 503 Service Unavailable |
