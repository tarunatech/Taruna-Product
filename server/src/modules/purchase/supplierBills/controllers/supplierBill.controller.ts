import { Request, Response } from 'express';
import { SupplierBillService } from '../services/supplierBill.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class SupplierBillController {
  constructor(private service: SupplierBillService = new SupplierBillService()) {}

  // GET /api/v1/purchase/bills
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Supplier bills retrieved successfully');
  });

  // GET /api/v1/purchase/bills/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Supplier bill retrieved successfully');
  });

  // POST /api/v1/purchase/bills
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Supplier bill created successfully');
  });

  // PUT /api/v1/purchase/bills/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Supplier bill updated successfully');
  });

  // PATCH /api/v1/purchase/bills/:id/status
  updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.updateStatus(organizationId, req.params.id, req.body.status);
    return ApiResponse.success(res, result, 'Supplier bill status updated successfully');
  });

  // POST /api/v1/purchase/bills/:id/payment
  recordPayment = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.recordPayment(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Payment recorded successfully');
  });

  // DELETE /api/v1/purchase/bills/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Supplier bill deleted successfully');
  });
}
