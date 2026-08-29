import { Request, Response } from 'express';
import { SupplierService } from '../services/supplier.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class SupplierController {
  constructor(private service: SupplierService = new SupplierService()) {}

  // GET /api/v1/purchase/suppliers
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Suppliers retrieved successfully');
  });

  // GET /api/v1/purchase/suppliers/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Supplier retrieved successfully');
  });

  // POST /api/v1/purchase/suppliers
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.create(organizationId, req.body);
    return ApiResponse.created(res, result, 'Supplier created successfully');
  });

  // PUT /api/v1/purchase/suppliers/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Supplier updated successfully');
  });

  // DELETE /api/v1/purchase/suppliers/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Supplier deleted successfully');
  });
}
