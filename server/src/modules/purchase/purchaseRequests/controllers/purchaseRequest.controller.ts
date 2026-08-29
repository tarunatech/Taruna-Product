import { Request, Response } from 'express';
import { PurchaseRequestService } from '../services/purchaseRequest.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class PurchaseRequestController {
  constructor(private service: PurchaseRequestService = new PurchaseRequestService()) {}

  // GET /api/v1/purchase/requests
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Purchase requests retrieved successfully');
  });

  // GET /api/v1/purchase/requests/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Purchase request retrieved successfully');
  });

  // POST /api/v1/purchase/requests
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Purchase request created successfully');
  });

  // PUT /api/v1/purchase/requests/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Purchase request updated successfully');
  });

  // PATCH /api/v1/purchase/requests/:id/status
  updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.updateStatus(organizationId, req.params.id, req.body.status);
    return ApiResponse.success(res, result, 'Purchase request status updated successfully');
  });

  // DELETE /api/v1/purchase/requests/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Purchase request deleted successfully');
  });
}
