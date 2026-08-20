import { Request, Response, NextFunction } from 'express';
import { CustomerService } from '../services/customer.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';

export class CustomerController {
  constructor(private service: CustomerService = new CustomerService()) {}

  // GET /api/v1/sales/customers
  getAll = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.service.getAll(req.query as any);
      return ApiResponse.success(res, result, 'Customers retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  // GET /api/v1/sales/customers/:id
  getById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.service.getById(req.params.id);
      return ApiResponse.success(res, result, 'Customer retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  // POST /api/v1/sales/customers
  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.service.create(req.body);
      return ApiResponse.created(res, result, 'Customer created successfully');
    } catch (error) {
      next(error);
    }
  };

  // PUT /api/v1/sales/customers/:id
  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.service.update(req.params.id, req.body);
      return ApiResponse.success(res, result, 'Customer updated successfully');
    } catch (error) {
      next(error);
    }
  };

  // DELETE /api/v1/sales/customers/:id
  delete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.service.delete(req.params.id);
      return ApiResponse.success(res, null, 'Customer deleted successfully');
    } catch (error) {
      next(error);
    }
  };
}
