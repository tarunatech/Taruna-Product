import { Request, Response, NextFunction } from 'express';
import { OrganizationService } from '../services/organization.service';
import { ApiResponse } from '../../../common/responses/apiResponse';

export class OrganizationController {
  constructor(private orgService: OrganizationService = new OrganizationService()) {}

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.auth?.userId || req.user?.userId;
      if (!userId) {
        return ApiResponse.error(res, 'Authentication required', 401);
      }
      const result = await this.orgService.createOrganization(userId, req.body);
      return ApiResponse.created(res, result, 'Organization created successfully');
    } catch (error) {
      next(error);
    }
  };

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.auth?.userId || req.user?.userId;
      if (!userId) {
        return ApiResponse.error(res, 'Authentication required', 401);
      }
      const result = await this.orgService.getUserOrganizations(userId);
      return ApiResponse.success(res, result, 'Organizations retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  getCurrent = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.context) {
        return ApiResponse.error(res, 'Organization context is not established', 400);
      }
      const org = await this.orgService.getOrganizationById(
        req.context.organizationId,
        req.context.userId
      );
      return ApiResponse.success(
        res,
        {
          context: req.context,
          organization: org,
        },
        'Current organization context retrieved successfully'
      );
    } catch (error) {
      next(error);
    }
  };

  getById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.auth?.userId || req.user?.userId;
      if (!userId) {
        return ApiResponse.error(res, 'Authentication required', 401);
      }
      const org = await this.orgService.getOrganizationById(req.params.id, userId);
      return ApiResponse.success(res, org, 'Organization retrieved successfully');
    } catch (error) {
      next(error);
    }
  };
}
