import { Router } from 'express';
import { QuotationController } from '../controllers/quotation.controller';
import { createQuotationSchema, updateQuotationSchema, quotationQuerySchema } from '../validators/quotation.validator';
import { validateRequest } from '../../../../common/middleware/validation.middleware';
import { authenticate } from '../../../../common/middleware/auth.middleware';

const router = Router();
const controller = new QuotationController();

router.get('/', validateRequest({ query: quotationQuerySchema }), controller.getAll);
router.get('/:id', controller.getById);
router.post('/', authenticate, validateRequest({ body: createQuotationSchema }), controller.create);
router.put('/:id', authenticate, validateRequest({ body: updateQuotationSchema }), controller.update);
router.delete('/:id', authenticate, controller.delete);

export { router as quotationRoutes };
