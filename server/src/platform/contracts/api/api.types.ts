/**
 * TarunaERP Platform API Standard Types & Contracts
 */

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPrevPage?: boolean;
}

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  statusCode: number;
  message?: string;
  data: T;
  meta?: PaginationMeta | null;
  timestamp: string;
}

export interface ApiListResponse<T = unknown> {
  success: true;
  statusCode: number;
  message?: string;
  data: T[];
  meta: PaginationMeta;
  timestamp: string;
}

export interface ApiFieldError {
  field?: string;
  message: string;
  code?: string;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: ApiFieldError[] | null;
}

export interface ApiErrorResponse {
  success: false;
  statusCode: number;
  message: string;
  error: ApiErrorPayload;
  timestamp: string;
}

export type ApiResponseContract<T = unknown> = ApiSuccessResponse<T> | ApiListResponse<T> | ApiErrorResponse;

export interface PaginationQuery {
  page?: number;
  limit?: number;
  offset?: number;
}

export interface SortQuery {
  field: string;
  order: 'asc' | 'desc';
}

export interface FilterQuery {
  [key: string]: string | number | boolean | string[] | undefined;
}

export enum StandardErrorCode {
  BAD_REQUEST = 'BAD_REQUEST',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  ORGANIZATION_ACCESS_DENIED = 'ORGANIZATION_ACCESS_DENIED',
  ORGANIZATION_SUSPENDED = 'ORGANIZATION_SUSPENDED',
  SUBSCRIPTION_REQUIRED = 'SUBSCRIPTION_REQUIRED',
  SUBSCRIPTION_EXPIRED = 'SUBSCRIPTION_EXPIRED',
  SUBSCRIPTION_CANCELLED = 'SUBSCRIPTION_CANCELLED',
  SUBSCRIPTION_SUSPENDED = 'SUBSCRIPTION_SUSPENDED',
  MODULE_NOT_ENTITLED = 'MODULE_NOT_ENTITLED',
  SUBSCRIPTION_INTEGRITY_ERROR = 'SUBSCRIPTION_INTEGRITY_ERROR',
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',
  CONFLICT = 'CONFLICT',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
}
