import { Router } from 'express';
import { SalesOrderController } from '../controllers/salesOrder.controller';
import { createSalesOrderSchema, updateSalesOrderSchema, salesOrderQuerySchema } from '../validators/salesOrder.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { authenticate } from '../../../../common/middleware/auth.middleware';

const router = Router();
const controller = new SalesOrderController();

router.get('/', validateRequest({ query: salesOrderQuerySchema }), controller.getAll);
router.get('/:id', controller.getById);
router.post('/', authenticate, validateRequest({ body: createSalesOrderSchema }), controller.create);
router.put('/:id', authenticate, validateRequest({ body: updateSalesOrderSchema }), controller.update);
router.delete('/:id', authenticate, controller.delete);

export { router as salesOrderRoutes };
