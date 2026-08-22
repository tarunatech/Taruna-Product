import { Router } from 'express';
import { OpportunityController } from '../controllers/opportunity.controller';
import {
  createOpportunitySchema,
  updateOpportunitySchema,
  opportunityQuerySchema,
  opportunityIdParamSchema,
} from '../validators/opportunity.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new OpportunityController();

router.use(requireAuth);
router.use(requireOrganization);

router.get(
  '/',
  requirePermission('crm.opportunities.view'),
  validateRequest({ query: opportunityQuerySchema }),
  controller.getAll
);

router.get(
  '/:id',
  requirePermission('crm.opportunities.view'),
  validateRequest({ params: opportunityIdParamSchema }),
  controller.getById
);

router.post(
  '/',
  requirePermission('crm.opportunities.create'),
  validateRequest({ body: createOpportunitySchema }),
  controller.create
);

router.put(
  '/:id',
  requirePermission('crm.opportunities.update'),
  validateRequest({ params: opportunityIdParamSchema, body: updateOpportunitySchema }),
  controller.update
);

router.delete(
  '/:id',
  requirePermission('crm.opportunities.delete'),
  validateRequest({ params: opportunityIdParamSchema }),
  controller.delete
);

export { router as opportunityRoutes };
