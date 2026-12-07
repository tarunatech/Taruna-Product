import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { crmApi } from '../api/crmApi';
import {
  CreateLeadInput,
  UpdateLeadInput,
  ConvertLeadInput,
  CreateOpportunityInput,
  UpdateOpportunityInput,
  CreateContactInput,
  UpdateContactInput,
  CreateActivityInput,
  UpdateActivityInput,
  CreateFollowupInput,
  UpdateFollowupInput,
  CrmDashboardPeriod,
} from '../types/crm.types';
import { useOrganizationId } from '@/app/api/apiClient';
import { invalidateDashboardSummaries } from '@/features/dashboard/utils/dashboardInvalidation';
import { crmDashboardKeys } from '../utils/crmDashboardHelpers';

export interface UseCrmDashboardOptions {
  period?: CrmDashboardPeriod;
  enabled?: boolean;
}

// Dashboard Hook
export const useCrmDashboard = (
  periodOrOptions?: CrmDashboardPeriod | UseCrmDashboardOptions,
  extraOptions?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const resolved: UseCrmDashboardOptions =
    typeof periodOrOptions === 'string'
      ? { period: periodOrOptions, ...extraOptions }
      : (periodOrOptions ?? {});
  const period: CrmDashboardPeriod = resolved.period ?? 'all';

  return useQuery({
    queryKey: crmDashboardKeys.metrics(orgId, period),
    queryFn: () => crmApi.getDashboardMetrics(period),
    enabled: Boolean(orgId) && (resolved.enabled ?? true),
    staleTime: 30 * 1000,
    retry: false,
  });
};

// Leads Hooks
export const useLeads = (
  params?: {
    search?: string;
    status?: string;
    source?: string;
    assignedToId?: string;
    page?: number;
    limit?: number;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['crm', 'leads', orgId, params],
    queryFn: () => crmApi.getLeads(params),
    enabled: Boolean(orgId) && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateLeadInput) => crmApi.createLead(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'leads', orgId] });
      invalidateDashboardSummaries(queryClient, 'crm', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateLeadInput) => crmApi.updateLead(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'leads', orgId] });
      invalidateDashboardSummaries(queryClient, 'crm', orgId);
    },
  });

  const convertMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: ConvertLeadInput }) =>
      crmApi.convertLead(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'leads', orgId] });
      queryClient.invalidateQueries({ queryKey: ['crm', 'opportunities', orgId] });
      queryClient.invalidateQueries({ queryKey: ['crm', 'contacts', orgId] });
      invalidateDashboardSummaries(queryClient, 'crm', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => crmApi.deleteLead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'leads', orgId] });
      invalidateDashboardSummaries(queryClient, 'crm', orgId);
    },
  });

  return {
    ...listQuery,
    createLead: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateLead: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    convertLead: convertMutation.mutateAsync,
    isConverting: convertMutation.isPending,
    deleteLead: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};

export const useCreateLead = () => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const createMutation = useMutation({
    mutationFn: (input: CreateLeadInput) => crmApi.createLead(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'leads', orgId] });
      invalidateDashboardSummaries(queryClient, 'crm', orgId);
    },
  });

  return {
    createLead: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
  };
};

export const useLeadDetail = (id: string) => {
  const orgId = useOrganizationId();
  return useQuery({
    queryKey: ['crm', 'leads', orgId, id],
    queryFn: () => crmApi.getLeadById(id),
    enabled: !!orgId && !!id,
  });
};

// Opportunities Hooks
export const useOpportunities = (
  params?: {
    search?: string;
    stage?: string;
    leadId?: string;
    customerId?: string;
    page?: number;
    limit?: number;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['crm', 'opportunities', orgId, params],
    queryFn: () => crmApi.getOpportunities(params),
    enabled: Boolean(orgId) && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateOpportunityInput) => crmApi.createOpportunity(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'opportunities', orgId] });
      invalidateDashboardSummaries(queryClient, 'crm', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateOpportunityInput) => crmApi.updateOpportunity(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'opportunities', orgId] });
      invalidateDashboardSummaries(queryClient, 'crm', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => crmApi.deleteOpportunity(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'opportunities', orgId] });
      invalidateDashboardSummaries(queryClient, 'crm', orgId);
    },
  });

  return {
    ...listQuery,
    createOpportunity: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateOpportunity: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteOpportunity: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};

export const useCreateOpportunity = () => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const createMutation = useMutation({
    mutationFn: (input: CreateOpportunityInput) => crmApi.createOpportunity(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'opportunities', orgId] });
      invalidateDashboardSummaries(queryClient, 'crm', orgId);
    },
  });

  return {
    createOpportunity: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
  };
};

export const useOpportunityDetail = (id: string) => {
  const orgId = useOrganizationId();
  return useQuery({
    queryKey: ['crm', 'opportunities', orgId, id],
    queryFn: () => crmApi.getOpportunityById(id),
    enabled: !!orgId && !!id,
  });
};

// Contacts Hooks
export const useContacts = (params?: {
  search?: string;
  customerId?: string;
  page?: number;
  limit?: number;
}) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['crm', 'contacts', orgId, params],
    queryFn: () => crmApi.getContacts(params),
    enabled: !!orgId,
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateContactInput) => crmApi.createContact(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'contacts', orgId] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateContactInput) => crmApi.updateContact(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'contacts', orgId] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => crmApi.deleteContact(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'contacts', orgId] });
    },
  });

  return {
    ...listQuery,
    createContact: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateContact: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteContact: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};

// Activities Hooks
export const useActivities = (params?: {
  type?: string;
  leadId?: string;
  opportunityId?: string;
  customerId?: string;
  contactId?: string;
  page?: number;
  limit?: number;
}) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['crm', 'activities', orgId, params],
    queryFn: () => crmApi.getActivities(params),
    enabled: !!orgId,
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateActivityInput) => crmApi.createActivity(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'activities', orgId] });
      invalidateDashboardSummaries(queryClient, 'crm', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateActivityInput) => crmApi.updateActivity(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'activities', orgId] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => crmApi.deleteActivity(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'activities', orgId] });
    },
  });

  return {
    ...listQuery,
    createActivity: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateActivity: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteActivity: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};

// Followups Hooks
export const useFollowups = (
  params?: {
    status?: string;
    priority?: string;
    leadId?: string;
    opportunityId?: string;
    customerId?: string;
    page?: number;
    limit?: number;
  },
  options?: { enabled?: boolean }
) => {
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ['crm', 'followups', orgId, params],
    queryFn: () => crmApi.getFollowups(params),
    enabled: Boolean(orgId) && (options?.enabled ?? true),
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateFollowupInput) => crmApi.createFollowup(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'followups', orgId] });
      invalidateDashboardSummaries(queryClient, 'crm', orgId);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateFollowupInput) => crmApi.updateFollowup(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'followups', orgId] });
      invalidateDashboardSummaries(queryClient, 'crm', orgId);
    },
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) => crmApi.completeFollowup(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'followups', orgId] });
      invalidateDashboardSummaries(queryClient, 'crm', orgId);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => crmApi.deleteFollowup(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'followups', orgId] });
      invalidateDashboardSummaries(queryClient, 'crm', orgId);
    },
  });

  return {
    ...listQuery,
    createFollowup: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateFollowup: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    completeFollowup: completeMutation.mutateAsync,
    isCompleting: completeMutation.isPending,
    deleteFollowup: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
};
