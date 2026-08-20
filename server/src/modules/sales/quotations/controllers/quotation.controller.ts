import { Request, Response, NextFunction } from 'express';
import { QuotationService } from '../services/quotation.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';

export class QuotationController {
  constructor(private service: QuotationService = new QuotationService()) {}

  getAll = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.service.getAll(req.query as any);
      return ApiResponse.success(res, result, 'Quotations retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  getById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.service.getById(req.params.id);
      return ApiResponse.success(res, result, 'Quotation retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.userId;
      const result = await this.service.create(req.body, userId);
      return ApiResponse.created(res, result, 'Quotation created successfully');
    } catch (error) {
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.service.update(req.params.id, req.body);
      return ApiResponse.success(res, result, 'Quotation updated successfully');
    } catch (error) {
      next(error);
    }
  };

  delete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.service.delete(req.params.id);
      return ApiResponse.success(res, null, 'Quotation deleted successfully');
    } catch (error) {
      next(error);
    }
  };
}
