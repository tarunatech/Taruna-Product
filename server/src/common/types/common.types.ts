import type { PlatformRole } from '../../database/schema';

export interface AuthIdentity {
  userId: string;
  email: string;
  platformRole: PlatformRole;
}

export interface AuthUserPayload {
  userId: string;
  email: string;
  platformRole: PlatformRole;
  role?: string;
}

export interface SafeUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  platformRole: PlatformRole;
  emailVerifiedAt?: Date | string | null;
  lastLoginAt?: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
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
