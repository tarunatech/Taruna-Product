import { Request, Response, NextFunction } from 'express';

// Example module-specific middleware for logging or special header checking
export const featureAuditMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Can attach custom metadata or perform audit logging
  next();
};
