# Platform Developer Guide

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Target:** Business Module Developers (CRM, Sales, Purchase, Inventory, Accounting, HR, etc.)

---

## Welcome to TarunaERP Platform

This guide is the authoritative reference for engineers developing business modules on TarunaERP. It answers the 14 key questions on how to build, integrate, and scale modules within the platform.

---

## 1. How does a developer create a module?

1. Create a directory under `server/src/modules/<module-name>/`.
2. Follow the standard folder layout:
   ```
   server/src/modules/sales/
   ├── manifest.json
   ├── domain/
   ├── application/
   ├── infrastructure/
   ├── presentation/
   ├── permissions/
   ├── events/
   └── index.ts
   ```
3. Create `manifest.json` with module metadata (name, version, dependencies, permissions, navigation).
4. Create the corresponding frontend slice in `client/src/features/<module-name>/`.

---

## 2. How does a module authenticate?

Modules do NOT implement login, token issuance, or JWT verification. Simply attach the Platform's `requireAuth` middleware to your router:

```typescript
import { Router } from 'express';
import { requireAuth } from '@/common/middleware/auth.middleware';

const router = Router();
router.use(requireAuth); // All routes below establish authenticated user (req.auth)
```

---

## 3. How does a module get organization context?

To enforce tenant isolation, attach `requireOrganization` middleware after `requireAuth`. The middleware verifies the user's active membership in the requested organization (passed via `X-Organization-ID` header) and attaches `req.context`:

```typescript
import { Router } from 'express';
import { requireAuth } from '@/common/middleware/auth.middleware';
import { requireOrganization } from '@/common/middleware/organizationContext.middleware';

const router = Router();
router.use(requireAuth);
router.use(requireOrganization); // Verifies membership and sets req.context

// Inside a Controller
export class SalesOrderController {
  async create(req: Request, res: Response) {
    const { organizationId, userId } = req.context;

    const order = await this.service.createOrder(req.body, organizationId, userId);
    return ApiResponse.created(res, order);
  }
}
```
**Critical Tenant Isolation Rule:** Always bind `organizationId` (`req.context.organizationId`) in all repository database queries:
```typescript
db.select().from(salesOrders).where(eq(salesOrders.organizationId, req.context.organizationId))
```

---

## 4. How does a module check permissions?

### At Route Level (`requirePermission`):
```typescript
import { Router } from 'express';
import { requireAuth } from '@/common/middleware/auth.middleware';
import { requireOrganization } from '@/common/middleware/organizationContext.middleware';
import { requirePermission } from '@/common/middleware/rbac.middleware';

const router = Router();
router.use(requireAuth);
router.use(requireOrganization);

// Protecting specific actions
router.get('/orders', requirePermission('sales.order.view'), controller.list);
router.post('/orders', requirePermission('sales.order.create'), controller.create);
router.post('/orders/:id/approve', requirePermission('sales.order.approve'), controller.approve);
```

### In Application Logic:
```typescript
if (!context.permissions.includes('sales.order.approve') && context.roleName !== 'Owner') {
  throw new ForbiddenError('You do not have permission to approve sales orders');
}
```

### On the Frontend (React UX Gating):
```tsx
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { RequirePermission } from '@/components/common/RequirePermission';

export const SalesOrderList = () => {
  const { hasPermission } = usePermissions();

  return (
    <div>
      <RequirePermission permission="sales.order.create">
        <button onClick={openCreateModal}>New Order</button>
      </RequirePermission>
    </div>
  );
};
```

---

## 5. How does a module register permissions?

Modules declare their permissions via the `PermissionRegistry` in their startup bootstrap:

```typescript
import { PermissionRegistry } from '@/platform/rbac/permissionRegistry';

// In server/src/modules/sales/permissions/sales.permissions.ts
export const registerSalesPermissions = () => {
  PermissionRegistry.register([
    {
      key: 'sales.order.view',
      name: 'View Sales Orders',
      description: 'Allows viewing sales orders and quotations',
      group: 'Sales Orders',
      module: 'sales',
    },
    {
      key: 'sales.order.create',
      name: 'Create Sales Order',
      description: 'Allows drafting new sales orders',
      group: 'Sales Orders',
      module: 'sales',
    },
    {
      key: 'sales.order.approve',
      name: 'Approve Sales Order',
      description: 'Allows authorizing high-value sales orders',
      group: 'Sales Orders',
      module: 'sales',
    },
  ]);
};
```
Permissions follow standard lowercase dot notation: `<module>.<resource>.<action>`.


---

## 6. How does a module register menus?

Declare navigation links in `manifest.json`. The Platform Shell automatically renders them in the sidebar for users with the required permission:

```json
{
  "navigation": [
    {
      "id": "sales-root",
      "label": "Sales",
      "path": "/sales",
      "icon": "shopping-cart",
      "permission": "sales.order.view",
      "order": 20
    }
  ]
}
```

---

## 7. How does a module publish events?

Inject `EventBus` into your service and publish typed events:

```typescript
await this.eventBus.publish({
  event: 'sales.order.created',
  version: 1,
  organizationId: context.organizationId,
  actorId: context.userId,
  idempotencyKey: `sales_order_${order.id}`,
  data: {
    orderId: order.id,
    orderNumber: order.orderNumber,
    totalAmount: order.totalAmount,
  },
});
```

---

## 8. How does a module subscribe to events?

Register subscribers in your module's `events/subscribers/` directory:

```typescript
export const registerSalesSubscribers = (eventBus: EventBus) => {
  eventBus.subscribe('crm.lead.converted', async (envelope) => {
    const { organizationId, data } = envelope;
    // Handle auto-creating draft quotation for converted lead
  });
};
```

---

## 9. How does a module upload files?

Use the Platform `FileService` contract. Do not install AWS S3 SDK or use `fs` directly:

```typescript
const uploaded = await this.fileService.upload({
  organizationId: context.organizationId,
  userId: context.userId,
  module: 'sales',
  entityType: 'quotation_pdf',
  entityId: quote.id,
  filename: `${quote.number}.pdf`,
  mimeType: 'application/pdf',
  buffer: pdfBuffer,
  sizeBytes: pdfBuffer.length,
});
```

---

## 10. How does a module send notifications?

Use the Platform `NotificationService` contract:

```typescript
await this.notificationService.send({
  organizationId: context.organizationId,
  recipientId: order.customerId,
  channel: 'email',
  template: 'sales.order.confirmation',
  data: {
    orderNumber: order.orderNumber,
    totalAmount: order.totalAmount,
  },
});
```

---

## 11. How does a module create migrations?

1. Define tables in `infrastructure/database/schema.ts` using Drizzle ORM:
   ```typescript
   export const salesOrders = pgTable('sales_orders', {
     id: uuid('id').defaultRandom().primaryKey(),
     organizationId: uuid('organization_id').notNull(),
     orderNumber: text('order_number').notNull(),
     createdAt: timestamp('created_at').defaultNow().notNull(),
   });
   ```
2. Export table in your schema index.
3. Run `npm --prefix server run db:generate`.

---

## 12. How does a module expose APIs?

1. Mount routes under an Express router in `presentation/routes/`.
2. Follow standard REST conventions:
   - `GET /api/v1/:module/:resource`
   - `POST /api/v1/:module/:resource`
   - `GET /api/v1/:module/:resource/:id`
   - `PATCH /api/v1/:module/:resource/:id`
3. Always validate requests with Zod schemas using `validateRequest`.
4. Wrap async controller methods with `asyncHandler`.
5. Return standard JSON responses using `ApiResponse.success()`, `ApiResponse.created()`, `ApiResponse.list()`, or throw `AppError` subclasses (`NotFoundError`, `BadRequestError`, `ConflictError`).

### Concrete Example: Creating a New API Endpoint

```typescript
// 1. Define Request Validation Schema (presentation/validators/item.validator.ts)
import { z } from 'zod';

export const createItemSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  sku: z.string().min(3, 'SKU must be at least 3 characters'),
  unitPrice: z.number().positive('Unit price must be positive'),
});

export const itemIdParamSchema = z.object({
  id: z.string().uuid('Invalid item UUID'),
});

// 2. Implement Controller (presentation/controllers/item.controller.ts)
import { Request, Response } from 'express';
import { ApiResponse } from '@/common/responses/apiResponse';
import { NotFoundError } from '@/common/errors/HttpErrors';
import { asyncHandler } from '@/common/utils/asyncHandler';

export class ItemController {
  // GET /api/v1/sample-items/:id
  getItem = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const item = await itemService.findById(id);
    if (!item) {
      throw new NotFoundError(`Item with ID '${id}' was not found`);
    }
    return ApiResponse.success(res, item, 'Item retrieved successfully');
  });

  // POST /api/v1/sample-items
  createItem = asyncHandler(async (req: Request, res: Response) => {
    const newItem = await itemService.create(req.body);
    return ApiResponse.created(res, newItem, 'Item created successfully');
  });
}

// 3. Declare Express Route (presentation/routes/item.routes.ts)
import { Router } from 'express';
import { ItemController } from '../controllers/item.controller';
import { validateRequest } from '@/common/middleware/validation.middleware';
import { createItemSchema, itemIdParamSchema } from '../validators/item.validator';

const router = Router();
const controller = new ItemController();

router.get('/:id', validateRequest({ params: itemIdParamSchema }), controller.getItem);
router.post('/', validateRequest({ body: createItemSchema }), controller.createItem);

export { router as itemRoutes };
```

---

## 13. How should modules communicate?

- **Asynchronous Workflows (Preferred):** Emit and listen to **Domain Events** via the Platform Event Bus.
- **Synchronous Queries:** If Module A needs data from Module B, Module B must expose an explicit, versioned internal service contract or API.
- **Never Direct SQL:** Never join or query another module's database tables directly.

---

## 14. What must modules NEVER do?

```
+-------------------------------------------------------------------------------+
|                             PROHIBITED PRACTICES                              |
+-------------------------------------------------------------------------------+
| 1. NEVER query the database without filtering by organization_id.            |
| 2. NEVER trust organization_id supplied in frontend request bodies.           |
| 3. NEVER import Drizzle tables from another business module.                  |
| 4. NEVER install AWS S3 / Cloudinary SDKs directly (use Platform FileService).|
| 5. NEVER hardcode links into client/src/components/layout/Sidebar.tsx.        |
| 6. NEVER create custom role strings outside the RBAC permission standard.     |
| 7. NEVER catch errors and return raw 500 JSON without using ApiResponse.     |
| 8. NEVER modify Platform core files to implement a domain-specific feature.   |
+-------------------------------------------------------------------------------+
```
