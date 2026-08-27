import { Router } from 'express';
import { WarehouseController } from '../controllers/warehouse.controller';
import {
  createWarehouseSchema,
  updateWarehouseSchema,
  warehouseQuerySchema,
  warehouseIdParamSchema,
} from '../validators/warehouse.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new WarehouseController();

router.use(requireAuth);
router.use(requireOrganization);

// List warehouses
router.get(
  '/',
  requirePermission('inventory.warehouse.view'),
  validateRequest({ query: warehouseQuerySchema }),
  controller.getAll
);

// Get warehouse by ID
router.get(
  '/:id',
  requirePermission('inventory.warehouse.view'),
  validateRequest({ params: warehouseIdParamSchema }),
  controller.getById
);

// Create warehouse
router.post(
  '/',
  requirePermission('inventory.warehouse.create'),
  validateRequest({ body: createWarehouseSchema }),
  controller.create
);

// Update warehouse
router.put(
  '/:id',
  requirePermission('inventory.warehouse.edit'),
  validateRequest({ params: warehouseIdParamSchema, body: updateWarehouseSchema }),
  controller.update
);

// Set warehouse as default
router.patch(
  '/:id/default',
  requirePermission('inventory.warehouse.edit'),
  validateRequest({ params: warehouseIdParamSchema }),
  controller.setDefault
);

// Delete warehouse
router.delete(
  '/:id',
  requirePermission('inventory.warehouse.delete'),
  validateRequest({ params: warehouseIdParamSchema }),
  controller.delete
);

export { router as warehouseRoutes };
