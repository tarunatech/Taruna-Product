import { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/AppError';
import { ApiResponse } from '../responses/apiResponse';
import { logger } from '../utils/logger';
import { env } from '../../config/env';

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (err instanceof AppError) {
    if (!err.isOperational) {
      logger.error(`[Non-Operational Error] ${err.message}`, err.stack);
    }
    return ApiResponse.error(res, err.message, err.statusCode, err.errors);
  }

  // Unhandled / Internal Server Error
  logger.error(`[Unhandled Error] ${err.message}`, err.stack);

  const message = env.NODE_ENV === 'production' 
    ? 'An unexpected error occurred. Please try again later.' 
    : err.message;

  return ApiResponse.error(res, message, 500);
};
