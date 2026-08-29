import { Router } from 'express';
import { SalesOrderController } from '../controllers/salesOrder.controller';
import {
  createSalesOrderSchema,
  createFromQuotationSchema,
  updateSalesOrderSchema,
  updateSalesOrderStatusSchema,
  salesOrderQuerySchema,
  salesOrderIdParamSchema,
} from '../validators/salesOrder.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new SalesOrderController();

// Tenant & Authentication Middleware Pipeline
router.use(requireAuth);
router.use(requireOrganization);

// List Sales Orders
router.get(
  '/',
  requirePermission('sales.order.view'),
  validateRequest({ query: salesOrderQuerySchema }),
  controller.getAll
);

// Get Sales Order by ID (with Customer details, linked Quotation, and Line items)
router.get(
  '/:id',
  requirePermission('sales.order.view'),
  validateRequest({ params: salesOrderIdParamSchema }),
  controller.getById
);

// Convert Accepted Quotation directly into Sales Order (1-Click Conversion)
router.post(
  '/from-quotation',
  requirePermission('sales.order.create'),
  validateRequest({ body: createFromQuotationSchema }),
  controller.createFromQuotation
);

// Create Sales Order (Direct Creation)
router.post(
  '/',
  requirePermission('sales.order.create'),
  validateRequest({ body: createSalesOrderSchema }),
  controller.create
);

// Update Sales Order (Header & Line Items)
router.put(
  '/:id',
  requirePermission('sales.order.update'),
  validateRequest({
    params: salesOrderIdParamSchema,
    body: updateSalesOrderSchema,
  }),
  controller.update
);

// Update Sales Order Status (DRAFT, CONFIRMED, PROCESSING, SHIPPED, DELIVERED, CANCELLED)
router.patch(
  '/:id/status',
  requirePermission('sales.order.update'),
  validateRequest({
    params: salesOrderIdParamSchema,
    body: updateSalesOrderStatusSchema,
  }),
  controller.updateStatus
);

// Delete Sales Order
router.delete(
  '/:id',
  requirePermission('sales.order.delete'),
  validateRequest({ params: salesOrderIdParamSchema }),
  controller.delete
);

export { router as salesOrderRoutes };
