import { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../../database/db';
import { organizations } from '../../database/schema';
import { AuthRepository } from '../../modules/auth/repositories/auth.repository';
import { RbacRepository } from '../../modules/rbac/repositories/rbac.repository';
import { BadRequestError, ForbiddenError, UnauthorizedError } from '../errors/HttpErrors';
import { OrganizationRecoveryContext } from '../../platform/contracts/organization/organization.types';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const authRepo = new AuthRepository();
const rbacRepo = new RbacRepository();

/**
 * Authorizes a Tenant Owner to access organization-scoped recovery/subscription read endpoints
 * even when the organization or its subscription is suspended, expired, cancelled, or missing,
 * without establishing `req.context` or weakening `requireOrganization`.
 */
export const requireOrganizationOwnerRecovery = (paramName: string = 'organizationId') => {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const userId = req.auth?.userId || req.user?.userId;
      if (!userId || !UUID_REGEX.test(userId)) {
        throw new UnauthorizedError(
          'Authentication required before resolving organization recovery context'
        );
      }

      const user = await authRepo.findById(userId);
      if (!user || user.status !== 'ACTIVE') {
        throw new UnauthorizedError('Authenticated user account is missing or inactive');
      }

      const rawOrgId = req.params?.[paramName];
      if (!rawOrgId || typeof rawOrgId !== 'string' || !UUID_REGEX.test(rawOrgId.trim())) {
        throw new BadRequestError(`Valid ${paramName} path parameter is required`);
      }

      const cleanOrgId = rawOrgId.trim();

      // Enforces ACTIVE membership in cleanOrgId and roles.organizationId = cleanOrgId
      const userRoles = await rbacRepo.getUserRoles(user.id, cleanOrgId);
      const isOwner = userRoles.some((role) => role.slug === 'owner');
      if (!isOwner) {
        throw new ForbiddenError(
          'Access denied: Tenant Owner role with active membership in this organization is required'
        );
      }

      const [org] = await db
        .select({
          id: organizations.id,
          name: organizations.name,
          slug: organizations.slug,
          status: organizations.status,
        })
        .from(organizations)
        .where(eq(organizations.id, cleanOrgId))
        .limit(1);

      if (!org) {
        throw new ForbiddenError(
          'Access denied: Tenant Owner role with active membership in this organization is required'
        );
      }

      const recoveryContext: OrganizationRecoveryContext = {
        organizationId: org.id,
        organizationSlug: org.slug,
        organizationName: org.name,
        organizationStatus: org.status,
        userId: user.id,
        userEmail: user.email,
        roleSlugs: userRoles.map((role) => role.slug),
        isOwner: true,
      };

      req.recoveryContext = recoveryContext;
      next();
    } catch (error) {
      next(error);
    }
  };
};
