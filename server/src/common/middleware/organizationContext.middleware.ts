import { Request, Response, NextFunction } from 'express';
import { eq, and } from 'drizzle-orm';
import { db } from '../../database/db';
import { organizations, organizationMemberships } from '../../database/schema';
import { UnauthorizedError, ForbiddenError, BadRequestError } from '../errors/HttpErrors';
import { OrganizationContext } from '../../platform/contracts/organization/organization.types';
import { RbacRepository } from '../../modules/rbac/repositories/rbac.repository';

const rbacRepo = new RbacRepository();

/**
 * Organization Context Middleware (requireOrganization)
 *
 * Enforces tenant isolation by verifying that the authenticated user
 * is an ACTIVE member of the requested organization before allowing the request to proceed.
 * Resolves organization roles and effective permissions for the tenant context.
 */
export const requireOrganization = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.auth?.userId || req.user?.userId;
    const userEmail = req.auth?.email || req.user?.email || '';

    if (!userId) {
      throw new UnauthorizedError('Authentication required before resolving organization context');
    }

    // 1. Extract organization ID from header, param, or query
    const headerOrgId = req.headers['x-organization-id'] as string | undefined;
    const paramOrgId = req.params?.organizationId;
    const queryOrgId = req.query?.organizationId as string | undefined;

    const organizationId = headerOrgId || paramOrgId || queryOrgId;

    if (!organizationId || typeof organizationId !== 'string' || organizationId.trim() === '') {
      throw new BadRequestError('Organization context required. Please provide X-Organization-ID header.');
    }

    const cleanOrgId = organizationId.trim();

    // 2. Query organization membership
    const [membership] = await db
      .select()
      .from(organizationMemberships)
      .where(
        and(
          eq(organizationMemberships.organizationId, cleanOrgId),
          eq(organizationMemberships.userId, userId)
        )
      )
      .limit(1);

    if (!membership) {
      throw new ForbiddenError('Access denied: You are not a member of this organization');
    }

    if (membership.status !== 'ACTIVE') {
      throw new ForbiddenError(`Access denied: Organization membership is ${membership.status.toLowerCase()}`);
    }

    // 3. Verify organization status
    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, cleanOrgId))
      .limit(1);

    if (!org) {
      throw new ForbiddenError('Access denied: Organization does not exist');
    }

    if (org.status !== 'ACTIVE') {
      throw new ForbiddenError('Access denied: Organization is currently suspended');
    }

    // 4. Resolve active roles and effective permissions for this tenant
    const [userRoles, permissions] = await Promise.all([
      rbacRepo.getUserRoles(userId, cleanOrgId),
      rbacRepo.getEffectivePermissions(userId, cleanOrgId),
    ]);

    // 5. Attach resolved tenant context
    const context: OrganizationContext = {
      organizationId: org.id,
      organizationSlug: org.slug,
      userId,
      userEmail,
      roleId: '',
      roleName: userRoles.map((r) => r.name).join(', ') || 'Member',
      roleSlugs: userRoles.map((r) => r.slug),
      permissions: permissions,
    };

    req.context = context;
    next();
  } catch (error) {
    next(error);
  }
};
