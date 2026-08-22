import { Router } from 'express';
import { ActivityController } from '../controllers/activity.controller';
import {
  createActivitySchema,
  updateActivitySchema,
  activityQuerySchema,
  activityIdParamSchema,
} from '../validators/activity.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new ActivityController();

router.use(requireAuth);
router.use(requireOrganization);

router.get(
  '/',
  requirePermission('crm.activities.view'),
  validateRequest({ query: activityQuerySchema }),
  controller.getAll
);

router.get(
  '/:id',
  requirePermission('crm.activities.view'),
  validateRequest({ params: activityIdParamSchema }),
  controller.getById
);

router.post(
  '/',
  requirePermission('crm.activities.create'),
  validateRequest({ body: createActivitySchema }),
  controller.create
);

router.put(
  '/:id',
  requirePermission('crm.activities.update'),
  validateRequest({ params: activityIdParamSchema, body: updateActivitySchema }),
  controller.update
);

router.delete(
  '/:id',
  requirePermission('crm.activities.delete'),
  validateRequest({ params: activityIdParamSchema }),
  controller.delete
);

export { router as activityRoutes };
