import { Router } from 'express';
import './permissions/hr.permissions';
import { requireAuth } from '../../common/middleware/auth.middleware';
import { requireOrganization } from '../../common/middleware/organizationContext.middleware';
import {
  requireActiveSubscription,
  requireModule,
} from '../../common/middleware/subscription.middleware';
import { employeeRoutes } from './employees/routes/employee.routes';
import { departmentRoutes } from './departments/routes/department.routes';
import { attendanceRoutes } from './attendance/routes/attendance.routes';
import { leaveRoutes } from './leave/routes/leave.routes';
import { hrExpenseRoutes } from './expenses/routes/hrExpense.routes';
import { hrDashboardRoutes } from './dashboard/routes/hrDashboard.routes';

const hrRouter = Router();

hrRouter.use(
  requireAuth,
  requireOrganization,
  requireActiveSubscription(),
  requireModule('ERP', 'hr')
);

hrRouter.use('/dashboard', hrDashboardRoutes);
hrRouter.use('/employees', employeeRoutes);
hrRouter.use('/departments', departmentRoutes);
hrRouter.use('/attendance', attendanceRoutes);
hrRouter.use('/leave', leaveRoutes);
hrRouter.use('/expenses', hrExpenseRoutes);

export { hrRouter };
