import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import {
  registerSchema,
  loginSchema,
  changePasswordSchema,
  refreshTokenSchema,
} from '../validators/auth.validator';
import { validateRequest } from '../../../common/middleware/validation.middleware';
import { requireAuth } from '../../../common/middleware/auth.middleware';

const router = Router();
const controller = new AuthController();

// Public Authentication Endpoints
router.post('/register', validateRequest({ body: registerSchema }), controller.register);
router.post('/login', validateRequest({ body: loginSchema }), controller.login);
router.post('/refresh', validateRequest({ body: refreshTokenSchema }), controller.refresh);
router.post('/logout', controller.logout);

// Protected Authentication Endpoints
router.get('/me', requireAuth, controller.getMe);
router.post('/logout-all', requireAuth, controller.logoutAll);
router.post(
  '/change-password',
  requireAuth,
  validateRequest({ body: changePasswordSchema }),
  controller.changePassword
);

export { router as authRoutes };
