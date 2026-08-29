import { Request, Response } from 'express';
import { HrExpenseService } from '../services/hrExpense.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class HrExpenseController {
  constructor(private service: HrExpenseService = new HrExpenseService()) {}

  // GET /api/v1/hr/expenses
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Expense claims retrieved successfully');
  });

  // GET /api/v1/hr/expenses/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Expense claim retrieved successfully');
  });

  // POST /api/v1/hr/expenses
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.create(organizationId, req.body);
    return ApiResponse.created(res, result, 'Expense claim submitted successfully');
  });

  // PUT /api/v1/hr/expenses/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Expense claim updated successfully');
  });

  // PATCH /api/v1/hr/expenses/:id/status
  updateStatus = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId, userId } = req.context!;
    const result = await this.service.updateStatus(organizationId, req.params.id, req.body, userId);
    return ApiResponse.success(res, result, 'Expense claim status updated successfully');
  });

  // DELETE /api/v1/hr/expenses/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Expense claim deleted successfully');
  });
}
