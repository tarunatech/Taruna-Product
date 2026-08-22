import { OpportunityStage } from '../../../../database/schema/opportunities';

export interface OpportunityFilterQuery {
  search?: string;
  stage?: OpportunityStage;
  leadId?: string;
  customerId?: string;
  assignedToId?: string;
  page?: number;
  limit?: number;
}
