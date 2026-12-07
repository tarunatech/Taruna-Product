import { AppError } from './AppError';
import { HttpStatus } from '../constants/statusCodes';
import { StandardErrorCode, ApiFieldError } from '../../platform/contracts/api/api.types';

export class BadRequestError extends AppError {
  constructor(message: string = 'Bad request', details?: ApiFieldError[]) {
    super(message, HttpStatus.BAD_REQUEST, StandardErrorCode.BAD_REQUEST, true, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Authentication required') {
    super(message, HttpStatus.UNAUTHORIZED, StandardErrorCode.UNAUTHORIZED, true);
  }
}

export class ForbiddenError extends AppError {
  constructor(
    message: string = 'Access denied: insufficient permissions',
    code: string = StandardErrorCode.FORBIDDEN
  ) {
    super(message, HttpStatus.FORBIDDEN, code, true);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Requested resource was not found') {
    super(message, HttpStatus.NOT_FOUND, StandardErrorCode.RESOURCE_NOT_FOUND, true);
  }
}

export class ConflictError extends AppError {
  constructor(message: string = 'Resource conflict or duplicate record') {
    super(message, HttpStatus.CONFLICT, StandardErrorCode.CONFLICT, true);
  }
}

export class ValidationError extends AppError {
  constructor(details: ApiFieldError[], message: string = 'Validation failed for request') {
    super(message, HttpStatus.UNPROCESSABLE_ENTITY, StandardErrorCode.VALIDATION_ERROR, true, details);
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = 'Too many requests, please try again later') {
    super(message, HttpStatus.TOO_MANY_REQUESTS, StandardErrorCode.RATE_LIMIT_EXCEEDED, true);
  }
}

export class InternalServerError extends AppError {
  constructor(
    message: string = 'An unexpected internal server error occurred',
    code: string = StandardErrorCode.INTERNAL_SERVER_ERROR
  ) {
    super(message, HttpStatus.INTERNAL_SERVER_ERROR, code, false);
  }
}

export class SubscriptionIntegrityError extends AppError {
  constructor(message: string = 'Organization subscription state failed integrity verification') {
    super(
      message,
      HttpStatus.INTERNAL_SERVER_ERROR,
      StandardErrorCode.SUBSCRIPTION_INTEGRITY_ERROR,
      false
    );
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message: string = 'Service temporarily unavailable') {
    super(message, HttpStatus.SERVICE_UNAVAILABLE, StandardErrorCode.SERVICE_UNAVAILABLE, true);
  }
}
