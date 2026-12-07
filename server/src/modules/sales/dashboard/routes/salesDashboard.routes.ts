import { Router } from 'express';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requireAnyPermission } from '../../../../common/middleware/rbac.middleware';
import { SalesDashboardController } from '../controllers/salesDashboard.controller';

const salesDashboardRoutes = Router();
const controller = new SalesDashboardController();

salesDashboardRoutes.use(requireAuth, requireOrganization);

salesDashboardRoutes.get(
  '/summary',
  requireAnyPermission([
    'sales.customer.view',
    'sales.order.view',
    'sales.invoice.view',
    'sales.payment.view',
  ]),
  controller.getSummary
);

export { salesDashboardRoutes };
