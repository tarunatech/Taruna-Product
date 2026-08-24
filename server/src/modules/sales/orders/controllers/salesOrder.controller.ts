import { Request, Response } from 'express';
import { SalesOrderService } from '../services/salesOrder.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class SalesOrderController {
  constructor(private service: SalesOrderService = new SalesOrderService()) {}

  // GET /api/v1/sales/orders
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Sales orders retrieved successfully');
  });

  // GET /api/v1/sales/orders/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Sales order retrieved successfully');
  });

  // POST /api/v1/sales/orders
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Sales order created successfully');
  });

  // POST /api/v1/sales/orders/from-quotation
  createFromQuotation = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.createFromQuotation(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Sales order generated from quotation successfully');
  });

  // PUT /api/v1/sales/orders/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Sales order updated successfully');
  });

  // PATCH /api/v1/sales/orders/:id/status
  updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.updateStatus(
      organizationId,
      req.params.id,
      req.body.status
    );
    return ApiResponse.success(res, result, 'Sales order status updated successfully');
  });

  // DELETE /api/v1/sales/orders/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Sales order deleted successfully');
  });
}
