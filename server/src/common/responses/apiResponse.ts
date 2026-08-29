import { Response } from 'express';
import { HttpStatusCode, HttpStatus } from '../constants/statusCodes';
import { ResponseMessages } from '../constants/messages';
import {
  ApiSuccessResponse,
  ApiListResponse,
  ApiErrorResponse,
  PaginationMeta,
  ApiFieldError,
  StandardErrorCode,
} from '../../platform/contracts/api/api.types';

export class ApiResponse {
  /**
   * Send a standard successful response for a single resource or mutation
   */
  static success<T>(
    res: Response,
    data: T,
    message: string = ResponseMessages.SUCCESS,
    statusCode: HttpStatusCode = HttpStatus.OK,
    meta: PaginationMeta | null = null
  ): Response<ApiSuccessResponse<T>> {
    const payload: ApiSuccessResponse<T> = {
      success: true,
      statusCode,
      message,
      data,
      meta,
      timestamp: new Date().toISOString(),
    };
    return res.status(statusCode).json(payload);
  }

  /**
   * Send a standard 201 Created response
   */
  static created<T>(
    res: Response,
    data: T,
    message: string = ResponseMessages.CREATED
  ): Response<ApiSuccessResponse<T>> {
    return this.success(res, data, message, HttpStatus.CREATED);
  }

  /**
   * Send a standard paginated list response
   */
  static list<T>(
    res: Response,
    data: T[],
    meta: PaginationMeta,
    message: string = ResponseMessages.SUCCESS,
    statusCode: HttpStatusCode = HttpStatus.OK
  ): Response<ApiListResponse<T>> {
    const payload: ApiListResponse<T> = {
      success: true,
      statusCode,
      message,
      data,
      meta,
      timestamp: new Date().toISOString(),
    };
    return res.status(statusCode).json(payload);
  }

  /**
   * Send a 204 No Content response
   */
  static noContent(res: Response): Response {
    return res.status(HttpStatus.NO_CONTENT).send();
  }

  /**
   * Send a standard error response adhering strictly to Phase 0 contracts
   */
  static error(
    res: Response,
    message: string = ResponseMessages.INTERNAL_ERROR,
    statusCode: HttpStatusCode = HttpStatus.INTERNAL_SERVER_ERROR,
    code: string = StandardErrorCode.INTERNAL_SERVER_ERROR,
    details: ApiFieldError[] | null = null
  ): Response<ApiErrorResponse> {
    const payload: ApiErrorResponse = {
      success: false,
      statusCode,
      message,
      error: {
        code,
        message,
        details,
      },
      timestamp: new Date().toISOString(),
    };
    return res.status(statusCode).json(payload);
  }
}

// Standalone Helper Functions
export const sendSuccess = <T>(
  res: Response,
  data: T,
  message?: string,
  statusCode?: HttpStatusCode,
  meta?: PaginationMeta | null
) => ApiResponse.success(res, data, message, statusCode, meta);

export const sendCreated = <T>(res: Response, data: T, message?: string) =>
  ApiResponse.created(res, data, message);

export const sendList = <T>(
  res: Response,
  data: T[],
  meta: PaginationMeta,
  message?: string,
  statusCode?: HttpStatusCode
) => ApiResponse.list(res, data, meta, message, statusCode);

export const sendNoContent = (res: Response) => ApiResponse.noContent(res);

export const sendError = (
  res: Response,
  message?: string,
  statusCode?: HttpStatusCode,
  code?: string,
  details?: ApiFieldError[] | null
) => ApiResponse.error(res, message, statusCode, code, details);
