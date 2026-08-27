import { Router } from 'express';
import { AdjustmentController } from '../controllers/adjustment.controller';
import {
  createAdjustmentSchema,
  adjustmentQuerySchema,
  adjustmentIdParamSchema,
} from '../validators/adjustment.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new AdjustmentController();

router.use(requireAuth);
router.use(requireOrganization);

// List adjustments
router.get(
  '/',
  requirePermission('inventory.adjustment.view'),
  validateRequest({ query: adjustmentQuerySchema }),
  controller.getAll
);

// Get adjustment by ID
router.get(
  '/:id',
  requirePermission('inventory.adjustment.view'),
  validateRequest({ params: adjustmentIdParamSchema }),
  controller.getById
);

// Create draft adjustment
router.post(
  '/',
  requirePermission('inventory.adjustment.create'),
  validateRequest({ body: createAdjustmentSchema }),
  controller.create
);

// Apply adjustment
router.patch(
  '/:id/apply',
  requirePermission('inventory.adjustment.apply'),
  validateRequest({ params: adjustmentIdParamSchema }),
  controller.apply
);

// Cancel adjustment
router.patch(
  '/:id/cancel',
  requirePermission('inventory.adjustment.cancel'),
  validateRequest({ params: adjustmentIdParamSchema }),
  controller.cancel
);

export { router as adjustmentRoutes };
