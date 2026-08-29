/**
 * TarunaERP Role-Based Access Control (RBAC) Contracts
 */

export interface PermissionDefinition {
  key: string;
  name: string;
  description: string;
  group: string;
  module: string;
}

export interface RoleDefinition {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  isSystemRole: boolean;
  permissions: string[];
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface RolePermissionMapping {
  roleId: string;
  permissionKey: string;
}

export interface IPermissionChecker {
  hasPermission(permission: string): boolean;
  hasAnyPermission(permissions: string[]): boolean;
  hasAllPermissions(permissions: string[]): boolean;
}
