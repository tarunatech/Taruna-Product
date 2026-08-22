import { Router } from 'express';
import { LeadController } from '../controllers/lead.controller';
import {
  createLeadSchema,
  updateLeadSchema,
  assignLeadSchema,
  convertLeadSchema,
  leadQuerySchema,
  leadIdParamSchema,
} from '../validators/lead.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new LeadController();

router.use(requireAuth);
router.use(requireOrganization);

router.get(
  '/',
  requirePermission('crm.leads.view'),
  validateRequest({ query: leadQuerySchema }),
  controller.getAll
);

router.get(
  '/:id',
  requirePermission('crm.leads.view'),
  validateRequest({ params: leadIdParamSchema }),
  controller.getById
);

router.post(
  '/',
  requirePermission('crm.leads.create'),
  validateRequest({ body: createLeadSchema }),
  controller.create
);

router.put(
  '/:id',
  requirePermission('crm.leads.update'),
  validateRequest({ params: leadIdParamSchema, body: updateLeadSchema }),
  controller.update
);

router.post(
  '/:id/assign',
  requirePermission('crm.leads.assign'),
  validateRequest({ params: leadIdParamSchema, body: assignLeadSchema }),
  controller.assign
);

router.post(
  '/:id/convert',
  requirePermission('crm.leads.convert'),
  validateRequest({ params: leadIdParamSchema, body: convertLeadSchema }),
  controller.convert
);

router.delete(
  '/:id',
  requirePermission('crm.leads.delete'),
  validateRequest({ params: leadIdParamSchema }),
  controller.delete
);

export { router as leadRoutes };
