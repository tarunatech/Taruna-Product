import { Request, Response } from 'express';
import { ReceiptService } from '../services/receipt.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class ReceiptController {
  constructor(private service: ReceiptService = new ReceiptService()) {}

  // GET /api/v1/purchase/receipts
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Receipts retrieved successfully');
  });

  // GET /api/v1/purchase/receipts/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Receipt retrieved successfully');
  });

  // POST /api/v1/purchase/receipts
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Receipt created successfully');
  });

  // PUT /api/v1/purchase/receipts/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Receipt updated successfully');
  });

  // PATCH /api/v1/purchase/receipts/:id/status
  updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.updateStatus(organizationId, req.params.id, req.body.status);
    return ApiResponse.success(res, result, 'Receipt status updated successfully');
  });

  // DELETE /api/v1/purchase/receipts/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Receipt deleted successfully');
  });
}
