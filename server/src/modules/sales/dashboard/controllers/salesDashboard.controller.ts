import { NextFunction, Request, Response } from 'express';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { SalesDashboardService } from '../services/salesDashboard.service';

export class SalesDashboardController {
  constructor(private service: SalesDashboardService = new SalesDashboardService()) {}

  getSummary = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const context = req.context;
      const userId = req.auth?.userId || req.user?.userId;

      if (!userId || !context?.organizationId) {
        return ApiResponse.error(res, 'Authentication and organization context required', 400);
      }

      const summary = await this.service.getSummary({
        organizationId: context.organizationId,
        roleSlugs: context.roleSlugs,
        permissions: context.permissions,
      });

      return ApiResponse.success(res, summary, 'Sales dashboard summary retrieved successfully');
    } catch (error) {
      next(error);
    }
  };
}
