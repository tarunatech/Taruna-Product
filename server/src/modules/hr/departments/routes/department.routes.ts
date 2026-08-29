import { Router } from 'express';
import { DepartmentController } from '../controllers/department.controller';
import {
  createDepartmentSchema,
  updateDepartmentSchema,
  departmentQuerySchema,
  departmentIdParamSchema,
} from '../validators/department.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new DepartmentController();

// Tenant & Authentication Middleware Pipeline
router.use(requireAuth);
router.use(requireOrganization);

// List Departments
router.get(
  '/',
  requirePermission('hr.department.view'),
  validateRequest({ query: departmentQuerySchema }),
  controller.getAll
);

// Get Department by ID
router.get(
  '/:id',
  requirePermission('hr.department.view'),
  validateRequest({ params: departmentIdParamSchema }),
  controller.getById
);

// Create Department
router.post(
  '/',
  requirePermission('hr.department.create'),
  validateRequest({ body: createDepartmentSchema }),
  controller.create
);

// Update Department
router.put(
  '/:id',
  requirePermission('hr.department.edit'),
  validateRequest({
    params: departmentIdParamSchema,
    body:   updateDepartmentSchema,
  }),
  controller.update
);

// Delete Department
router.delete(
  '/:id',
  requirePermission('hr.department.delete'),
  validateRequest({ params: departmentIdParamSchema }),
  controller.delete
);

export { router as departmentRoutes };
