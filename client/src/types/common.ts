export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiFieldError {
  field?: string;
  message: string;
  code?: string;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  details: ApiFieldError[] | null;
}

export interface ApiResponse<T = any> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
  meta?: PaginationMeta | null;
  error?: ApiErrorDetail | null;
  timestamp: string;
  errors?: ApiFieldError[];
}

export interface ApiListResponse<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T[];
  meta: PaginationMeta;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  statusCode: number;
  message: string;
  error: ApiErrorDetail;
  timestamp: string;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationMeta;
}

export type Status = 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'ARCHIVED';

export type UserRole = 'ADMIN' | 'MANAGER' | 'USER';
