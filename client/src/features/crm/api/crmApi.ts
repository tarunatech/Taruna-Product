import { apiClient } from '@/app/api/apiClient';
import { ApiResponse, PaginatedResult } from '@/types/common';
import {
  Lead,
  CreateLeadInput,
  UpdateLeadInput,
  ConvertLeadInput,
  ConvertLeadResult,
  Opportunity,
  CreateOpportunityInput,
  UpdateOpportunityInput,
  Contact,
  CreateContactInput,
  UpdateContactInput,
  Activity,
  CreateActivityInput,
  UpdateActivityInput,
  Followup,
  CreateFollowupInput,
  UpdateFollowupInput,
  CRMDashboardMetrics,
  CrmDashboardPeriod,
} from '../types/crm.types';

export const crmApi = {
  // 1. Dashboard
  getDashboardMetrics: async (period?: CrmDashboardPeriod): Promise<CRMDashboardMetrics> => {
    const response = await apiClient.get<ApiResponse<CRMDashboardMetrics>>('/crm/dashboard', {
      params: period ? { period } : undefined,
    });
    return response.data.data;
  },

  getDashboardPipeline: async (): Promise<CRMDashboardMetrics> => {
    const response = await apiClient.get<ApiResponse<CRMDashboardMetrics>>('/crm/dashboard/pipeline');
    return response.data.data;
  },

  getDashboardActivities: async (): Promise<CRMDashboardMetrics> => {
    const response = await apiClient.get<ApiResponse<CRMDashboardMetrics>>('/crm/dashboard/activities');
    return response.data.data;
  },

  // 2. Leads
  getLeads: async (params?: {
    search?: string;
    status?: string;
    source?: string;
    assignedToId?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<Lead>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<Lead>>>('/crm/leads', { params });
    return response.data.data;
  },

  getLeadById: async (id: string): Promise<Lead> => {
    const response = await apiClient.get<ApiResponse<Lead>>(`/crm/leads/${id}`);
    return response.data.data;
  },

  createLead: async (input: CreateLeadInput): Promise<Lead> => {
    const response = await apiClient.post<ApiResponse<Lead>>('/crm/leads', input);
    return response.data.data;
  },

  updateLead: async ({ id, ...input }: UpdateLeadInput): Promise<Lead> => {
    const response = await apiClient.put<ApiResponse<Lead>>(`/crm/leads/${id}`, input);
    return response.data.data;
  },

  convertLead: async (id: string, input: ConvertLeadInput): Promise<ConvertLeadResult> => {
    const response = await apiClient.post<ApiResponse<ConvertLeadResult>>(`/crm/leads/${id}/convert`, input);
    return response.data.data;
  },

  deleteLead: async (id: string): Promise<void> => {
    await apiClient.delete(`/crm/leads/${id}`);
  },

  // 3. Opportunities
  getOpportunities: async (params?: {
    search?: string;
    stage?: string;
    leadId?: string;
    customerId?: string;
    assignedToId?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<Opportunity>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<Opportunity>>>('/crm/opportunities', {
      params,
    });
    return response.data.data;
  },

  getOpportunityById: async (id: string): Promise<Opportunity> => {
    const response = await apiClient.get<ApiResponse<Opportunity>>(`/crm/opportunities/${id}`);
    return response.data.data;
  },

  createOpportunity: async (input: CreateOpportunityInput): Promise<Opportunity> => {
    const response = await apiClient.post<ApiResponse<Opportunity>>('/crm/opportunities', input);
    return response.data.data;
  },

  updateOpportunity: async ({ id, ...input }: UpdateOpportunityInput): Promise<Opportunity> => {
    const response = await apiClient.put<ApiResponse<Opportunity>>(`/crm/opportunities/${id}`, input);
    return response.data.data;
  },

  deleteOpportunity: async (id: string): Promise<void> => {
    await apiClient.delete(`/crm/opportunities/${id}`);
  },

  // 4. Contacts
  getContacts: async (params?: {
    search?: string;
    customerId?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<Contact>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<Contact>>>('/crm/contacts', { params });
    return response.data.data;
  },

  getContactById: async (id: string): Promise<Contact> => {
    const response = await apiClient.get<ApiResponse<Contact>>(`/crm/contacts/${id}`);
    return response.data.data;
  },

  createContact: async (input: CreateContactInput): Promise<Contact> => {
    const response = await apiClient.post<ApiResponse<Contact>>('/crm/contacts', input);
    return response.data.data;
  },

  updateContact: async ({ id, ...input }: UpdateContactInput): Promise<Contact> => {
    const response = await apiClient.put<ApiResponse<Contact>>(`/crm/contacts/${id}`, input);
    return response.data.data;
  },

  deleteContact: async (id: string): Promise<void> => {
    await apiClient.delete(`/crm/contacts/${id}`);
  },

  // 5. Activities
  getActivities: async (params?: {
    type?: string;
    leadId?: string;
    opportunityId?: string;
    customerId?: string;
    contactId?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<Activity>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<Activity>>>('/crm/activities', { params });
    return response.data.data;
  },

  getActivityById: async (id: string): Promise<Activity> => {
    const response = await apiClient.get<ApiResponse<Activity>>(`/crm/activities/${id}`);
    return response.data.data;
  },

  createActivity: async (input: CreateActivityInput): Promise<Activity> => {
    const response = await apiClient.post<ApiResponse<Activity>>('/crm/activities', input);
    return response.data.data;
  },

  updateActivity: async ({ id, ...input }: UpdateActivityInput): Promise<Activity> => {
    const response = await apiClient.put<ApiResponse<Activity>>(`/crm/activities/${id}`, input);
    return response.data.data;
  },

  deleteActivity: async (id: string): Promise<void> => {
    await apiClient.delete(`/crm/activities/${id}`);
  },

  // 6. Follow-ups
  getFollowups: async (params?: {
    status?: string;
    priority?: string;
    leadId?: string;
    opportunityId?: string;
    customerId?: string;
    assignedToId?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<Followup>> => {
    const response = await apiClient.get<ApiResponse<PaginatedResult<Followup>>>('/crm/followups', { params });
    return response.data.data;
  },

  getFollowupById: async (id: string): Promise<Followup> => {
    const response = await apiClient.get<ApiResponse<Followup>>(`/crm/followups/${id}`);
    return response.data.data;
  },

  createFollowup: async (input: CreateFollowupInput): Promise<Followup> => {
    const response = await apiClient.post<ApiResponse<Followup>>('/crm/followups', input);
    return response.data.data;
  },

  updateFollowup: async ({ id, ...input }: UpdateFollowupInput): Promise<Followup> => {
    const response = await apiClient.put<ApiResponse<Followup>>(`/crm/followups/${id}`, input);
    return response.data.data;
  },

  completeFollowup: async (id: string): Promise<Followup> => {
    const response = await apiClient.post<ApiResponse<Followup>>(`/crm/followups/${id}/complete`);
    return response.data.data;
  },

  deleteFollowup: async (id: string): Promise<void> => {
    await apiClient.delete(`/crm/followups/${id}`);
  },
};
