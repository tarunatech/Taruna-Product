import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { invalidateDashboardSummaries } from '@/features/dashboard/utils/dashboardInvalidation';
import { expensesApi } from '../api/expensesApi';
import {
  HrExpenseStatus,
  CreateHrExpenseInput,
  UpdateHrExpenseInput,
} from '../types/hr.types';

export const useExpenses = (
  params?: {
    page?: number;
    limit?: number;
    employeeId?: string;
    status?: HrExpenseStatus;
    category?: string;
    startDate?: string;
    endDate?: string;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['hr', 'expenses', orgId, params],
    queryFn: () => expensesApi.getAll(params),
    enabled: !!orgId && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateHrExpenseInput) => expensesApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'expenses', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateHrExpenseInput) => expensesApi.update(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'expenses', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: HrExpenseStatus }) =>
      expensesApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'expenses', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => expensesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'expenses', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  return {
    ...listQuery,
    createExpense: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateExpense: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    updateExpenseStatus: updateStatusMutation.mutateAsync,
    isUpdatingStatus: updateStatusMutation.isPending,
    deleteExpense: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};
