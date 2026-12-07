import { Router } from 'express';
import { PermissionController } from '../controllers/permission.controller';
import { requireAuth } from '../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../common/middleware/organizationContext.middleware';

const router = Router();
const controller = new PermissionController();

router.use(requireAuth);
router.use(requireOrganization);

router.get('/permissions', controller.getMyPermissions);
router.get('/entitlements', controller.getMyEntitlements);

export { router as meRoutes };
