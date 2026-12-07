import {
  CreateRoleInput,
  UpdateRoleInput,
  SetRolePermissionsInput,
  AssignMemberRoleInput,
} from '../validators/rbac.validator';

export type CreateRoleDto = CreateRoleInput;
export type UpdateRoleDto = UpdateRoleInput;
export type SetRolePermissionsDto = SetRolePermissionsInput;
export type AssignMemberRoleDto = AssignMemberRoleInput;

export interface PermissionResponseDto {
  id: string;
  key: string;
  name: string;
  description: string | null;
  module: string;
  resource: string;
  action: string;
  createdAt: Date | string;
}

export interface RoleResponseDto {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[];
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface MemberUserSummaryDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface MemberRoleSummaryDto {
  id: string;
  name: string;
  slug: string;
  isSystem: boolean;
}

export interface OrganizationMemberResponseDto {
  id: string;
  organizationId: string;
  userId: string;
  status: string;
  joinedAt: Date | string;
  user: MemberUserSummaryDto;
  roles: MemberRoleSummaryDto[];
}

export interface UserEffectivePermissionsDto {
  userId: string;
  organizationId: string;
  roles: string[];
  roleSlugs?: string[];
  permissions: string[];
}
