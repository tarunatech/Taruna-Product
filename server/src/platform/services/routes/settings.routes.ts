import { Router, Request, Response } from 'express';
import { platformSettingsService } from '../settings/settings.service';
import { ApiResponse } from '../../../common/responses/apiResponse';
import { asyncHandler } from '../../../common/utils/asyncHandler';
import { requireAuth } from '../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../common/middleware/rbac.middleware';
import { requireActiveSubscriptionForMutations } from '../../../common/middleware/subscription.middleware';

const router = Router();
router.use(requireAuth);
router.use(requireOrganization);
router.use(requireActiveSubscriptionForMutations());

/**
 * GET /api/v1/platform/settings
 */
router.get(
  '/',
  requirePermission('platform.settings.view'),
  asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const { module } = req.query;

    if (module) {
      const settings = await platformSettingsService.getModuleSettings(organizationId, module as string);
      return ApiResponse.success(res, settings, `Settings for module '${module}' retrieved`);
    }

    const allSettings = await platformSettingsService.getAll(organizationId);
    return ApiResponse.success(res, allSettings, 'Organization settings retrieved successfully');
  })
);

/**
 * GET /api/v1/platform/settings/:key
 */
router.get(
  '/:key',
  requirePermission('platform.settings.view'),
  asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const { key } = req.params;

    const value = await platformSettingsService.get(organizationId, key);
    return ApiResponse.success(res, { key, value }, `Setting '${key}' retrieved`);
  })
);

/**
 * PUT /api/v1/platform/settings/:key
 */
router.put(
  '/:key',
  requirePermission('platform.settings.update'),
  asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const { key } = req.params;
    const { module = 'system', value } = req.body;

    await platformSettingsService.set(organizationId, module, key, value);
    return ApiResponse.success(res, { key, value }, `Setting '${key}' updated successfully`);
  })
);

export { router as settingsRoutes };
