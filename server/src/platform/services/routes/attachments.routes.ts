import { Router, Request, Response } from 'express';
import { platformAttachmentService } from '../attachments/attachment.service';
import { ApiResponse } from '../../../common/responses/apiResponse';
import { asyncHandler } from '../../../common/utils/asyncHandler';
import { requireAuth } from '../../../common/middleware/auth.middleware';
import { requireOrganization } from '../../../common/middleware/organizationContext.middleware';
import { requirePermission } from '../../../common/middleware/rbac.middleware';
import { requireActiveSubscriptionForMutations } from '../../../common/middleware/subscription.middleware';
import { NotFoundError } from '../../../common/errors/HttpErrors';

const router = Router();
router.use(requireAuth);
router.use(requireOrganization);
router.use(requireActiveSubscriptionForMutations());

/**
 * POST /api/v1/platform/attachments
 */
router.post(
  '/',
  requirePermission('platform.attachment.create'),
  asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const { module = 'system', entityType, entityId, filename, mimeType, contentBase64, isPublic } = req.body;

    const buffer = Buffer.from(contentBase64 || '', 'base64');

    const attachment = await platformAttachmentService.upload({
      organizationId,
      uploadedByUserId: userId,
      module,
      entityType,
      entityId,
      filename,
      mimeType: mimeType || 'application/octet-stream',
      buffer,
      isPublic: isPublic || false,
    });

    return ApiResponse.created(res, attachment, 'Attachment uploaded successfully');
  })
);

/**
 * GET /api/v1/platform/attachments/:id
 */
router.get(
  '/:id',
  requirePermission('platform.attachment.view'),
  asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const { id } = req.params;

    const attachment = await platformAttachmentService.getById(id, organizationId);
    if (!attachment) {
      throw new NotFoundError(`Attachment with ID "${id}" was not found`);
    }

    return ApiResponse.success(res, attachment, 'Attachment metadata retrieved');
  })
);

/**
 * GET /api/v1/platform/attachments/:id/download
 */
router.get(
  '/:id/download',
  requirePermission('platform.attachment.view'),
  asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const { id } = req.params;

    const { buffer, attachment } = await platformAttachmentService.download(id, organizationId);
    res.setHeader('Content-Type', attachment.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${attachment.filename}"`);
    return res.send(buffer);
  })
);

/**
 * DELETE /api/v1/platform/attachments/:id
 */
router.delete(
  '/:id',
  requirePermission('platform.attachment.delete'),
  asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const { id } = req.params;

    const deleted = await platformAttachmentService.delete(id, organizationId);
    if (!deleted) {
      throw new NotFoundError(`Attachment with ID "${id}" was not found`);
    }

    return ApiResponse.success(res, { deleted: true }, 'Attachment deleted successfully');
  })
);

export { router as attachmentRoutes };
