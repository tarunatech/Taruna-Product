import { Request, Response } from 'express';
import { PurchaseOrderService } from '../services/purchaseOrder.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class PurchaseOrderController {
  constructor(private service: PurchaseOrderService = new PurchaseOrderService()) {}

  // GET /api/v1/purchase/orders
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Purchase orders retrieved successfully');
  });

  // GET /api/v1/purchase/orders/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Purchase order retrieved successfully');
  });

  // POST /api/v1/purchase/orders
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Purchase order created successfully');
  });

  // PUT /api/v1/purchase/orders/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Purchase order updated successfully');
  });

  // PATCH /api/v1/purchase/orders/:id/status
  updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.updateStatus(organizationId, req.params.id, req.body.status);
    return ApiResponse.success(res, result, 'Purchase order status updated successfully');
  });

  // DELETE /api/v1/purchase/orders/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Purchase order deleted successfully');
  });
}
