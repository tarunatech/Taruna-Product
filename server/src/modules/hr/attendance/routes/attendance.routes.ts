import { Router } from 'express';
import { AttendanceController } from '../controllers/attendance.controller';
import {
  createAttendanceSchema,
  updateAttendanceSchema,
  attendanceQuerySchema,
  attendanceIdParamSchema,
} from '../validators/attendance.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new AttendanceController();

// Tenant & Authentication Middleware Pipeline
router.use(requireAuth);
router.use(requireOrganization);

// List Attendance Records
router.get(
  '/',
  requirePermission('hr.attendance.view'),
  validateRequest({ query: attendanceQuerySchema }),
  controller.getAll
);

// Get Attendance Record by ID
router.get(
  '/:id',
  requirePermission('hr.attendance.view'),
  validateRequest({ params: attendanceIdParamSchema }),
  controller.getById
);

// Create Attendance Record
router.post(
  '/',
  requirePermission('hr.attendance.create'),
  validateRequest({ body: createAttendanceSchema }),
  controller.create
);

// Update Attendance Record
router.put(
  '/:id',
  requirePermission('hr.attendance.edit'),
  validateRequest({
    params: attendanceIdParamSchema,
    body: updateAttendanceSchema,
  }),
  controller.update
);

// Delete Attendance Record
router.delete(
  '/:id',
  requirePermission('hr.attendance.delete'),
  validateRequest({ params: attendanceIdParamSchema }),
  controller.delete
);

export { router as attendanceRoutes };
