import { Request, Response, NextFunction } from 'express';
import { RbacService } from '../services/rbac.service';
import { ApiResponse } from '../../../common/responses/apiResponse';

export class MemberController {
  constructor(private rbacService: RbacService = new RbacService()) {}

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.context!.organizationId;
      const result = await this.rbacService.listMembers(orgId);
      return ApiResponse.success(res, result, 'Organization members retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  getById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.context!.organizationId;
      const result = await this.rbacService.getMember(req.params.membershipId, orgId);
      return ApiResponse.success(res, result, 'Member details retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  assignRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.context!.organizationId;
      const result = await this.rbacService.assignRoleToMember(
        req.params.membershipId,
        req.body.roleId,
        orgId,
        req.context!.userId
      );
      return ApiResponse.success(res, result, 'Role assigned to member successfully');
    } catch (error) {
      next(error);
    }
  };

  removeRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.context!.organizationId;
      const result = await this.rbacService.removeRoleFromMember(
        req.params.membershipId,
        req.params.roleId,
        orgId,
        req.context!.userId
      );
      return ApiResponse.success(res, result, 'Role removed from member successfully');
    } catch (error) {
      next(error);
    }
  };
}
