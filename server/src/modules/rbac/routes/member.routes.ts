import { Router } from 'express';
import { MemberController } from '../controllers/member.controller';
import { assignMemberRoleSchema } from '../validators/rbac.validator';
import { validateRequest } from '../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../common/middleware/rbac.middleware';
import { requireActiveSubscriptionForMutations } from '../../../common/middleware/subscription.middleware';

const router = Router();
const controller = new MemberController();

// All member role endpoints require authenticated user and active organization context
router.use(requireAuth);
router.use(requireOrganization);
router.use(requireActiveSubscriptionForMutations());

router.get('/', requirePermission('platform.member.view'), controller.list);
router.get('/:membershipId', requirePermission('platform.member.view'), controller.getById);

router.post(
  '/:membershipId/roles',
  requirePermission('platform.member.assign_role'),
  validateRequest({ body: assignMemberRoleSchema }),
  controller.assignRole
);

router.delete(
  '/:membershipId/roles/:roleId',
  requirePermission('platform.member.remove_role'),
  controller.removeRole
);

export { router as memberRoutes };
