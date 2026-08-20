export interface AuthUserPayload {
  userId: string;
  email: string;
  role: 'ADMIN' | 'MANAGER' | 'USER';
}

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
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
