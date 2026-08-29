import { Request, Response } from 'express';
import { LeaveService } from '../services/leave.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class LeaveController {
  constructor(private service: LeaveService = new LeaveService()) {}

  // GET /api/v1/hr/leave
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Leave requests retrieved successfully');
  });

  // GET /api/v1/hr/leave/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Leave request retrieved successfully');
  });

  // POST /api/v1/hr/leave
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.create(organizationId, req.body);
    return ApiResponse.created(res, result, 'Leave request submitted successfully');
  });

  // PUT /api/v1/hr/leave/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Leave request updated successfully');
  });

  // PATCH /api/v1/hr/leave/:id/status
  updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.updateStatus(organizationId, req.params.id, req.body, userId);
    return ApiResponse.success(res, result, 'Leave request status updated successfully');
  });

  // DELETE /api/v1/hr/leave/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Leave request deleted successfully');
  });
}
