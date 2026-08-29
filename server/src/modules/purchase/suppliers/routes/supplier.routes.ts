import { Router } from 'express';
import { SupplierController } from '../controllers/supplier.controller';
import {
  createSupplierSchema,
  updateSupplierSchema,
  supplierQuerySchema,
  supplierIdParamSchema,
} from '../validators/supplier.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new SupplierController();

// Tenant & Authentication Middleware Pipeline
router.use(requireAuth);
router.use(requireOrganization);

// List Suppliers
router.get(
  '/',
  requirePermission('purchase.supplier.view'),
  validateRequest({ query: supplierQuerySchema }),
  controller.getAll
);

// Get Supplier by ID
router.get(
  '/:id',
  requirePermission('purchase.supplier.view'),
  validateRequest({ params: supplierIdParamSchema }),
  controller.getById
);

// Create Supplier
router.post(
  '/',
  requirePermission('purchase.supplier.create'),
  validateRequest({ body: createSupplierSchema }),
  controller.create
);

// Update Supplier
router.put(
  '/:id',
  requirePermission('purchase.supplier.edit'),
  validateRequest({ params: supplierIdParamSchema, body: updateSupplierSchema }),
  controller.update
);

// Delete Supplier
router.delete(
  '/:id',
  requirePermission('purchase.supplier.delete'),
  validateRequest({ params: supplierIdParamSchema }),
  controller.delete
);

export { router as supplierRoutes };
