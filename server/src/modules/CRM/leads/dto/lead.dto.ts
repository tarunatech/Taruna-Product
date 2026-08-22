import { LeadStatus, LeadSource } from '../../../../database/schema/leads';

export interface CreateLeadDto {
  leadNumber?: string;
  title: string;
  firstName: string;
  lastName?: string;
  companyName?: string;
  email?: string;
  phone?: string;
  source?: LeadSource;
  status?: LeadStatus;
  assignedToId?: string;
  estimatedValue?: number;
  currency?: string;
  description?: string;
  requirementDetails?: string;
  expectedCloseDate?: string;
}

export interface UpdateLeadDto {
  title?: string;
  firstName?: string;
  lastName?: string;
  companyName?: string;
  email?: string;
  phone?: string;
  source?: LeadSource;
  status?: LeadStatus;
  assignedToId?: string;
  estimatedValue?: number;
  currency?: string;
  description?: string;
  requirementDetails?: string;
  expectedCloseDate?: string;
}

export interface AssignLeadDto {
  assignedToId: string;
}

export interface ConvertLeadDto {
  createCustomer?: boolean;
  customerName?: string;
  createContact?: boolean;
  contactName?: string;
  createOpportunity?: boolean;
  opportunityName?: string;
  opportunityValue?: number;
}

export interface LeadResponseDto {
  id: string;
  organizationId: string;
  leadNumber: string;
  title: string;
  firstName: string;
  lastName?: string | null;
  companyName?: string | null;
  email?: string | null;
  phone?: string | null;
  source: LeadSource;
  status: LeadStatus;
  assignedToId?: string | null;
  estimatedValue: number;
  currency: string;
  description?: string | null;
  requirementDetails?: string | null;
  expectedCloseDate?: string | null;
  convertedCustomerId?: string | null;
  convertedContactId?: string | null;
  convertedOpportunityId?: string | null;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
}
