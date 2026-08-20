import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';

/**
 * Middleware that assigns or preserves a unique Request ID (X-Request-ID) for every incoming request
 */
export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const existingId = (req.headers['x-request-id'] || req.headers['X-Request-ID']) as string | undefined;

  // Use client provided request ID if valid string, else generate new UUID
  const requestId = existingId && existingId.trim().length > 0
    ? existingId.trim()
    : `req_${randomUUID()}`;

  req.id = requestId;
  res.setHeader('X-Request-ID', requestId);

  next();
};
