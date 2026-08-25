import { Router, Request, Response } from 'express';
import { platformAuditService } from '../audit/audit.service';
import { ApiResponse } from '../../../common/responses/apiResponse';
import { asyncHandler } from '../../../common/utils/asyncHandler';
import { requireAuth } from '../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../common/middleware/rbac.middleware';

const router = Router();
router.use(requireAuth);
router.use(requireOrganization);

/**
 * GET /api/v1/platform/audit-logs
 */
router.get(
  '/',
  requirePermission('platform.audit.view'),
  asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const { module, entityType, entityId, actorUserId, action, page, limit } = req.query;

    const result = await platformAuditService.list(organizationId, {
      module: module as string,
      entityType: entityType as string,
      entityId: entityId as string,
      actorUserId: actorUserId as string,
      action: action as string,
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 20,
    });

    const currentPage = page ? parseInt(page as string, 10) : 1;
    const currentLimit = limit ? parseInt(limit as string, 10) : 20;

    return ApiResponse.list(
      res,
      result.items,
      {
        page: currentPage,
        limit: currentLimit,
        total: result.total,
        totalPages: Math.ceil(result.total / currentLimit),
      },
      'Audit logs retrieved successfully'
    );
  })
);

export { router as auditRoutes };
