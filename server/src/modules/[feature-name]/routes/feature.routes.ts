import { Router } from 'express';
import { FeatureController } from '../controllers/feature.controller';
import { createFeatureSchema, updateFeatureSchema, featureQuerySchema } from '../validators/feature.validator';
import { validateRequest } from '../../../common/middleware/validation.middleware';
import { authenticate } from '../../../common/middleware/auth.middleware';
import { featureAuditMiddleware } from '../middleware/feature.middleware';

const router = Router();
const controller = new FeatureController();

router.use(featureAuditMiddleware);

router.get('/', validateRequest({ query: featureQuerySchema }), controller.getAll);
router.get('/:id', controller.getById);
router.post('/', authenticate, validateRequest({ body: createFeatureSchema }), controller.create);
router.put('/:id', authenticate, validateRequest({ body: updateFeatureSchema }), controller.update);
router.delete('/:id', authenticate, controller.delete);

export { router as featureRoutes };
