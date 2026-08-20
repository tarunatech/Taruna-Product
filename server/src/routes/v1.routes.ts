import { Router } from 'express';
import { authRoutes } from '../modules/auth';
import { featureRoutes } from '../modules/[feature-name]';

const router = Router();

// Platform & Core Modules
router.use('/auth', authRoutes);
router.use('/features', featureRoutes);

export { router as v1Router };
