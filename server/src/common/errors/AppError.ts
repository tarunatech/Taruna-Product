import { HttpStatusCode, HttpStatus } from '../constants/statusCodes';
import { StandardErrorCode, ApiFieldError } from '../../platform/contracts/api/api.types';

export class AppError extends Error {
  public readonly statusCode: HttpStatusCode;
  public readonly code: string;
  public readonly isOperational: boolean;
  public readonly details?: ApiFieldError[] | null;

  constructor(
    message: string,
    statusCode: HttpStatusCode = HttpStatus.INTERNAL_SERVER_ERROR,
    code: string = StandardErrorCode.INTERNAL_SERVER_ERROR,
    isOperational: boolean = true,
    details?: ApiFieldError[] | null
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    this.details = details || null;

    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}
