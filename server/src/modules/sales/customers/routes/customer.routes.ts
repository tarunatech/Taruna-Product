import { Router } from 'express';
import { CustomerController } from '../controllers/customer.controller';
import {
  createCustomerSchema,
  updateCustomerSchema,
  customerQuerySchema,
  customerIdParamSchema,
} from '../validators/customer.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new CustomerController();

// Tenant & Authentication Middleware Pipeline
router.use(requireAuth);
router.use(requireOrganization);

// Public list & detail — protected by auth, org context, and RBAC
router.get(
  '/',
  requirePermission('sales.customer.view'),
  validateRequest({ query: customerQuerySchema }),
  controller.getAll
);

router.get(
  '/:id',
  requirePermission('sales.customer.view'),
  validateRequest({ params: customerIdParamSchema }),
  controller.getById
);

// Create
router.post(
  '/',
  requirePermission('sales.customer.create'),
  validateRequest({ body: createCustomerSchema }),
  controller.create
);

// Update
router.put(
  '/:id',
  requirePermission('sales.customer.edit'),
  validateRequest({ params: customerIdParamSchema, body: updateCustomerSchema }),
  controller.update
);

// Delete
router.delete(
  '/:id',
  requirePermission('sales.customer.delete'),
  validateRequest({ params: customerIdParamSchema }),
  controller.delete
);

export { router as customerRoutes };

