import { Request, Response } from 'express';
import { AdjustmentService } from '../services/adjustment.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class AdjustmentController {
  constructor(private service: AdjustmentService = new AdjustmentService()) {}

  // GET /api/v1/inventory/adjustments
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Stock adjustments retrieved successfully');
  });

  // GET /api/v1/inventory/adjustments/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Stock adjustment retrieved successfully');
  });

  // POST /api/v1/inventory/adjustments
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Stock adjustment created successfully');
  });

  // PATCH /api/v1/inventory/adjustments/:id/apply
  apply = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.apply(organizationId, req.params.id, userId);
    return ApiResponse.success(res, result, 'Stock adjustment applied to inventory successfully');
  });

  // PATCH /api/v1/inventory/adjustments/:id/cancel
  cancel = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.cancel(organizationId, req.params.id, userId);
    return ApiResponse.success(res, result, 'Stock adjustment cancelled successfully');
  });
}
