import { Request, Response } from 'express';
import { DepartmentService } from '../services/department.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class DepartmentController {
  constructor(private service: DepartmentService = new DepartmentService()) {}

  // GET /api/v1/hr/departments
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Departments retrieved successfully');
  });

  // GET /api/v1/hr/departments/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Department retrieved successfully');
  });

  // POST /api/v1/hr/departments
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.create(organizationId, req.body);
    return ApiResponse.created(res, result, 'Department created successfully');
  });

  // PUT /api/v1/hr/departments/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Department updated successfully');
  });

  // DELETE /api/v1/hr/departments/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Department deleted successfully');
  });
}
