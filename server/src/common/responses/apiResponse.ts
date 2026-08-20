import { Response } from 'express';
import { HttpStatusCode, HttpStatus } from '../constants/statusCodes';
import { ResponseMessages } from '../constants/messages';

export interface ApiResponsePayload<T = any> {
  success: boolean;
  statusCode: number;
  message: string;
  data?: T;
  errors?: Array<{ field?: string; message: string }>;
  timestamp: string;
}

export class ApiResponse {
  static success<T>(
    res: Response,
    data: T,
    message: string = ResponseMessages.SUCCESS,
    statusCode: HttpStatusCode = HttpStatus.OK
  ): Response {
    const payload: ApiResponsePayload<T> = {
      success: true,
      statusCode,
      message,
      data,
      timestamp: new Date().toISOString(),
    };
    return res.status(statusCode).json(payload);
  }

  static created<T>(
    res: Response,
    data: T,
    message: string = ResponseMessages.CREATED
  ): Response {
    return this.success(res, data, message, HttpStatus.CREATED);
  }

  static noContent(res: Response): Response {
    return res.status(HttpStatus.NO_CONTENT).send();
  }

  static error(
    res: Response,
    message: string = ResponseMessages.INTERNAL_ERROR,
    statusCode: HttpStatusCode = HttpStatus.INTERNAL_SERVER_ERROR,
    errors?: Array<{ field?: string; message: string }>
  ): Response {
    const payload: ApiResponsePayload = {
      success: false,
      statusCode,
      message,
      errors,
      timestamp: new Date().toISOString(),
    };
    return res.status(statusCode).json(payload);
  }
}
