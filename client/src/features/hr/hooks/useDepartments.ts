import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { invalidateDashboardSummaries } from '@/features/dashboard/utils/dashboardInvalidation';
import { departmentsApi } from '../api/departmentsApi';
import { CreateDepartmentInput, UpdateDepartmentInput } from '../types/hr.types';

export const useDepartments = (
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    parentId?: string;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['hr', 'departments', orgId, params],
    queryFn: () => departmentsApi.getAll(params),
    enabled: !!orgId && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateDepartmentInput) => departmentsApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'departments', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateDepartmentInput) => departmentsApi.update(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'departments', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => departmentsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'departments', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  return {
    ...listQuery,
    createDepartment: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateDepartment: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteDepartment: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};

export const useDepartmentDetail = (id: string) => {
  const orgId = useOrganizationId();
  return useQuery({
    queryKey: ['hr', 'departments', orgId, id],
    queryFn: () => departmentsApi.getById(id),
    enabled: !!orgId && !!id,
  });
};
