import { Request, Response } from 'express';
import { StockService } from '../services/stock.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class StockController {
  constructor(private service: StockService = new StockService()) {}

  // GET /api/v1/inventory/stock
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Stock ledger retrieved successfully');
  });

  // GET /api/v1/inventory/stock/low-stock
  getLowStock = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getLowStock(organizationId);
    return ApiResponse.success(res, result, 'Low stock alerts retrieved successfully');
  });

  // GET /api/v1/inventory/stock/product/:productId
  getByProductId = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getByProductId(organizationId, req.params.productId);
    return ApiResponse.success(res, result, 'Product stock levels retrieved successfully');
  });

  // GET /api/v1/inventory/stock/warehouse/:warehouseId
  getByWarehouseId = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getByWarehouseId(organizationId, req.params.warehouseId);
    return ApiResponse.success(res, result, 'Warehouse stock levels retrieved successfully');
  });
}
