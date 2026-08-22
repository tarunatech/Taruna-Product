import { Router } from 'express';
import { FollowupController } from '../controllers/followup.controller';
import {
  createFollowupSchema,
  updateFollowupSchema,
  followupQuerySchema,
  followupIdParamSchema,
} from '../validators/followup.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new FollowupController();

router.use(requireAuth);
router.use(requireOrganization);

router.get(
  '/',
  requirePermission('crm.followups.view'),
  validateRequest({ query: followupQuerySchema }),
  controller.getAll
);

router.get(
  '/:id',
  requirePermission('crm.followups.view'),
  validateRequest({ params: followupIdParamSchema }),
  controller.getById
);

router.post(
  '/',
  requirePermission('crm.followups.create'),
  validateRequest({ body: createFollowupSchema }),
  controller.create
);

router.put(
  '/:id',
  requirePermission('crm.followups.update'),
  validateRequest({ params: followupIdParamSchema, body: updateFollowupSchema }),
  controller.update
);

router.post(
  '/:id/complete',
  requirePermission('crm.followups.update'),
  validateRequest({ params: followupIdParamSchema }),
  controller.complete
);

router.delete(
  '/:id',
  requirePermission('crm.followups.delete'),
  validateRequest({ params: followupIdParamSchema }),
  controller.delete
);

export { router as followupRoutes };
