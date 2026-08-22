import { Router } from 'express';
import { CRMCustomerController } from '../controllers/customer.controller';
import {
  createCRMCustomerSchema,
  updateCRMCustomerSchema,
  crmCustomerQuerySchema,
  crmCustomerIdParamSchema,
} from '../validators/customer.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new CRMCustomerController();

router.use(requireAuth);
router.use(requireOrganization);

router.get(
  '/',
  requirePermission('crm.customers.view'),
  validateRequest({ query: crmCustomerQuerySchema }),
  controller.getAll
);

router.get(
  '/:id',
  requirePermission('crm.customers.view'),
  validateRequest({ params: crmCustomerIdParamSchema }),
  controller.getById
);

router.post(
  '/',
  requirePermission('crm.customers.create'),
  validateRequest({ body: createCRMCustomerSchema }),
  controller.create
);

router.put(
  '/:id',
  requirePermission('crm.customers.update'),
  validateRequest({ params: crmCustomerIdParamSchema, body: updateCRMCustomerSchema }),
  controller.update
);

router.delete(
  '/:id',
  requirePermission('crm.customers.delete'),
  validateRequest({ params: crmCustomerIdParamSchema }),
  controller.delete
);

export { router as crmCustomerRoutes };
