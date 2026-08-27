import { Router } from 'express';
import { StockController } from '../controllers/stock.controller';
import {
  stockQuerySchema,
  productIdParamSchema,
  warehouseIdParamSchema,
} from '../validators/stock.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new StockController();

router.use(requireAuth);
router.use(requireOrganization);

// Low stock alerts
router.get(
  '/low-stock',
  requirePermission('inventory.stock.view'),
  controller.getLowStock
);

// Stock by product
router.get(
  '/product/:productId',
  requirePermission('inventory.stock.view'),
  validateRequest({ params: productIdParamSchema }),
  controller.getByProductId
);

// Stock by warehouse
router.get(
  '/warehouse/:warehouseId',
  requirePermission('inventory.stock.view'),
  validateRequest({ params: warehouseIdParamSchema }),
  controller.getByWarehouseId
);

// General paginated stock ledger
router.get(
  '/',
  requirePermission('inventory.stock.view'),
  validateRequest({ query: stockQuerySchema }),
  controller.getAll
);

export { router as stockRoutes };
