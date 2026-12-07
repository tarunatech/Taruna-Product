import { Router } from 'express';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requireAnyPermission } from '../../../../common/middleware/rbac.middleware';
import { HrDashboardController } from '../controllers/hrDashboard.controller';

const hrDashboardRoutes = Router();
const controller = new HrDashboardController();

hrDashboardRoutes.use(requireAuth, requireOrganization);

hrDashboardRoutes.get(
  '/summary',
  requireAnyPermission([
    'hr.employee.view',
    'hr.department.view',
    'hr.attendance.view',
    'hr.leave.view',
    'hr.expense.view',
  ]),
  controller.getSummary
);

export { hrDashboardRoutes };
