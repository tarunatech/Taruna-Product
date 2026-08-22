import { Router } from 'express';
import { ContactController } from '../controllers/contact.controller';
import {
  createContactSchema,
  updateContactSchema,
  contactQuerySchema,
  contactIdParamSchema,
} from '../validators/contact.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../../common/middleware/rbac.middleware';

const router = Router();
const controller = new ContactController();

router.use(requireAuth);
router.use(requireOrganization);

router.get(
  '/',
  requirePermission('crm.contacts.view'),
  validateRequest({ query: contactQuerySchema }),
  controller.getAll
);

router.get(
  '/:id',
  requirePermission('crm.contacts.view'),
  validateRequest({ params: contactIdParamSchema }),
  controller.getById
);

router.post(
  '/',
  requirePermission('crm.contacts.create'),
  validateRequest({ body: createContactSchema }),
  controller.create
);

router.put(
  '/:id',
  requirePermission('crm.contacts.update'),
  validateRequest({ params: contactIdParamSchema, body: updateContactSchema }),
  controller.update
);

router.delete(
  '/:id',
  requirePermission('crm.contacts.delete'),
  validateRequest({ params: contactIdParamSchema }),
  controller.delete
);

export { router as contactRoutes };
