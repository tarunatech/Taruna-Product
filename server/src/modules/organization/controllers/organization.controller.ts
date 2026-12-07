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
      const includeSuspendedOwnerOrgs = req.query?.includeSuspended === 'true';
      const result = await this.orgService.getUserOrganizations(userId, {
        includeSuspendedOwnerOrgs,
      });
      return ApiResponse.success(res, result, 'Organizations retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  getSubscriptionSummary = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.recoveryContext) {
        return ApiResponse.error(res, 'Organization owner recovery context is not established', 401);
      }
      const summary = await this.orgService.getOrganizationSubscriptionSummary(
        req.recoveryContext.organizationId
      );
      return ApiResponse.success(
        res,
        summary,
        'Organization subscription summary retrieved successfully'
      );
    } catch (error) {
      next(error);
    }
  };

  getSubscriptionHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.recoveryContext) {
        return ApiResponse.error(res, 'Organization owner recovery context is not established', 401);
      }
      const query = req.query as unknown as { page?: number; limit?: number };
      const result = await this.orgService.getOrganizationSubscriptionHistory(
        req.recoveryContext.organizationId,
        {
          page: query.page,
          limit: query.limit,
        }
      );
      return ApiResponse.list(
        res,
        result.items,
        result.meta,
        'Organization subscription history retrieved successfully'
      );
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
