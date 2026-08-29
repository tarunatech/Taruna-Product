import { Request, Response } from 'express';
import { EmployeeService } from '../services/employee.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class EmployeeController {
  constructor(private service: EmployeeService = new EmployeeService()) {}

  // GET /api/v1/hr/employees
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Employees retrieved successfully');
  });

  // GET /api/v1/hr/employees/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Employee retrieved successfully');
  });

  // POST /api/v1/hr/employees
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.create(organizationId, req.body, userId);
    return ApiResponse.created(res, result, 'Employee created successfully');
  });

  // PUT /api/v1/hr/employees/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Employee updated successfully');
  });

  // PATCH /api/v1/hr/employees/:id/status
  updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.updateStatus(
      organizationId,
      req.params.id,
      req.body.status
    );
    return ApiResponse.success(res, result, 'Employee status updated successfully');
  });

  // DELETE /api/v1/hr/employees/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Employee deleted successfully');
  });
}
