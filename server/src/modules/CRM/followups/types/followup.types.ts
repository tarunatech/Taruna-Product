import { FollowupStatus, FollowupPriority } from '../../../../database/schema';

export interface FollowupFilterQuery {
  search?: string;
  status?: FollowupStatus;
  priority?: FollowupPriority;
  leadId?: string;
  opportunityId?: string;
  customerId?: string;
  assignedToId?: string;
  page?: number;
  limit?: number;
}
