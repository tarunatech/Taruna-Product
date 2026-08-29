import { Request, Response } from 'express';
import { CRMCustomerService } from '../services/customer.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';

export class CRMCustomerController {
  constructor(private service: CRMCustomerService = new CRMCustomerService()) {}

  // GET /api/v1/crm/customers
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getAll(organizationId, req.query as any);
    return ApiResponse.success(res, result, 'CRM Customers retrieved successfully');
  });

  // GET /api/v1/crm/customers/:id
  getById = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.getById(organizationId, req.params.id);
    return ApiResponse.success(res, result, 'CRM Customer retrieved successfully');
  });

  // POST /api/v1/crm/customers
  create = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.create(organizationId, req.body);
    return ApiResponse.created(res, result, 'CRM Customer created successfully');
  });

  // PUT /api/v1/crm/customers/:id
  update = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const result = await this.service.update(organizationId, req.params.id, req.body);
    return ApiResponse.success(res, result, 'CRM Customer updated successfully');
  });

  // DELETE /api/v1/crm/customers/:id
  delete = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    await this.service.delete(organizationId, req.params.id);
    return ApiResponse.success(res, null, 'CRM Customer deleted successfully');
  });
}
