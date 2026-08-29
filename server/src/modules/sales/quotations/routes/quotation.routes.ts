import { Router } from 'express';
import { QuotationController } from '../controllers/quotation.controller';
import {
  createQuotationSchema,
  updateQuotationSchema,
  updateQuotationStatusSchema,
  quotationQuerySchema,
  quotationIdParamSchema,
} from '../validators/quotation.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new QuotationController();

// Tenant & Authentication Middleware Pipeline
router.use(requireAuth);
router.use(requireOrganization);

// List Quotations
router.get(
  '/',
  requirePermission('sales.order.view'),
  validateRequest({ query: quotationQuerySchema }),
  controller.getAll
);

// Get Quotation by ID (with Customer details and line items)
router.get(
  '/:id',
  requirePermission('sales.order.view'),
  validateRequest({ params: quotationIdParamSchema }),
  controller.getById
);

// Create Quotation
router.post(
  '/',
  requirePermission('sales.order.create'),
  validateRequest({ body: createQuotationSchema }),
  controller.create
);

// Update Quotation (Header & Line Items)
router.put(
  '/:id',
  requirePermission('sales.order.create'),
  validateRequest({
    params: quotationIdParamSchema,
    body: updateQuotationSchema,
  }),
  controller.update
);

// Update Quotation Lifecycle Status (DRAFT, SENT, ACCEPTED, REJECTED, EXPIRED)
router.patch(
  '/:id/status',
  requirePermission('sales.order.create'),
  validateRequest({
    params: quotationIdParamSchema,
    body: updateQuotationStatusSchema,
  }),
  controller.updateStatus
);

// Delete Quotation
router.delete(
  '/:id',
  requirePermission('sales.order.delete'),
  validateRequest({ params: quotationIdParamSchema }),
  controller.delete
);

export { router as quotationRoutes };
