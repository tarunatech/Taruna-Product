import { Router } from 'express';
import { SupplierBillController } from '../controllers/supplierBill.controller';
import {
  createSupplierBillSchema,
  updateSupplierBillSchema,
  updateSupplierBillStatusSchema,
  recordBillPaymentSchema,
  supplierBillQuerySchema,
  supplierBillIdParamSchema,
} from '../validators/supplierBill.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new SupplierBillController();

// Tenant & Authentication Middleware Pipeline
router.use(requireAuth);
router.use(requireOrganization);

// List Supplier Bills
router.get(
  '/',
  requirePermission('purchase.bill.view'),
  validateRequest({ query: supplierBillQuerySchema }),
  controller.getAll
);

// Get Supplier Bill by ID (with Supplier, linked PO, and Line Items)
router.get(
  '/:id',
  requirePermission('purchase.bill.view'),
  validateRequest({ params: supplierBillIdParamSchema }),
  controller.getById
);

// Create Supplier Bill
router.post(
  '/',
  requirePermission('purchase.bill.create'),
  validateRequest({ body: createSupplierBillSchema }),
  controller.create
);

// Update Supplier Bill (Header & Line Items)
router.put(
  '/:id',
  requirePermission('purchase.bill.update'),
  validateRequest({ params: supplierBillIdParamSchema, body: updateSupplierBillSchema }),
  controller.update
);

// Update Supplier Bill Status
router.patch(
  '/:id/status',
  requirePermission('purchase.bill.update'),
  validateRequest({ params: supplierBillIdParamSchema, body: updateSupplierBillStatusSchema }),
  controller.updateStatus
);

// Record Payment Against Supplier Bill
router.post(
  '/:id/payment',
  requirePermission('purchase.bill.payment'),
  validateRequest({ params: supplierBillIdParamSchema, body: recordBillPaymentSchema }),
  controller.recordPayment
);

// Delete Supplier Bill
router.delete(
  '/:id',
  requirePermission('purchase.bill.delete'),
  validateRequest({ params: supplierBillIdParamSchema }),
  controller.delete
);

export { router as supplierBillRoutes };
