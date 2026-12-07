import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { invalidateDashboardSummaries } from '@/features/dashboard/utils/dashboardInvalidation';
import { leaveApi } from '../api/leaveApi';
import {
  LeaveStatus,
  LeaveType,
  CreateLeaveInput,
  UpdateLeaveInput,
} from '../types/hr.types';

export const useLeave = (
  params?: {
    page?: number;
    limit?: number;
    employeeId?: string;
    status?: LeaveStatus;
    leaveType?: LeaveType;
    startDate?: string;
    endDate?: string;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['hr', 'leave', orgId, params],
    queryFn: () => leaveApi.getAll(params),
    enabled: !!orgId && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateLeaveInput) => leaveApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'leave', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateLeaveInput) => leaveApi.update(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'leave', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: LeaveStatus }) =>
      leaveApi.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'leave', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => leaveApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'leave', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  return {
    ...listQuery,
    createLeave: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateLeave: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    updateLeaveStatus: updateStatusMutation.mutateAsync,
    isUpdatingStatus: updateStatusMutation.isPending,
    deleteLeave: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};
