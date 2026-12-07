import { Router } from 'express';
import { RoleController } from '../controllers/role.controller';
import {
  createRoleSchema,
  updateRoleSchema,
  setRolePermissionsSchema,
} from '../validators/rbac.validator';
import { validateRequest } from '../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../common/middleware/rbac.middleware';
import { requireActiveSubscriptionForMutations } from '../../../common/middleware/subscription.middleware';

const router = Router();
const controller = new RoleController();

// All role endpoints require authenticated user and active organization context
router.use(requireAuth);
router.use(requireOrganization);
router.use(requireActiveSubscriptionForMutations());

router.post(
  '/',
  requirePermission('platform.role.create'),
  validateRequest({ body: createRoleSchema }),
  controller.create
);

router.get('/', requirePermission('platform.role.view'), controller.list);
router.get('/:id', requirePermission('platform.role.view'), controller.getById);

router.patch(
  '/:id',
  requirePermission('platform.role.update'),
  validateRequest({ body: updateRoleSchema }),
  controller.update
);

router.delete('/:id', requirePermission('platform.role.delete'), controller.delete);

router.put(
  '/:id/permissions',
  requirePermission('platform.role.assign'),
  validateRequest({ body: setRolePermissionsSchema }),
  controller.setPermissions
);

export { router as roleRoutes };
