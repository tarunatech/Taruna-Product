import { Router } from 'express';
import { CRMDashboardController } from '../controllers/crmDashboard.controller';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { crmDashboardQuerySchema } from '../validators/crmDashboard.validator';

const router = Router();
const controller = new CRMDashboardController();

router.use(requireAuth);
router.use(requireOrganization);

const validateDashboardQuery = validateRequest({ query: crmDashboardQuerySchema });

router.get('/', requirePermission('crm.dashboard.view'), validateDashboardQuery, controller.getMetrics);
router.get('/metrics', requirePermission('crm.dashboard.view'), validateDashboardQuery, controller.getMetrics);
router.get('/pipeline', requirePermission('crm.dashboard.view'), validateDashboardQuery, controller.getMetrics);
router.get('/activities', requirePermission('crm.dashboard.view'), validateDashboardQuery, controller.getMetrics);

export { router as crmDashboardRoutes };
