import { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/AppError';
import { mapDatabaseError } from '../errors/databaseErrorMapper';
import { ApiResponse } from '../responses/apiResponse';
import { logger } from '../utils/logger';
import { config } from '../../config';
import { StandardErrorCode } from '../../platform/contracts/api/api.types';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  // 1. Check if error is a known PostgreSQL database error
  const mappedDbError = mapDatabaseError(err);
  const effectiveError = mappedDbError || err;

  // 2. Handle known AppError instances
  if (effectiveError instanceof AppError) {
    if (!effectiveError.isOperational) {
      logger.error(`[Non-Operational Error] ${effectiveError.message}`, {
        code: effectiveError.code,
        path: req.originalUrl,
        method: req.method,
        requestId: req.id,
        stack: effectiveError.stack,
      });
    }

    return ApiResponse.error(
      res,
      effectiveError.message,
      effectiveError.statusCode,
      effectiveError.code,
      effectiveError.details
    );
  }

  // 3. Unhandled runtime errors
  logger.error(`[Unhandled Error] ${effectiveError?.message || 'Unknown Error'}`, {
    path: req.originalUrl,
    method: req.method,
    requestId: req.id,
    stack: effectiveError?.stack,
  });

  const message = config.app.isProduction
    ? 'An unexpected internal server error occurred. Please try again later.'
    : effectiveError?.message || 'Internal Server Error';

  return ApiResponse.error(
    res,
    message,
    500,
    StandardErrorCode.INTERNAL_SERVER_ERROR,
    null
  );
};
