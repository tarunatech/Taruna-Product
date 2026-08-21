import { Request, Response, NextFunction } from 'express';
import { RbacService } from '../../modules/rbac/services/rbac.service';
import { RbacRepository } from '../../modules/rbac/repositories/rbac.repository';
import { UnauthorizedError, ForbiddenError, BadRequestError } from '../errors/HttpErrors';

const rbacService = new RbacService();
const rbacRepo = new RbacRepository();

/**
 * Authorization Middleware (requirePermission)
 *
 * Verifies that the authenticated user possesses the required permission(s)
 * within the active organization context.
 *
 * Request Flow:
 * requireAuth -> requireOrganization -> requirePermission('sales.order.create') -> Controller
 */
export const requirePermission = (requiredPermission: string | string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.auth?.userId || req.user?.userId;
      const context = req.context;

      if (!userId) {
        throw new UnauthorizedError('Authentication required before authorization check');
      }

      if (!context || !context.organizationId) {
        throw new BadRequestError(
          'Organization context required. Ensure requireOrganization is called before requirePermission.'
        );
      }

      const organizationId = context.organizationId;

      // 1. Resolve user roles & permissions for the active tenant
      const userRoles = await rbacRepo.getUserRoleNames(userId, organizationId);
      const isOwner = userRoles.some((r) => r.toLowerCase() === 'owner');

      // Owners automatically have full platform access
      if (isOwner) {
        if (!context.permissions || context.permissions.length === 0) {
          context.permissions = await rbacService.getEffectivePermissions(userId, organizationId);
        }
        context.roleName = userRoles.join(', ') || 'Owner';
        return next();
      }

      // 2. Resolve effective permissions
      const effectivePermissions =
        context.permissions && context.permissions.length > 0
          ? context.permissions
          : await rbacService.getEffectivePermissions(userId, organizationId);

      context.permissions = effectivePermissions;
      context.roleName = userRoles.join(', ') || 'Member';

      // 3. Evaluate required permissions
      const permsToCheck = Array.isArray(requiredPermission)
        ? requiredPermission
        : [requiredPermission];

      const hasAllRequired = permsToCheck.every((p) => effectivePermissions.includes(p));

      if (!hasAllRequired) {
        throw new ForbiddenError('You do not have permission to perform this action');
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

/**
 * Require any of the specified permissions
 */
export const requireAnyPermission = (permissions: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.auth?.userId || req.user?.userId;
      const context = req.context;

      if (!userId || !context || !context.organizationId) {
        throw new UnauthorizedError('Authentication and organization context required');
      }

      const organizationId = context.organizationId;
      const userRoles = await rbacRepo.getUserRoleNames(userId, organizationId);
      if (userRoles.some((r) => r.toLowerCase() === 'owner')) {
        return next();
      }

      const effectivePermissions = await rbacService.getEffectivePermissions(userId, organizationId);
      context.permissions = effectivePermissions;

      const hasAny = permissions.some((p) => effectivePermissions.includes(p));
      if (!hasAny) {
        throw new ForbiddenError('You do not have permission to perform this action');
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};
