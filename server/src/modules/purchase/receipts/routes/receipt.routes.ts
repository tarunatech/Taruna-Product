import { Router } from 'express';
import { ReceiptController } from '../controllers/receipt.controller';
import {
  createReceiptSchema,
  updateReceiptSchema,
  updateReceiptStatusSchema,
  receiptQuerySchema,
  receiptIdParamSchema,
} from '../validators/receipt.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new ReceiptController();

// Tenant & Authentication Middleware Pipeline
router.use(requireAuth);
router.use(requireOrganization);

// List Receipts
router.get(
  '/',
  requirePermission('purchase.receipt.view'),
  validateRequest({ query: receiptQuerySchema }),
  controller.getAll
);

// Get Receipt by ID (with Supplier, linked PO, and Line Items)
router.get(
  '/:id',
  requirePermission('purchase.receipt.view'),
  validateRequest({ params: receiptIdParamSchema }),
  controller.getById
);

// Create Receipt (GRN)
router.post(
  '/',
  requirePermission('purchase.receipt.create'),
  validateRequest({ body: createReceiptSchema }),
  controller.create
);

// Update Receipt (Header & Line Items)
router.put(
  '/:id',
  requirePermission('purchase.receipt.update'),
  validateRequest({ params: receiptIdParamSchema, body: updateReceiptSchema }),
  controller.update
);

// Update Receipt Status
router.patch(
  '/:id/status',
  requirePermission('purchase.receipt.update'),
  validateRequest({ params: receiptIdParamSchema, body: updateReceiptStatusSchema }),
  controller.updateStatus
);

// Delete Receipt
router.delete(
  '/:id',
  requirePermission('purchase.receipt.delete'),
  validateRequest({ params: receiptIdParamSchema }),
  controller.delete
);

export { router as receiptRoutes };
