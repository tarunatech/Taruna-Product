import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../auth/tokens';
import { UnauthorizedError } from '../errors/HttpErrors';

/**
 * Authentication Middleware (requireAuth)
 * Validates the short-lived access JWT from the Authorization header
 * and attaches the authenticated identity to req.auth and req.user.
 */
export const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('No authentication token provided');
    }

    const token = authHeader.substring(7).trim();
    if (!token) {
      throw new UnauthorizedError('No authentication token provided');
    }

    const decoded = verifyAccessToken(token);
    req.auth = {
      userId: decoded.sub,
      email: decoded.email,
      platformRole: decoded.platformRole,
    };
    req.user = {
      userId: decoded.sub,
      email: decoded.email,
      platformRole: decoded.platformRole,
      role: decoded.platformRole,
    };

    next();
  } catch (error: any) {
    if (
      error.name === 'JsonWebTokenError' ||
      error.name === 'TokenExpiredError' ||
      error.message === 'Invalid token type'
    ) {
      next(new UnauthorizedError('Invalid or expired authentication token'));
    } else {
      next(error);
    }
  }
};

// Backwards compatibility alias
export const authenticate = requireAuth;
