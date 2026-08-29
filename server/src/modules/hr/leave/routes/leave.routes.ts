import { Router } from 'express';
import { LeaveController } from '../controllers/leave.controller';
import {
  createLeaveSchema,
  updateLeaveSchema,
  updateLeaveStatusSchema,
  leaveQuerySchema,
  leaveIdParamSchema,
} from '../validators/leave.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new LeaveController();

// Tenant & Authentication Middleware Pipeline
router.use(requireAuth);
router.use(requireOrganization);

// List Leave Requests
router.get(
  '/',
  requirePermission('hr.leave.view'),
  validateRequest({ query: leaveQuerySchema }),
  controller.getAll
);

// Get Leave Request by ID
router.get(
  '/:id',
  requirePermission('hr.leave.view'),
  validateRequest({ params: leaveIdParamSchema }),
  controller.getById
);

// Apply for Leave
router.post(
  '/',
  requirePermission('hr.leave.create'),
  validateRequest({ body: createLeaveSchema }),
  controller.create
);

// Update Leave Request
router.put(
  '/:id',
  requirePermission('hr.leave.create'),
  validateRequest({
    params: leaveIdParamSchema,
    body: updateLeaveSchema,
  }),
  controller.update
);

// Approve / Reject / Cancel Leave Request Status
router.patch(
  '/:id/status',
  requirePermission('hr.leave.approve'),
  validateRequest({
    params: leaveIdParamSchema,
    body: updateLeaveStatusSchema,
  }),
  controller.updateStatus
);

// Delete Leave Request
router.delete(
  '/:id',
  requirePermission('hr.leave.delete'),
  validateRequest({ params: leaveIdParamSchema }),
  controller.delete
);

export { router as leaveRoutes };
