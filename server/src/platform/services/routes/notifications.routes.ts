import { Router, Request, Response } from 'express';
import { platformNotificationService } from '../notifications/notification.service';
import { ApiResponse } from '../../../common/responses/apiResponse';
import { asyncHandler } from '../../../common/utils/asyncHandler';
import { requireAuth } from '../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../common/middleware/rbac.middleware';

const router = Router();
router.use(requireAuth);
router.use(requireOrganization);

/**
 * GET /api/v1/platform/notifications
 */
router.get(
  '/',
  requirePermission('platform.notification.view'),
  asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const { isRead, page, limit } = req.query;

    const currentPage = page ? parseInt(page as string, 10) : 1;
    const currentLimit = limit ? parseInt(limit as string, 10) : 20;

    const result = await platformNotificationService.list(organizationId, userId, {
      isRead: isRead !== undefined ? isRead === 'true' : undefined,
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
      'Notifications retrieved successfully'
    );
  })
);

/**
 * GET /api/v1/platform/notifications/unread-count
 */
router.get(
  '/unread-count',
  requirePermission('platform.notification.view'),
  asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const count = await platformNotificationService.getUnreadCount(organizationId, userId);
    return ApiResponse.success(res, { unreadCount: count }, 'Unread count retrieved');
  })
);

/**
 * PATCH /api/v1/platform/notifications/:id/read
 */
router.patch(
  '/:id/read',
  requirePermission('platform.notification.update'),
  asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const { id } = req.params;

    const success = await platformNotificationService.markAsRead(id, organizationId, userId);
    return ApiResponse.success(res, { success }, 'Notification marked as read');
  })
);

/**
 * PATCH /api/v1/platform/notifications/read-all
 */
router.patch(
  '/read-all',
  requirePermission('platform.notification.update'),
  asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const updatedCount = await platformNotificationService.markAllAsRead(organizationId, userId);
    return ApiResponse.success(res, { updatedCount }, 'All notifications marked as read');
  })
);

export { router as notificationRoutes };
