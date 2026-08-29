/**
 * TarunaERP Platform Frontend Contracts & Interfaces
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

export type NavigationSection = 'OPERATIONS' | 'FINANCE' | 'PEOPLE' | 'SYSTEM';

export interface NavigationChildItem {
  id: string;
  label: string;
  path: string;
  permission?: string;
  badge?: string;
  order?: number;
}

export interface NavigationItem {
  id: string;
  module: string;
  label: string;
  path: string;
  icon: string;
  permission?: string;
  order: number;
  section?: NavigationSection;
  children?: NavigationChildItem[];
}

export interface OrganizationContext {
  organizationId: string;
  organizationSlug?: string;
  userId: string;
  userEmail: string;
  roleId: string;
  roleName: string;
  permissions: string[];
}

export * from './modules.types';
