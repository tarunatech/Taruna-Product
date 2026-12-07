import { Request, Response, NextFunction } from 'express';
import { RbacService } from '../../modules/rbac/services/rbac.service';
import { RbacRepository } from '../../modules/rbac/repositories/rbac.repository';
import { UnauthorizedError, ForbiddenError, BadRequestError } from '../errors/HttpErrors';

const rbacService = new RbacService();
const rbacRepo = new RbacRepository();

const resolveTenantAuthorization = async (
  userId: string,
  organizationId: string,
  context: NonNullable<Request['context']>
): Promise<{ roleSlugs: string[]; effectivePermissions: string[] }> => {
  let roleSlugs = context.roleSlugs;
  if (!Array.isArray(roleSlugs)) {
    const userRoles = await rbacRepo.getUserRoles(userId, organizationId);
    roleSlugs = userRoles.map((r) => r.slug);
    context.roleSlugs = roleSlugs;
    context.roleName = userRoles.map((r) => r.name).join(', ') || 'Member';
  }

  let effectivePermissions = context.permissions;
  if (!Array.isArray(effectivePermissions)) {
    effectivePermissions = await rbacService.getEffectivePermissions(userId, organizationId);
    context.permissions = effectivePermissions;
  }

  return { roleSlugs, effectivePermissions };
};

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

      // 1. Resolve organization-scoped roles (by slug) & permissions for the active tenant
      const { roleSlugs, effectivePermissions } = await resolveTenantAuthorization(
        userId,
        organizationId,
        context
      );
      const isOwner = roleSlugs.some((slug) => slug === 'owner');

      // System Owners (role.slug === 'owner') automatically have full tenant access
      if (isOwner) {
        if (effectivePermissions.length === 0) {
          context.permissions = await rbacService.getEffectivePermissions(userId, organizationId);
        }
        return next();
      }

      // 2. Evaluate required permissions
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
      const { roleSlugs, effectivePermissions } = await resolveTenantAuthorization(
        userId,
        organizationId,
        context
      );

      if (roleSlugs.some((slug) => slug === 'owner')) {
        return next();
      }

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
