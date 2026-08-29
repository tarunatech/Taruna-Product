import { Request, Response } from 'express';
import { WarehouseService } from '../services/warehouse.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class WarehouseController {
  constructor(private service: WarehouseService = new WarehouseService()) {}

  // GET /api/v1/inventory/warehouses
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Warehouses retrieved successfully');
  });

  // GET /api/v1/inventory/warehouses/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Warehouse retrieved successfully');
  });

  // POST /api/v1/inventory/warehouses
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Warehouse created successfully');
  });

  // PUT /api/v1/inventory/warehouses/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body, userId);
    return ApiResponse.success(res, result, 'Warehouse updated successfully');
  });

  // PATCH /api/v1/inventory/warehouses/:id/default
  setDefault = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.setDefault(organizationId, req.params.id, userId);
    return ApiResponse.success(res, result, 'Warehouse set as default successfully');
  });

  // DELETE /api/v1/inventory/warehouses/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    await this.service.delete(organizationId, req.params.id, userId);
    return ApiResponse.success(res, null, 'Warehouse deleted successfully');
  });
}
