import { Router } from 'express';
import { HrExpenseController } from '../controllers/hrExpense.controller';
import {
  createHrExpenseSchema,
  updateHrExpenseSchema,
  updateHrExpenseStatusSchema,
  hrExpenseQuerySchema,
  hrExpenseIdParamSchema,
} from '../validators/hrExpense.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new HrExpenseController();

// Tenant & Authentication Middleware Pipeline
router.use(requireAuth);
router.use(requireOrganization);

// List Expense Claims
router.get(
  '/',
  requirePermission('hr.expense.view'),
  validateRequest({ query: hrExpenseQuerySchema }),
  controller.getAll
);

// Get Expense Claim by ID
router.get(
  '/:id',
  requirePermission('hr.expense.view'),
  validateRequest({ params: hrExpenseIdParamSchema }),
  controller.getById
);

// Submit Expense Claim
router.post(
  '/',
  requirePermission('hr.expense.create'),
  validateRequest({ body: createHrExpenseSchema }),
  controller.create
);

// Update Expense Claim
router.put(
  '/:id',
  requirePermission('hr.expense.create'),
  validateRequest({
    params: hrExpenseIdParamSchema,
    body: updateHrExpenseSchema,
  }),
  controller.update
);

// Approve / Reject / Pay Expense Claim Status
router.patch(
  '/:id/status',
  requirePermission('hr.expense.approve'),
  validateRequest({
    params: hrExpenseIdParamSchema,
    body: updateHrExpenseStatusSchema,
  }),
  controller.updateStatus
);

// Delete Expense Claim
router.delete(
  '/:id',
  requirePermission('hr.expense.delete'),
  validateRequest({ params: hrExpenseIdParamSchema }),
  controller.delete
);

export { router as hrExpenseRoutes };
