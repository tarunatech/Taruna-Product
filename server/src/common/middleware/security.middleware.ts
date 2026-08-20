import { Request, Response, NextFunction } from 'express';
import { config } from '../../config';

/**
 * Basic HTTP Security & Request Hardening Middleware
 */
export const securityMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Prevent MIME type sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // Prevent clickjacking via iframes
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');

  // Modern XSS Protection disabling legacy buggy heuristics
  res.setHeader('X-XSS-Protection', '0');

  // Referrer policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  // HSTS in production
  if (config.app.isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  // Remove Express fingerprint
  res.removeHeader('X-Powered-By');

  next();
};
