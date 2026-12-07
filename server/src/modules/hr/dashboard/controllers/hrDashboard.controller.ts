import { NextFunction, Request, Response } from 'express';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { HrDashboardService } from '../services/hrDashboard.service';

export class HrDashboardController {
  constructor(private service: HrDashboardService = new HrDashboardService()) {}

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

      return ApiResponse.success(res, summary, 'HR dashboard summary retrieved successfully');
    } catch (error) {
      next(error);
    }
  };
}
