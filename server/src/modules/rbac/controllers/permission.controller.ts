import { Request, Response, NextFunction } from 'express';
import { RbacService } from '../services/rbac.service';
import { ApiResponse } from '../../../common/responses/apiResponse';
import { getMemberWorkspaceEntitlements } from '../../../platform/subscriptions/subscriptionSummary.service';

export class PermissionController {
  constructor(private rbacService: RbacService = new RbacService()) {}

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await this.rbacService.listPermissions();
      return ApiResponse.success(res, result, 'Permissions catalog retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  getMyPermissions = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.auth?.userId || req.user?.userId;
      const orgId = req.context?.organizationId;

      if (!userId || !orgId) {
        return ApiResponse.error(res, 'Authentication and organization context required', 400);
      }

      const result = await this.rbacService.getUserEffectivePermissions(userId, orgId);
      return ApiResponse.success(res, result, 'Effective permissions retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  getMyEntitlements = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.auth?.userId || req.user?.userId;
      const orgId = req.context?.organizationId;

      if (!userId || !orgId) {
        return ApiResponse.error(res, 'Authentication and organization context required', 400);
      }

      const result = await getMemberWorkspaceEntitlements(orgId);
      return ApiResponse.success(res, result, 'Workspace entitlements retrieved successfully');
    } catch (error) {
      next(error);
    }
  };
}
