import { Router } from 'express';
import { TransferController } from '../controllers/transfer.controller';
import {
  createTransferSchema,
  transferQuerySchema,
  transferIdParamSchema,
} from '../validators/transfer.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new TransferController();

router.use(requireAuth);
router.use(requireOrganization);

// List transfers
router.get(
  '/',
  requirePermission('inventory.transfer.view'),
  validateRequest({ query: transferQuerySchema }),
  controller.getAll
);

// Get transfer by ID
router.get(
  '/:id',
  requirePermission('inventory.transfer.view'),
  validateRequest({ params: transferIdParamSchema }),
  controller.getById
);

// Create draft transfer
router.post(
  '/',
  requirePermission('inventory.transfer.create'),
  validateRequest({ body: createTransferSchema }),
  controller.create
);

// Mark in transit
router.patch(
  '/:id/send',
  requirePermission('inventory.transfer.create'),
  validateRequest({ params: transferIdParamSchema }),
  controller.markInTransit
);

// Complete transfer
router.patch(
  '/:id/complete',
  requirePermission('inventory.transfer.complete'),
  validateRequest({ params: transferIdParamSchema }),
  controller.complete
);

// Cancel transfer
router.patch(
  '/:id/cancel',
  requirePermission('inventory.transfer.cancel'),
  validateRequest({ params: transferIdParamSchema }),
  controller.cancel
);

export { router as transferRoutes };
