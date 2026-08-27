import { Request, Response } from 'express';
import { CategoryService } from '../services/category.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class CategoryController {
  constructor(private service: CategoryService = new CategoryService()) {}

  // GET /api/v1/inventory/categories
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Categories retrieved successfully');
  });

  // GET /api/v1/inventory/categories/tree
  getTree = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getTree(organizationId);
    return ApiResponse.success(res, result, 'Category tree retrieved successfully');
  });

  // GET /api/v1/inventory/categories/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Category retrieved successfully');
  });

  // POST /api/v1/inventory/categories
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Category created successfully');
  });

  // PUT /api/v1/inventory/categories/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body, userId);
    return ApiResponse.success(res, result, 'Category updated successfully');
  });

  // DELETE /api/v1/inventory/categories/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    await this.service.delete(organizationId, req.params.id, userId);
    return ApiResponse.success(res, null, 'Category deleted successfully');
  });
}
