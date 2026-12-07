import { Request, Response, NextFunction } from 'express';
import { RbacService } from '../services/rbac.service';
import { ApiResponse } from '../../../common/responses/apiResponse';

export class RoleController {
  constructor(private rbacService: RbacService = new RbacService()) {}

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.context!.organizationId;
      const result = await this.rbacService.createRole(orgId, req.body);
      return ApiResponse.created(res, result, 'Role created successfully');
    } catch (error) {
      next(error);
    }
  };

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.context!.organizationId;
      const result = await this.rbacService.listRoles(orgId);
      return ApiResponse.success(res, result, 'Roles retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  getById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.context!.organizationId;
      const result = await this.rbacService.getRole(req.params.id, orgId);
      return ApiResponse.success(res, result, 'Role details retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.context!.organizationId;
      const result = await this.rbacService.updateRole(
        req.params.id,
        orgId,
        req.body,
        req.context!.userId
      );
      return ApiResponse.success(res, result, 'Role updated successfully');
    } catch (error) {
      next(error);
    }
  };

  delete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.context!.organizationId;
      await this.rbacService.deleteRole(req.params.id, orgId);
      return ApiResponse.success(res, null, 'Role deleted successfully');
    } catch (error) {
      next(error);
    }
  };

  setPermissions = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const orgId = req.context!.organizationId;
      const result = await this.rbacService.setRolePermissions(
        req.params.id,
        orgId,
        req.body.permissions,
        req.context!.userId
      );
      return ApiResponse.success(res, result, 'Role permissions updated successfully');
    } catch (error) {
      next(error);
    }
  };
}
