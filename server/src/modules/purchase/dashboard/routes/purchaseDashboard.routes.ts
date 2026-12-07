import { Router } from 'express';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requireAnyPermission } from '../../../../common/middleware/rbac.middleware';
import { PurchaseDashboardController } from '../controllers/purchaseDashboard.controller';

const purchaseDashboardRoutes = Router();
const controller = new PurchaseDashboardController();

purchaseDashboardRoutes.use(requireAuth, requireOrganization);

purchaseDashboardRoutes.get(
  '/summary',
  requireAnyPermission([
    'purchase.supplier.view',
    'purchase.request.view',
    'purchase.order.view',
    'purchase.receipt.view',
    'purchase.bill.view',
  ]),
  controller.getSummary
);

export { purchaseDashboardRoutes };
