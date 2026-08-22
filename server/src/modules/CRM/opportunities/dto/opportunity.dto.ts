import { OpportunityStage } from '../../../../database/schema/opportunities';

export interface CreateOpportunityDto {
  opportunityNumber?: string;
  name: string;
  leadId?: string;
  customerId?: string;
  contactId?: string;
  stage?: OpportunityStage;
  assignedToId?: string;
  expectedValue?: number;
  probability?: number;
  currency?: string;
  expectedCloseDate?: string;
  description?: string;
}

export interface UpdateOpportunityDto {
  name?: string;
  leadId?: string;
  customerId?: string;
  contactId?: string;
  stage?: OpportunityStage;
  assignedToId?: string;
  expectedValue?: number;
  probability?: number;
  currency?: string;
  expectedCloseDate?: string;
  description?: string;
}

export interface OpportunityResponseDto {
  id: string;
  organizationId: string;
  opportunityNumber: string;
  name: string;
  leadId?: string | null;
  customerId?: string | null;
  contactId?: string | null;
  stage: OpportunityStage;
  assignedToId?: string | null;
  expectedValue: number;
  probability: number;
  currency: string;
  expectedCloseDate?: string | null;
  description?: string | null;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
}
