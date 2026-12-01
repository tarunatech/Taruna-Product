import { Request, Response } from 'express';
import { TransferService } from '../services/transfer.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class TransferController {
  constructor(private service: TransferService = new TransferService()) {}

  // GET /api/v1/inventory/transfers
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Stock transfers retrieved successfully');
  });

  // GET /api/v1/inventory/transfers/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Stock transfer retrieved successfully');
  });

  // POST /api/v1/inventory/transfers
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Stock transfer created successfully');
  });

  // PATCH /api/v1/inventory/transfers/:id/send
  markInTransit = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.markInTransit(organizationId, req.params.id, userId);
    return ApiResponse.success(res, result, 'Stock transfer marked as in transit');
  });

  // PATCH /api/v1/inventory/transfers/:id/complete
  complete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.complete(organizationId, req.params.id, userId);
    return ApiResponse.success(res, result, 'Stock transfer completed and stock updated successfully');
  });

  // PATCH /api/v1/inventory/transfers/:id/cancel
  cancel = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.cancel(organizationId, req.params.id, userId);
    return ApiResponse.success(res, result, 'Stock transfer cancelled successfully');
  });
}
