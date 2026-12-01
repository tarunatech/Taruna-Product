import { apiClient } from '@/app/api/apiClient';
import { ApiResponse } from '@/types/common';
import {
  CreateRoleInput,
  OrganizationMember,
  Permission,
  Role,
  UpdateRoleInput,
} from '../types/platform.types';

export const rbacApi = {
  // Roles
  listRoles: async (): Promise<Role[]> => {
    const response = await apiClient.get<ApiResponse<Role[]>>('/roles');
    return response.data.data;
  },

  getRoleById: async (id: string): Promise<Role> => {
    const response = await apiClient.get<ApiResponse<Role>>(`/roles/${id}`);
    return response.data.data;
  },

  createRole: async (input: CreateRoleInput): Promise<Role> => {
    const response = await apiClient.post<ApiResponse<Role>>('/roles', input);
    return response.data.data;
  },

  updateRole: async ({ id, ...input }: UpdateRoleInput): Promise<Role> => {
    const response = await apiClient.patch<ApiResponse<Role>>(`/roles/${id}`, input);
    return response.data.data;
  },

  deleteRole: async (id: string): Promise<void> => {
    await apiClient.delete(`/roles/${id}`);
  },

  setRolePermissions: async (id: string, permissions: string[]): Promise<Role> => {
    const response = await apiClient.put<ApiResponse<Role>>(`/roles/${id}/permissions`, {
      permissions,
    });
    return response.data.data;
  },

  // Permissions Catalog
  listPermissions: async (): Promise<Permission[]> => {
    const response = await apiClient.get<ApiResponse<Permission[]>>('/permissions');
    return response.data.data;
  },

  // Members
  listMembers: async (): Promise<OrganizationMember[]> => {
    const response = await apiClient.get<ApiResponse<OrganizationMember[]>>('/members');
    return response.data.data;
  },

  getMemberById: async (membershipId: string): Promise<OrganizationMember> => {
    const response = await apiClient.get<ApiResponse<OrganizationMember>>(
      `/members/${membershipId}`
    );
    return response.data.data;
  },

  assignMemberRole: async (membershipId: string, roleId: string): Promise<OrganizationMember> => {
    const response = await apiClient.post<ApiResponse<OrganizationMember>>(
      `/members/${membershipId}/roles`,
      { roleId }
    );
    return response.data.data;
  },

  removeMemberRole: async (membershipId: string, roleId: string): Promise<OrganizationMember> => {
    const response = await apiClient.delete<ApiResponse<OrganizationMember>>(
      `/members/${membershipId}/roles/${roleId}`
    );
    return response.data.data;
  },
};
