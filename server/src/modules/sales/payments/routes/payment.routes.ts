import { Router } from 'express';
import { PaymentController } from '../controllers/payment.controller';
import {
  createPaymentSchema,
  updatePaymentStatusSchema,
  paymentQuerySchema,
  paymentIdParamSchema,
  invoiceIdParamSchema,
} from '../validators/payment.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new PaymentController();

// Tenant & Authentication Middleware Pipeline
router.use(requireAuth);
router.use(requireOrganization);

// List Payments (with filters for invoice, customer, status, paymentMethod, date)
router.get(
  '/',
  requirePermission('sales.payment.view'),
  validateRequest({ query: paymentQuerySchema }),
  controller.getAll
);

// Get All Payments for a specific invoice
// (placed before /:id to avoid collision)
router.get(
  '/invoice/:invoiceId',
  requirePermission('sales.payment.view'),
  validateRequest({ params: invoiceIdParamSchema }),
  controller.getByInvoice
);

// Get Single Payment by ID
router.get(
  '/:id',
  requirePermission('sales.payment.view'),
  validateRequest({ params: paymentIdParamSchema }),
  controller.getById
);

// Record New Payment
router.post(
  '/',
  requirePermission('sales.payment.create'),
  validateRequest({ body: createPaymentSchema }),
  controller.create
);

// Void or Refund Payment (reverses invoice balance)
router.patch(
  '/:id/status',
  requirePermission('sales.payment.refund'),
  validateRequest({
    params: paymentIdParamSchema,
    body: updatePaymentStatusSchema,
  }),
  controller.voidOrRefund
);

// Delete Payment record (FAILED or VOIDED only)
router.delete(
  '/:id',
  requirePermission('sales.payment.delete'),
  validateRequest({ params: paymentIdParamSchema }),
  controller.delete
);

export { router as paymentRoutes };
