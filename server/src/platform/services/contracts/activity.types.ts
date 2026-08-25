/**
 * Platform Activity Timeline Service Contracts
 */

export interface ActivityRecordInput {
  organizationId: string;
  actorUserId?: string | null;
  module: string;
  entityType: string;
  entityId: string;
  activityType: string;
  title: string;
  description?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface ActivityRecord extends ActivityRecordInput {
  id: string;
  createdAt: Date | string;
}

export interface ActivityQueryOptions {
  module?: string;
  entityType?: string;
  entityId?: string;
  activityType?: string;
  page?: number;
  limit?: number;
}

export interface IActivityService {
  record(input: ActivityRecordInput): Promise<ActivityRecord>;
  getEntityTimeline(
    organizationId: string,
    entityType: string,
    entityId: string
  ): Promise<ActivityRecord[]>;
  list(
    organizationId: string,
    options?: ActivityQueryOptions
  ): Promise<{ items: ActivityRecord[]; total: number }>;
}
