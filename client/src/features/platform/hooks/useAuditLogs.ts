import { useQuery } from '@tanstack/react-query';
import { useOrganizationId } from '@/app/api/apiClient';
import { auditApi } from '../api/auditApi';
import { AuditLogQuery } from '../types/platform.types';

export const useAuditLogs = (params?: AuditLogQuery) => {
  const orgId = useOrganizationId();

  return useQuery({
    queryKey: ['platform', 'audit-logs', orgId, params],
    queryFn: () => auditApi.list(params),
    enabled: !!orgId,
    retry: false,
  });
};
