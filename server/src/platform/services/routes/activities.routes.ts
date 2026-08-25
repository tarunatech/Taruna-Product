import { Router, Request, Response } from 'express';
import { platformActivityService } from '../activities/activity.service';
import { ApiResponse } from '../../../common/responses/apiResponse';
import { asyncHandler } from '../../../common/utils/asyncHandler';
import { requireAuth } from '../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../common/middleware/rbac.middleware';

const router = Router();
router.use(requireAuth);
router.use(requireOrganization);

/**
 * GET /api/v1/platform/activities
 */
router.get(
  '/',
  requirePermission('platform.activity.view'),
  asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const { module, entityType, entityId, activityType, page, limit } = req.query;

    const currentPage = page ? parseInt(page as string, 10) : 1;
    const currentLimit = limit ? parseInt(limit as string, 10) : 20;

    const result = await platformActivityService.list(organizationId, {
      module: module as string,
      entityType: entityType as string,
      entityId: entityId as string,
      activityType: activityType as string,
      page: currentPage,
      limit: currentLimit,
    });

    return ApiResponse.list(
      res,
      result.items,
      {
        page: currentPage,
        limit: currentLimit,
        total: result.total,
        totalPages: Math.ceil(result.total / currentLimit),
      },
      'Activities retrieved successfully'
    );
  })
);

export { router as activityRoutes };
