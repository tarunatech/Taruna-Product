import { Router } from 'express';
import { PurchaseRequestController } from '../controllers/purchaseRequest.controller';
import {
  createPurchaseRequestSchema,
  updatePurchaseRequestSchema,
  updatePurchaseRequestStatusSchema,
  purchaseRequestQuerySchema,
  purchaseRequestIdParamSchema,
} from '../validators/purchaseRequest.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new PurchaseRequestController();

// Tenant & Authentication Middleware Pipeline
router.use(requireAuth);
router.use(requireOrganization);

// List Purchase Requests
router.get(
  '/',
  requirePermission('purchase.request.view'),
  validateRequest({ query: purchaseRequestQuerySchema }),
  controller.getAll
);

// Get Purchase Request by ID (with Supplier & Line Items)
router.get(
  '/:id',
  requirePermission('purchase.request.view'),
  validateRequest({ params: purchaseRequestIdParamSchema }),
  controller.getById
);

// Create Purchase Request
router.post(
  '/',
  requirePermission('purchase.request.create'),
  validateRequest({ body: createPurchaseRequestSchema }),
  controller.create
);

// Update Purchase Request (Header & Line Items)
router.put(
  '/:id',
  requirePermission('purchase.request.update'),
  validateRequest({ params: purchaseRequestIdParamSchema, body: updatePurchaseRequestSchema }),
  controller.update
);

// Update Purchase Request Status
router.patch(
  '/:id/status',
  requirePermission('purchase.request.approve'),
  validateRequest({ params: purchaseRequestIdParamSchema, body: updatePurchaseRequestStatusSchema }),
  controller.updateStatus
);

// Delete Purchase Request
router.delete(
  '/:id',
  requirePermission('purchase.request.delete'),
  validateRequest({ params: purchaseRequestIdParamSchema }),
  controller.delete
);

export { router as purchaseRequestRoutes };
