import { Router } from 'express';
import './permissions/hr.permissions';
import { employeeRoutes } from './employees/routes/employee.routes';
import { departmentRoutes } from './departments/routes/department.routes';
import { attendanceRoutes } from './attendance/routes/attendance.routes';
import { leaveRoutes } from './leave/routes/leave.routes';
import { hrExpenseRoutes } from './expenses/routes/hrExpense.routes';

const hrRouter = Router();

hrRouter.use('/employees', employeeRoutes);
hrRouter.use('/departments', departmentRoutes);
hrRouter.use('/attendance', attendanceRoutes);
hrRouter.use('/leave', leaveRoutes);
hrRouter.use('/expenses', hrExpenseRoutes);

export { hrRouter };
