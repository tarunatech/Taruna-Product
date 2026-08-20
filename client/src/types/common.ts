export interface ApiResponse<T = any> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
  timestamp: string;
  errors?: Array<{ field?: string; message: string }>;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export type Status = 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'ARCHIVED';

export type UserRole = 'ADMIN' | 'MANAGER' | 'USER';
