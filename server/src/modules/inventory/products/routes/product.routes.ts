import { Router } from 'express';
import { ProductController } from '../controllers/product.controller';
import {
  createProductSchema,
  updateProductSchema,
  productQuerySchema,
  productIdParamSchema,
} from '../validators/product.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new ProductController();

router.use(requireAuth);
router.use(requireOrganization);

// List products
router.get(
  '/',
  requirePermission('inventory.product.view'),
  validateRequest({ query: productQuerySchema }),
  controller.getAll
);

// Get product by ID
router.get(
  '/:id',
  requirePermission('inventory.product.view'),
  validateRequest({ params: productIdParamSchema }),
  controller.getById
);

// Create product
router.post(
  '/',
  requirePermission('inventory.product.create'),
  validateRequest({ body: createProductSchema }),
  controller.create
);

// Update product
router.put(
  '/:id',
  requirePermission('inventory.product.edit'),
  validateRequest({ params: productIdParamSchema, body: updateProductSchema }),
  controller.update
);

// Delete product
router.delete(
  '/:id',
  requirePermission('inventory.product.delete'),
  validateRequest({ params: productIdParamSchema }),
  controller.delete
);

export { router as productRoutes };
