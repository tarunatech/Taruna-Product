import { AppError } from './AppError';
import { ConflictError, BadRequestError } from './HttpErrors';

/**
 * Maps raw PostgreSQL driver error codes to user-safe AppError subclasses
 */
export const mapDatabaseError = (err: any): AppError | null => {
  if (!err || typeof err !== 'object') {
    return null;
  }

  const code = err.code;

  switch (code) {
    // Unique violation (e.g. duplicate email, unique order number)
    case '23505': {
      const detail = err.detail || 'Duplicate key value violates unique constraint';
      return new ConflictError(detail);
    }

    // Foreign key violation (e.g. referencing non-existent parent ID)
    case '23503': {
      const detail = err.detail || 'Referenced foreign entity does not exist';
      return new BadRequestError(detail);
    }

    // Not-null constraint violation
    case '23502': {
      const column = err.column ? `Field '${err.column}'` : 'A required field';
      return new BadRequestError(`${column} cannot be null`);
    }

    // Invalid text representation / Invalid UUID syntax
    case '22P02': {
      return new BadRequestError('Invalid input syntax or malformed UUID parameter');
    }

    default:
      return null;
  }
};
