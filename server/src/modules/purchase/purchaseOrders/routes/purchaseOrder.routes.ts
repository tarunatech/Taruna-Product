import { Router } from 'express';
import { PurchaseOrderController } from '../controllers/purchaseOrder.controller';
import {
  createPurchaseOrderSchema,
  updatePurchaseOrderSchema,
  updatePurchaseOrderStatusSchema,
  purchaseOrderQuerySchema,
  purchaseOrderIdParamSchema,
} from '../validators/purchaseOrder.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new PurchaseOrderController();

// Tenant & Authentication Middleware Pipeline
router.use(requireAuth);
router.use(requireOrganization);

// List Purchase Orders
router.get(
  '/',
  requirePermission('purchase.order.view'),
  validateRequest({ query: purchaseOrderQuerySchema }),
  controller.getAll
);

// Get Purchase Order by ID (with Supplier, linked PR, and Line Items)
router.get(
  '/:id',
  requirePermission('purchase.order.view'),
  validateRequest({ params: purchaseOrderIdParamSchema }),
  controller.getById
);

// Create Purchase Order
router.post(
  '/',
  requirePermission('purchase.order.create'),
  validateRequest({ body: createPurchaseOrderSchema }),
  controller.create
);

// Update Purchase Order (Header & Line Items)
router.put(
  '/:id',
  requirePermission('purchase.order.update'),
  validateRequest({ params: purchaseOrderIdParamSchema, body: updatePurchaseOrderSchema }),
  controller.update
);

// Update Purchase Order Status
router.patch(
  '/:id/status',
  requirePermission('purchase.order.update'),
  validateRequest({ params: purchaseOrderIdParamSchema, body: updatePurchaseOrderStatusSchema }),
  controller.updateStatus
);

// Delete Purchase Order
router.delete(
  '/:id',
  requirePermission('purchase.order.delete'),
  validateRequest({ params: purchaseOrderIdParamSchema }),
  controller.delete
);

export { router as purchaseOrderRoutes };
