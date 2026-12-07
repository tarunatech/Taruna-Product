import { Router } from 'express';
import { requireAuth } from '../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../common/middleware/organizationContext.middleware';
import { DashboardController } from '../controllers/dashboard.controller';

const dashboardRouter = Router();
const controller = new DashboardController();

// Authenticated tenant workspace summary; omits blanket requireActiveSubscription()
// so expired workspaces still receive explicit availability state without querying business tables.
dashboardRouter.use(requireAuth);
dashboardRouter.use(requireOrganization);

dashboardRouter.get('/summary', controller.getSummary);

export { dashboardRouter };
