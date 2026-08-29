/**
 * Platform Module Error Classes
 */

import { AppError } from '../../../common/errors/AppError';
import { HttpStatus } from '../../../common/constants/statusCodes';
import { StandardErrorCode } from '../../contracts/api/api.types';

export class ModuleAlreadyRegisteredError extends AppError {
  constructor(moduleId: string) {
    super(
      `Module "${moduleId}" is already registered. Duplicate module registration is rejected.`,
      HttpStatus.CONFLICT,
      StandardErrorCode.CONFLICT,
      true
    );
  }
}

export class ModuleNotFoundError extends AppError {
  constructor(moduleId: string) {
    super(
      `Module "${moduleId}" was not found in the platform module registry.`,
      HttpStatus.NOT_FOUND,
      StandardErrorCode.RESOURCE_NOT_FOUND,
      true
    );
  }
}

export class ModuleValidationError extends AppError {
  constructor(message: string) {
    super(
      `Module validation failed: ${message}`,
      HttpStatus.BAD_REQUEST,
      StandardErrorCode.VALIDATION_ERROR,
      true
    );
  }
}

export class ModuleDependencyError extends AppError {
  constructor(dependentModuleId: string, missingDependencyId: string) {
    super(
      `Module "${dependentModuleId}" requires module "${missingDependencyId}", but "${missingDependencyId}" is not registered.`,
      HttpStatus.BAD_REQUEST,
      StandardErrorCode.BAD_REQUEST,
      true
    );
  }
}

export class ModuleCircularDependencyError extends AppError {
  constructor(cyclePath: string[]) {
    super(
      `Circular module dependency detected: ${cyclePath.join(' -> ')}`,
      HttpStatus.BAD_REQUEST,
      StandardErrorCode.BAD_REQUEST,
      true
    );
  }
}

export class ModuleInitializationError extends AppError {
  constructor(moduleId: string, cause?: Error | string) {
    const detail = cause instanceof Error ? cause.message : cause || 'Unknown initialization failure';
    super(
      `Failed to initialize module "${moduleId}": ${detail}`,
      HttpStatus.INTERNAL_SERVER_ERROR,
      StandardErrorCode.INTERNAL_SERVER_ERROR,
      false
    );
  }
}

export class ModuleShutdownError extends AppError {
  constructor(moduleId: string, cause?: Error | string) {
    const detail = cause instanceof Error ? cause.message : cause || 'Unknown shutdown failure';
    super(
      `Failed to gracefully shutdown module "${moduleId}": ${detail}`,
      HttpStatus.INTERNAL_SERVER_ERROR,
      StandardErrorCode.INTERNAL_SERVER_ERROR,
      false
    );
  }
}
