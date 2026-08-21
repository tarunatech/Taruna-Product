import { Router } from 'express';
import { PermissionController } from '../controllers/permission.controller';
import { requireAuth } from '../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new PermissionController();

router.use(requireAuth);
router.use(requireOrganization);

router.get('/', requirePermission('platform.role.view'), controller.list);

export { router as permissionRoutes };
