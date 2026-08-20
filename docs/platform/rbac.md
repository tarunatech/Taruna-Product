# Authorization & RBAC Contract

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Layer:** Platform Security & Authorization Engine

---

## 1. Role-Based Access Control (RBAC) Hierarchy

TarunaERP implements a fine-grained, organization-scoped Role-Based Access Control model.

```
+------------------+
|      USER        |
+------------------+
         |
         | 1:N Memberships
         v
+-----------------------------+
|   ORGANIZATION MEMBERSHIP   | (Specific to Tenant 'org_123')
+-----------------------------+
         |
         | Assigned Role
         v
+------------------+
|      ROLE        | (e.g. 'Sales Manager', 'Inventory Clerk', 'Accountant')
+------------------+
         |
         | Aggregates 1:N
         v
+------------------+
|   PERMISSIONS    | (e.g. 'sales.order.approve', 'inventory.stock.transfer')
+------------------+
```

---

## 2. Permission Naming Convention

All permissions in TarunaERP must follow the dot-notation standard:

```
<module>.<entity_or_resource>.<action>
```

### Standard Action Verbs:
- `view`: Read-only access to lists and details.
- `create`: Ability to create new records.
- `update`: Ability to edit existing records.
- `delete`: Ability to archive or delete records.
- `approve`: Workflow approval authority (e.g. approving orders over limits, expense claims).
- `export`: Permission to export data to CSV/Excel/PDF.
- `manage`: Super-admin permission encompassing all operations for that entity.

### Examples by Module:

| Module | Permission Key | Human Description |
| :--- | :--- | :--- |
| **Sales** | `sales.order.view` | View quotations and sales orders |
| | `sales.order.create` | Draft new quotations and sales orders |
| | `sales.order.update` | Edit existing quotations and sales orders |
| | `sales.order.delete` | Delete or void sales orders |
| | `sales.order.approve` | Authorize and approve high-value orders |
| **Inventory** | `inventory.stock.view` | View warehouse stock counts |
| | `inventory.stock.adjust` | Perform manual stock count adjustments |
| | `inventory.stock.transfer` | Authorize stock transfers between warehouses |
| **CRM** | `crm.lead.view` | View leads in CRM pipeline |
| | `crm.lead.create` | Create new incoming leads |
| | `crm.lead.convert` | Convert lead to customer/deal |
| **Accounting** | `accounting.journal.view` | View General Ledger journals |
| | `accounting.journal.post` | Post finalized journal entries |

---

## 3. Organization-Scoped Roles vs System Roles

1. **System Roles (Global):**
   - `SUPER_ADMIN`: Platform operators managing tenants and billing.
2. **Organization Roles (Tenant-Scoped):**
   - Created per organization or inherited from organization templates (e.g. `Org Owner`, `Sales Manager`, `Warehouse Operator`, `Staff`).
   - Defined within `roles` and `role_permissions` tables scoped to `organization_id`.
   - Allows different organizations to customize permissions assigned to "Manager" or create bespoke roles without affecting other tenants.

---

## 4. Backend Permission Enforcement Contract

Modules protect routes and service operations using Platform authorization helpers:

### 4.1. Route-Level Middleware (`requirePermission`)

```typescript
import { Router } from 'express';
import { authenticate } from '@/common/middleware/auth.middleware';
import { requirePermission } from '@/common/middleware/rbac.middleware';
import { SalesOrderController } from '../controllers/sales.controller';

const router = Router();
const controller = new SalesOrderController();

// View Orders (requires sales.order.view)
router.get('/', authenticate, requirePermission('sales.order.view'), controller.listOrders);

// Create Order (requires sales.order.create)
router.post('/', authenticate, requirePermission('sales.order.create'), controller.createOrder);

// Approve Order (requires sales.order.approve)
router.post('/:id/approve', authenticate, requirePermission('sales.order.approve'), controller.approveOrder);
```

### 4.2. In-Service Programmatic Permission Check

```typescript
export class SalesOrderService {
  async approveOrder(orderId: string, context: RequestContext) {
    if (!context.hasPermission('sales.order.approve')) {
      throw new ForbiddenError('You do not have permission to approve sales orders');
    }
    // Execute approval logic...
  }
}
```

---

## 5. Frontend Permission Gating Contract

The frontend React shell provides `<PermissionGuard>` and `usePermission()` hooks:

```tsx
import { PermissionGuard, usePermission } from '@/app/providers/PermissionProvider';

export const SalesOrderPage = () => {
  const { hasPermission } = usePermission();

  return (
    <div>
      <h1>Sales Orders</h1>
      
      {/* Conditionally render actions based on permissions */}
      <PermissionGuard permission="sales.order.create">
        <Button onClick={openCreateModal}>New Order</Button>
      </PermissionGuard>

      <PermissionGuard permission="sales.order.approve">
        <Button variant="success">Approve Order</Button>
      </PermissionGuard>
    </div>
  );
};
```

---

## 6. Future Extension: Resource-Level Permissions & ABAC

In later phases, the RBAC model will support Attribute-Based Access Control (ABAC) and record-level scoping:
- **Ownership Scoping:** `sales.order.update[own]` (User can only edit orders they created).
- **Branch Scoping:** `inventory.stock.view[branch]` (User can only view stock in their assigned branch).
- **Financial Limit Scoping:** `sales.order.approve[limit <= 50000]` (Manager can approve orders up to $50,000).
