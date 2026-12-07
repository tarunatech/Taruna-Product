/**
 * Platform Module Management & Inspection Routes
 */

import { Router, Request, Response } from 'express';
import { platformModuleRegistry } from '../registry/moduleRegistry';
import { ApiResponse } from '../../../common/responses/apiResponse';
import { asyncHandler } from '../../../common/utils/asyncHandler';
import { requireAuth } from '../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../common/middleware/organizationContext.middleware';
import { requireAnyPermission } from '../../../common/middleware/rbac.middleware';
import { ModuleNotFoundError } from '../errors/moduleErrors';

const router = Router();

// Module inspection endpoints require authenticated user with organization context
router.use(requireAuth);
router.use(requireOrganization);

/**
 * GET /api/v1/platform/modules
 * Lists all registered modules and their current runtime statuses for organization discovery
 */
router.get(
  '/',
  requireAnyPermission(['platform.organization.view', 'platform.settings.view']),
  asyncHandler(async (_req: Request, res: Response) => {
    const modules = platformModuleRegistry.listStatuses();
    return ApiResponse.success(res, modules, 'Platform modules retrieved successfully');
  })
);

/**
 * GET /api/v1/platform/modules/:id
 * Retrieves administrative metadata and runtime status/diagnostics for a specific module
 */
router.get(
  '/:id',
  requireAnyPermission(['platform.settings.view', 'platform.role.view']),
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const module = platformModuleRegistry.get(id);
    if (!module) {
      throw new ModuleNotFoundError(id);
    }

    const status = platformModuleRegistry.getStatus(id) || 'REGISTERED';
    const statusInfo = {
      id: module.id,
      name: module.name,
      version: module.version,
      description: module.description,
      status,
      dependencies: module.dependencies || [],
      permissionsCount: module.permissions?.length || 0,
    };

    return ApiResponse.success(res, statusInfo, `Module '${id}' retrieved successfully`);
  })
);

export { router as platformModuleRoutes };
