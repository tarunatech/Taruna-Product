import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getAccessToken, useOrganizationId } from '@/app/api/apiClient';
import { notificationsApi } from '../api/notificationsApi';

export const useNotifications = (
  params?: {
    isRead?: boolean;
    page?: number;
    limit?: number;
  },
  options: { enabled?: boolean } = {}
) => {
  const orgId = useOrganizationId();
  const token = getAccessToken();
  const queryClient = useQueryClient();
  const canQuery = Boolean(orgId && token && (options.enabled ?? true));

  const listQuery = useQuery({
    queryKey: ['platform', 'notifications', orgId, params],
    queryFn: () => notificationsApi.list(params),
    enabled: canQuery,
    retry: false,
  });

  const unreadCountQuery = useQuery({
    queryKey: ['platform', 'notifications', 'unread-count', orgId],
    queryFn: notificationsApi.getUnreadCount,
    enabled: canQuery,
    refetchInterval: canQuery ? 60 * 1000 : false,
    retry: false,
  });

  const markAsReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform', 'notifications', orgId] });
    },
  });

  const markAllAsReadMutation = useMutation({
    mutationFn: () => notificationsApi.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform', 'notifications', orgId] });
    },
  });

  return {
    notifications: listQuery.data?.items || [],
    meta: listQuery.data?.meta,
    isLoading: listQuery.isLoading,
    isError: listQuery.isError,
    error: listQuery.error,
    refetch: listQuery.refetch,
    unreadCount: unreadCountQuery.data ?? 0,
    markAsRead: markAsReadMutation.mutateAsync,
    isMarkingRead: markAsReadMutation.isPending,
    markAllAsRead: markAllAsReadMutation.mutateAsync,
    isMarkingAllRead: markAllAsReadMutation.isPending,
  };
};
