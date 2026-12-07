import { Request, Response, NextFunction } from 'express';
import { AuthRepository } from '../../modules/auth/repositories/auth.repository';
import { PlatformRole } from '../../database/schema';
import { UnauthorizedError, ForbiddenError } from '../errors/HttpErrors';

const authRepo = new AuthRepository();
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Global Platform Role Authorization Middleware (requirePlatformRole)
 *
 * Enforces SaaS platform-wide role checks independently of tenant organization RBAC.
 * - Requires prior authentication via requireAuth (`req.auth.userId`).
 * - Always reloads authoritative `users.platform_role` and `users.status` from the database
 *   so stale access tokens cannot retain elevated privileges after demotion or suspension.
 * - Never infers platform authority from tenant Owner/Admin roles or X-Organization-ID.
 */
export const requirePlatformRole = (...requiredRoles: PlatformRole[]) => {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const userId = req.auth?.userId || req.user?.userId;
      const email = req.auth?.email || req.user?.email || '';

      if (!userId || !UUID_REGEX.test(userId)) {
        throw new UnauthorizedError('Authentication required to access platform administration');
      }

      const user = await authRepo.findById(userId);
      if (!user || user.status !== 'ACTIVE') {
        throw new UnauthorizedError('Invalid or inactive user account');
      }

      // Synchronize trusted server-side request identity from authoritative DB record
      req.auth = {
        userId: user.id,
        email: user.email || email,
        platformRole: user.platformRole,
      };
      req.user = {
        userId: user.id,
        email: user.email || email,
        platformRole: user.platformRole,
        role: user.platformRole,
      };

      if (!requiredRoles.includes(user.platformRole)) {
        throw new ForbiddenError('Global platform administrator privileges required');
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};
