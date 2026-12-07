import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { invalidateDashboardSummaries } from '@/features/dashboard/utils/dashboardInvalidation';
import { employeesApi } from '../api/employeesApi';
import {
  CreateEmployeeInput,
  UpdateEmployeeInput,
  EmployeeStatus,
  EmploymentType,
} from '../types/hr.types';

export const useEmployees = (
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: EmployeeStatus;
    departmentId?: string;
    employmentType?: EmploymentType;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['hr', 'employees', orgId, params],
    queryFn: () => employeesApi.getAll(params),
    enabled: !!orgId && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateEmployeeInput) => employeesApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'employees', orgId] });
      queryClient.invalidateQueries({ queryKey: ['hr', 'departments', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateEmployeeInput) => employeesApi.update(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'employees', orgId] });
      queryClient.invalidateQueries({ queryKey: ['hr', 'departments', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: EmployeeStatus }) =>
      employeesApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'employees', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => employeesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'employees', orgId] });
      queryClient.invalidateQueries({ queryKey: ['hr', 'departments', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  return {
    ...listQuery,
    createEmployee: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateEmployee: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    updateEmployeeStatus: updateStatusMutation.mutateAsync,
    isUpdatingStatus: updateStatusMutation.isPending,
    deleteEmployee: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};

export const useEmployeeDetail = (id: string) => {
  const orgId = useOrganizationId();
  return useQuery({
    queryKey: ['hr', 'employees', orgId, id],
    queryFn: () => employeesApi.getById(id),
    enabled: !!orgId && !!id,
  });
};
