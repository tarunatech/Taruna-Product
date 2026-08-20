import { Router } from 'express';
import { authRoutes } from '../modules/auth';
import { featureRoutes } from '../modules/[feature-name]';
import { salesRouter } from '../modules/sales';

const router = Router();

// Platform & Core Modules
router.use('/auth', authRoutes);
router.use('/features', featureRoutes);
router.use('/sales', salesRouter);

export { router as v1Router };
