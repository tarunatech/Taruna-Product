import { NextFunction, Request, Response } from 'express';
import { ApiResponse } from '../../../common/responses/apiResponse';
import { DashboardService } from '../services/dashboard.service';

export class DashboardController {
  constructor(private service: DashboardService = new DashboardService()) {}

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

      return ApiResponse.success(res, summary, 'Dashboard summary retrieved successfully');
    } catch (error) {
      next(error);
    }
  };
}
