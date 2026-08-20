import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { registerSchema, loginSchema } from '../validators/auth.validator';
import { validateRequest } from '../../../common/middleware/validation.middleware';
import { authenticate } from '../../../common/middleware/auth.middleware';

const router = Router();
const controller = new AuthController();

router.post('/register', validateRequest({ body: registerSchema }), controller.register);
router.post('/login', validateRequest({ body: loginSchema }), controller.login);
router.get('/me', authenticate, controller.getMe);

export { router as authRoutes };
