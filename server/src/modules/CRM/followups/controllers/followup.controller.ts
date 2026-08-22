import { Request, Response } from 'express';
import { FollowupService } from '../services/followup.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class FollowupController {
  constructor(private service: FollowupService = new FollowupService()) {}

  // GET /api/v1/crm/followups
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Follow-ups retrieved successfully');
  });

  // GET /api/v1/crm/followups/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Follow-up retrieved successfully');
  });

  // POST /api/v1/crm/followups
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, userId, req.body);
    return ApiResponse.created(res, result, 'Follow-up created successfully');
  });

  // PUT /api/v1/crm/followups/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Follow-up updated successfully');
  });

  // POST /api/v1/crm/followups/:id/complete
  complete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.complete(organizationId, req.params.id, userId);
    return ApiResponse.success(res, result, 'Follow-up marked as completed');
  });

  // DELETE /api/v1/crm/followups/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Follow-up deleted successfully');
  });
}
