import { Request, Response, NextFunction, RequestHandler } from 'express';

/**
 * Wraps an async route handler or middleware to catch any rejected promises and forward them to NextFunction
 */
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
): RequestHandler => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
