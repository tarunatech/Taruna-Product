import { Router } from 'express';
import { CustomerController } from '../controllers/customer.controller';
import {
  createCustomerSchema,
  updateCustomerSchema,
  customerQuerySchema,
} from '../validators/customer.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { authenticate } from '../../../../common/middleware/auth.middleware';

const router = Router();
const controller = new CustomerController();

// Public list & detail — protected by auth
router.get(
  '/',
  authenticate,
  validateRequest({ query: customerQuerySchema }),
  controller.getAll
);

router.get(
  '/:id',
  authenticate,
  controller.getById
);

// Create
router.post(
  '/',
  authenticate,
  validateRequest({ body: createCustomerSchema }),
  controller.create
);

// Update
router.put(
  '/:id',
  authenticate,
  validateRequest({ body: updateCustomerSchema }),
  controller.update
);

// Delete
router.delete(
  '/:id',
  authenticate,
  controller.delete
);

export { router as customerRoutes };
