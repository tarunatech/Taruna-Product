import { AppError } from './AppError';
import { HttpStatus } from '../constants/statusCodes';

export class BadRequestError extends AppError {
  constructor(message: string = 'Bad request', errors?: Array<{ field?: string; message: string }>) {
    super(message, HttpStatus.BAD_REQUEST, true, errors);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized') {
    super(message, HttpStatus.UNAUTHORIZED);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden') {
    super(message, HttpStatus.FORBIDDEN);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Resource not found') {
    super(message, HttpStatus.NOT_FOUND);
  }
}

export class ConflictError extends AppError {
  constructor(message: string = 'Resource conflict') {
    super(message, HttpStatus.CONFLICT);
  }
}

export class ValidationError extends AppError {
  constructor(errors: Array<{ field?: string; message: string }>, message: string = 'Validation failed') {
    super(message, HttpStatus.UNPROCESSABLE_ENTITY, true, errors);
  }
}
