import { Request, Response } from 'express';
import { ProductService } from '../services/product.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class ProductController {
  constructor(private service: ProductService = new ProductService()) {}

  // GET /api/v1/inventory/products
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Products retrieved successfully');
  });

  // GET /api/v1/inventory/products/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Product retrieved successfully');
  });

  // POST /api/v1/inventory/products
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Product created successfully');
  });

  // PUT /api/v1/inventory/products/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body, userId);
    return ApiResponse.success(res, result, 'Product updated successfully');
  });

  // DELETE /api/v1/inventory/products/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    await this.service.delete(organizationId, req.params.id, userId);
    return ApiResponse.success(res, null, 'Product deleted successfully');
  });
}
