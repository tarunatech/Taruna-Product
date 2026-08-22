import { ActivityType } from '../../../../database/schema/activities';

export interface ActivityFilterQuery {
  search?: string;
  type?: ActivityType;
  leadId?: string;
  opportunityId?: string;
  customerId?: string;
  performedById?: string;
  page?: number;
  limit?: number;
}
