import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { invalidateDashboardSummaries } from '@/features/dashboard/utils/dashboardInvalidation';
import { attendanceApi } from '../api/attendanceApi';
import {
  AttendanceStatus,
  CreateAttendanceInput,
  UpdateAttendanceInput,
} from '../types/hr.types';

export const useAttendance = (
  params?: {
    page?: number;
    limit?: number;
    employeeId?: string;
    status?: AttendanceStatus;
    startDate?: string;
    endDate?: string;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['hr', 'attendance', orgId, params],
    queryFn: () => attendanceApi.getAll(params),
    enabled: !!orgId && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateAttendanceInput) => attendanceApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'attendance', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateAttendanceInput) => attendanceApi.update(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'attendance', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => attendanceApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hr', 'attendance', orgId] });
      invalidateDashboardSummaries(queryClient, 'hr', orgId);
    },
  });

  return {
    ...listQuery,
    createAttendance: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateAttendance: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteAttendance: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};
