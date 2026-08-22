import { LeadStatus, LeadSource } from '../../../../database/schema/leads';

export interface LeadFilterQuery {
  search?: string;
  status?: LeadStatus;
  source?: LeadSource;
  assignedToId?: string;
  page?: number;
  limit?: number;
}

export interface ConvertLeadPayload {
  createCustomer?: boolean;
  customerName?: string;
  createContact?: boolean;
  contactName?: string;
  createOpportunity?: boolean;
  opportunityName?: string;
  opportunityValue?: number;
}
