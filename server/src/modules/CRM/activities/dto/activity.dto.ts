import { ActivityType } from '../../../../database/schema/activities';

export interface CreateActivityDto {
  type: ActivityType;
  subject: string;
  description?: string;
  leadId?: string;
  opportunityId?: string;
  customerId?: string;
  contactId?: string;
  activityDate?: string;
}

export interface UpdateActivityDto {
  type?: ActivityType;
  subject?: string;
  description?: string;
  activityDate?: string;
}

export interface ActivityResponseDto {
  id: string;
  organizationId: string;
  type: ActivityType;
  subject: string;
  description?: string | null;
  leadId?: string | null;
  opportunityId?: string | null;
  customerId?: string | null;
  contactId?: string | null;
  performedById?: string | null;
  activityDate: string;
  createdAt: string;
  updatedAt: string;
}
