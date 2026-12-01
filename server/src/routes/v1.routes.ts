import { Router } from 'express';
import { authRoutes } from '../modules/auth';
import { organizationRoutes } from '../modules/organization';
import { roleRoutes, memberRoutes, permissionRoutes, meRoutes } from '../modules/rbac';
// import { featureRoutes } from '../modules/[feature-name]';
import { salesRouter } from '../modules/sales';
import { crmRouter } from '../modules/CRM';
import { purchaseRouter } from '../modules/purchase';
import { hrRouter } from '../modules/hr';
import { platformModuleRoutes } from '../platform/modules/routes/platformModules.routes';
import { platformServiceRoutes } from '../platform/services/routes';
import { platformModuleRegistry } from '../platform/modules/registry/moduleRegistry';

const router = Router();

// Platform Core Subsystems & Inspection
router.use('/platform/modules', platformModuleRoutes);
router.use('/platform', platformServiceRoutes);

// Core Platform Identity & Management
router.use('/auth', authRoutes);
router.use('/organizations', organizationRoutes);
router.use('/roles', roleRoutes);
router.use('/members', memberRoutes);
router.use('/permissions', permissionRoutes);
router.use('/me', meRoutes);
// router.use('/features', featureRoutes);

// Domain & Modular Route Mounts
router.use('/sales', salesRouter);
router.use('/crm', crmRouter);
router.use('/purchase', purchaseRouter);
router.use('/hr', hrRouter);

// Dynamic Module Registry Route Mount (Mounts any modules registered via Platform Module System)
router.use(platformModuleRegistry.getRouter());

export { router as v1Router };

