import { Router } from 'express';
import { EmployeeController } from '../controllers/employee.controller';
import {
  createEmployeeSchema,
  updateEmployeeSchema,
  updateEmployeeStatusSchema,
  employeeQuerySchema,
  employeeIdParamSchema,
} from '../validators/employee.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new EmployeeController();

// Tenant & Authentication Middleware Pipeline
router.use(requireAuth);
router.use(requireOrganization);

// List Employees
router.get(
  '/',
  requirePermission('hr.employee.view'),
  validateRequest({ query: employeeQuerySchema }),
  controller.getAll
);

// Get Employee by ID
router.get(
  '/:id',
  requirePermission('hr.employee.view'),
  validateRequest({ params: employeeIdParamSchema }),
  controller.getById
);

// Create Employee
router.post(
  '/',
  requirePermission('hr.employee.create'),
  validateRequest({ body: createEmployeeSchema }),
  controller.create
);

// Update Employee
router.put(
  '/:id',
  requirePermission('hr.employee.edit'),
  validateRequest({
    params: employeeIdParamSchema,
    body:   updateEmployeeSchema,
  }),
  controller.update
);

// Update Employee Status (ACTIVE, INACTIVE, ON_LEAVE, TERMINATED)
router.patch(
  '/:id/status',
  requirePermission('hr.employee.edit'),
  validateRequest({
    params: employeeIdParamSchema,
    body:   updateEmployeeStatusSchema,
  }),
  controller.updateStatus
);

// Delete Employee
router.delete(
  '/:id',
  requirePermission('hr.employee.delete'),
  validateRequest({ params: employeeIdParamSchema }),
  controller.delete
);

export { router as employeeRoutes };
