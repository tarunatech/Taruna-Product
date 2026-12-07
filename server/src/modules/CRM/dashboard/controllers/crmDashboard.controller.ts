import { Request, Response } from 'express';
import { CRMDashboardService } from '../services/crmDashboard.service';
import { ApiResponse } from '../../../../common/responses/apiResponse';
import { asyncHandler } from '../../../../common/utils/asyncHandler';
import { CrmDashboardQueryDto } from '../validators/crmDashboard.validator';

export class CRMDashboardController {
  constructor(private service: CRMDashboardService = new CRMDashboardService()) {}

  // GET /api/v1/crm/dashboard
  getMetrics = asyncHandler(async (req: Request, res: Response) => {
    const { organizationId } = req.context!;
    const query = (req.query || {}) as Partial<CrmDashboardQueryDto>;
    const metrics = await this.service.getMetrics(organizationId, {
      period: query.period || 'all',
    });
    return ApiResponse.success(res, metrics, 'CRM dashboard metrics retrieved successfully');
  });

  getSummary = this.getMetrics;
}

