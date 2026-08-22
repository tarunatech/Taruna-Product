import { Router } from 'express';
import { authRoutes } from '../modules/auth';
import { organizationRoutes } from '../modules/organization';
import { roleRoutes, memberRoutes, permissionRoutes, meRoutes } from '../modules/rbac';
import { featureRoutes } from '../modules/[feature-name]';
import { salesRouter } from '../modules/sales';
import { crmRouter } from '../modules/CRM';

const router = Router();

// Platform & Core Modules
router.use('/auth', authRoutes);
router.use('/organizations', organizationRoutes);
router.use('/roles', roleRoutes);
router.use('/members', memberRoutes);
router.use('/permissions', permissionRoutes);
router.use('/me', meRoutes);
router.use('/features', featureRoutes);
router.use('/sales', salesRouter);
router.use('/crm', crmRouter);

export { router as v1Router };

