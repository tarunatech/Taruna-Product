import { Request, Response } from 'express';
import { ActivityService } from '../services/activity.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class ActivityController {
  constructor(private service: ActivityService = new ActivityService()) {}

  // GET /api/v1/crm/activities
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Activities retrieved successfully');
  });

  // GET /api/v1/crm/activities/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Activity retrieved successfully');
  });

  // POST /api/v1/crm/activities
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, userId, req.body);
    return ApiResponse.created(res, result, 'Activity created successfully');
  });

  // PUT /api/v1/crm/activities/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Activity updated successfully');
  });

  // DELETE /api/v1/crm/activities/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Activity deleted successfully');
  });
}
