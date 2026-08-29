import { Request, Response } from 'express';
import { CustomerService } from '../services/customer.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class CustomerController {
  constructor(private service: CustomerService = new CustomerService()) {}

  // GET /api/v1/sales/customers
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'Customers retrieved successfully');
  });

  // GET /api/v1/sales/customers/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'Customer retrieved successfully');
  });

  // POST /api/v1/sales/customers
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.create(organizationId, req.body);
    return ApiResponse.created(res, result, 'Customer created successfully');
  });

  // PUT /api/v1/sales/customers/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'Customer updated successfully');
  });

  // DELETE /api/v1/sales/customers/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'Customer deleted successfully');
  });
}

