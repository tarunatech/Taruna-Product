/**
 * Platform Event Subsystem Error Classes
 */

import { AppError } from '../../../common/errors/AppError';
import { HttpStatus } from '../../../common/constants/statusCodes';
import { StandardErrorCode } from '../../contracts/api/api.types';

export class EventValidationError extends AppError {
  constructor(message: string) {
    super(
      `Event validation failed: ${message}`,
      HttpStatus.BAD_REQUEST,
      StandardErrorCode.VALIDATION_ERROR,
      true
    );
  }
}

export class EventBusShutdownError extends AppError {
  constructor(message: string = 'Cannot publish or subscribe to a shut-down Event Bus.') {
    super(
      message,
      HttpStatus.SERVICE_UNAVAILABLE,
      StandardErrorCode.SERVICE_UNAVAILABLE,
      false
    );
  }
}
