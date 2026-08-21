import { Router } from 'express';
import { OrganizationController } from '../controllers/organization.controller';
import { createOrganizationSchema } from '../validators/organization.validator';
import { validateRequest } from '../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../common/middleware/organizationContext.middleware';

const router = Router();
const controller = new OrganizationController();

// All organization routes require user authentication
router.use(requireAuth);

router.post('/', validateRequest({ body: createOrganizationSchema }), controller.create);
router.get('/', controller.list);
router.get('/current', requireOrganization, controller.getCurrent);
router.get('/:id', controller.getById);

export { router as organizationRoutes };
