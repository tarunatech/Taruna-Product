import { Router } from 'express';
import { InvoiceController } from '../controllers/invoice.controller';
import {
  createInvoiceSchema,
  createFromSalesOrderSchema,
  updateInvoiceSchema,
  updateInvoiceStatusSchema,
  recordPaymentSchema,
  invoiceQuerySchema,
  invoiceIdParamSchema,
} from '../validators/invoice.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new InvoiceController();

// Tenant & Authentication Middleware Pipeline
router.use(requireAuth);
router.use(requireOrganization);

// List Invoices
router.get(
  '/',
  requirePermission('sales.invoice.view'),
  validateRequest({ query: invoiceQuerySchema }),
  controller.getAll
);

// Get Invoice by ID (with Customer, linked Sales Order, and Line Items)
router.get(
  '/:id',
  requirePermission('sales.invoice.view'),
  validateRequest({ params: invoiceIdParamSchema }),
  controller.getById
);

// Convert a Sales Order directly into an Invoice (1-Click Conversion)
// NOTE: Static route registered BEFORE /:id to prevent Express from
//       treating "from-sales-order" as an id parameter
router.post(
  '/from-sales-order',
  requirePermission('sales.invoice.create'),
  validateRequest({ body: createFromSalesOrderSchema }),
  controller.createFromSalesOrder
);

// Create Invoice (Direct Creation)
router.post(
  '/',
  requirePermission('sales.invoice.create'),
  validateRequest({ body: createInvoiceSchema }),
  controller.create
);

// Update Invoice (Header & Line Items — DRAFT only)
router.put(
  '/:id',
  requirePermission('sales.invoice.update'),
  validateRequest({
    params: invoiceIdParamSchema,
    body: updateInvoiceSchema,
  }),
  controller.update
);

// Update Invoice Status (DRAFT → SENT → PAID | OVERDUE → CANCELLED)
router.patch(
  '/:id/status',
  requirePermission('sales.invoice.update'),
  validateRequest({
    params: invoiceIdParamSchema,
    body: updateInvoiceStatusSchema,
  }),
  controller.updateStatus
);

// Record a Payment against an Invoice (partial or full)
router.patch(
  '/:id/payment',
  requirePermission('sales.invoice.payment'),
  validateRequest({
    params: invoiceIdParamSchema,
    body: recordPaymentSchema,
  }),
  controller.recordPayment
);

// Delete Invoice (DRAFT or CANCELLED only)
router.delete(
  '/:id',
  requirePermission('sales.invoice.delete'),
  validateRequest({ params: invoiceIdParamSchema }),
  controller.delete
);

export { router as invoiceRoutes };
