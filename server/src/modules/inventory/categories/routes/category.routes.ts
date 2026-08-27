import { Router } from 'express';
import { CategoryController } from '../controllers/category.controller';
import {
  createCategorySchema,
  updateCategorySchema,
  categoryQuerySchema,
  categoryIdParamSchema,
} from '../validators/category.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new CategoryController();

router.use(requireAuth);
router.use(requireOrganization);

// Get hierarchy tree
router.get(
  '/tree',
  requirePermission('inventory.category.view'),
  controller.getTree
);

// List categories
router.get(
  '/',
  requirePermission('inventory.category.view'),
  validateRequest({ query: categoryQuerySchema }),
  controller.getAll
);

// Get category by ID
router.get(
  '/:id',
  requirePermission('inventory.category.view'),
  validateRequest({ params: categoryIdParamSchema }),
  controller.getById
);

// Create category
router.post(
  '/',
  requirePermission('inventory.category.create'),
  validateRequest({ body: createCategorySchema }),
  controller.create
);

// Update category
router.put(
  '/:id',
  requirePermission('inventory.category.edit'),
  validateRequest({ params: categoryIdParamSchema, body: updateCategorySchema }),
  controller.update
);

// Delete category
router.delete(
  '/:id',
  requirePermission('inventory.category.delete'),
  validateRequest({ params: categoryIdParamSchema }),
  controller.delete
);

export { router as categoryRoutes };
