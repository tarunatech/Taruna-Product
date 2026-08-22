import { FollowupStatus, FollowupPriority } from '../../../../database/schema/followups';

export interface CreateFollowupDto {
  title: string;
  notes?: string;
  scheduledAt: string;
  status?: FollowupStatus;
  priority?: FollowupPriority;
  leadId?: string;
  opportunityId?: string;
  customerId?: string;
  assignedToId?: string;
}

export interface UpdateFollowupDto {
  title?: string;
  notes?: string;
  scheduledAt?: string;
  status?: FollowupStatus;
  priority?: FollowupPriority;
  assignedToId?: string;
}

export interface FollowupResponseDto {
  id: string;
  organizationId: string;
  title: string;
  notes?: string | null;
  scheduledAt: string;
  status: FollowupStatus;
  priority: FollowupPriority;
  leadId?: string | null;
  opportunityId?: string | null;
  customerId?: string | null;
  assignedToId?: string | null;
  completedById?: string | null;
  completedAt?: string | null;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
}
