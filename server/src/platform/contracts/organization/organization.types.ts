/**
 * TarunaERP Organization & Multi-Tenancy Contracts
 */

export interface Organization {
  id: string;
  name: string;
  slug: string;
  currency: string;
  timezone: string;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export type MembershipStatus = 'ACTIVE' | 'INVITED' | 'SUSPENDED';

export interface OrganizationMembership {
  id: string;
  organizationId: string;
  userId: string;
  roleId: string;
  isDefault: boolean;
  status: MembershipStatus;
  createdAt: Date | string;
}

export interface BranchContext {
  branchId: string;
  branchName?: string;
  branchCode?: string;
}

export interface DepartmentContext {
  departmentId: string;
  departmentName?: string;
}

export interface OrganizationContext {
  organizationId: string;
  organizationSlug?: string;
  userId: string;
  userEmail: string;
  roleId: string;
  roleName: string;
  roleSlugs?: string[];
  permissions: string[];
  branch?: BranchContext;
  department?: DepartmentContext;
  isSuperAdmin?: boolean;
}

export interface OrganizationRecoveryContext {
  organizationId: string;
  organizationSlug: string;
  organizationName: string;
  organizationStatus: string;
  userId: string;
  userEmail: string;
  roleSlugs: string[];
  isOwner: true;
}

export interface ITenantScopedEntity {
  id: string;
  organizationId: string;
  createdAt: Date | string;
  updatedAt?: Date | string;
}
