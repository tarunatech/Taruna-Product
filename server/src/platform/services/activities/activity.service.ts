import { eq, and, desc, count } from 'drizzle-orm';
import { db } from '../../../database/db';
import { platformActivities } from '../../../database/schema/platform/platformActivities';
import {
  IActivityService,
  ActivityRecordInput,
  ActivityRecord,
  ActivityQueryOptions,
} from '../contracts/activity.types';
import { logger } from '../../../common/utils/logger';

export class ActivityService implements IActivityService {
  constructor(private database = db) {}

  async record(input: ActivityRecordInput): Promise<ActivityRecord> {
    if (!input.organizationId || !input.entityType || !input.entityId || !input.title) {
      throw new Error('ActivityService: organizationId, entityType, entityId, and title are required.');
    }

    const [saved] = await this.database
      .insert(platformActivities)
      .values({
        organizationId: input.organizationId,
        actorUserId: input.actorUserId ?? null,
        module: input.module || 'system',
        entityType: input.entityType,
        entityId: input.entityId,
        activityType: input.activityType || 'NOTE',
        title: input.title,
        description: input.description ?? null,
        metadata: input.metadata ?? null,
      })
      .returning();

    logger.debug(`[ActivityService] Recorded activity "${input.title}" for ${input.entityType}:${input.entityId}`, {
      organizationId: input.organizationId,
      activityId: saved.id,
    });

    return {
      id: saved.id,
      organizationId: saved.organizationId,
      actorUserId: saved.actorUserId,
      module: saved.module,
      entityType: saved.entityType,
      entityId: saved.entityId,
      activityType: saved.activityType,
      title: saved.title,
      description: saved.description,
      metadata: saved.metadata as Record<string, unknown> | null,
      createdAt: saved.createdAt,
    };
  }

  async getEntityTimeline(
    organizationId: string,
    entityType: string,
    entityId: string
  ): Promise<ActivityRecord[]> {
    const rows = await this.database
      .select()
      .from(platformActivities)
      .where(
        and(
          eq(platformActivities.organizationId, organizationId),
          eq(platformActivities.entityType, entityType),
          eq(platformActivities.entityId, entityId)
        )
      )
      .orderBy(desc(platformActivities.createdAt));

    return rows.map((r) => ({
      id: r.id,
      organizationId: r.organizationId,
      actorUserId: r.actorUserId,
      module: r.module,
      entityType: r.entityType,
      entityId: r.entityId,
      activityType: r.activityType,
      title: r.title,
      description: r.description,
      metadata: r.metadata as Record<string, unknown> | null,
      createdAt: r.createdAt,
    }));
  }

  async list(
    organizationId: string,
    options?: ActivityQueryOptions
  ): Promise<{ items: ActivityRecord[]; total: number }> {
    const page = Math.max(1, options?.page || 1);
    const limit = Math.min(100, Math.max(1, options?.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [eq(platformActivities.organizationId, organizationId)];

    if (options?.module) {
      conditions.push(eq(platformActivities.module, options.module));
    }
    if (options?.entityType) {
      conditions.push(eq(platformActivities.entityType, options.entityType));
    }
    if (options?.entityId) {
      conditions.push(eq(platformActivities.entityId, options.entityId));
    }
    if (options?.activityType) {
      conditions.push(eq(platformActivities.activityType, options.activityType));
    }

    const whereClause = and(...conditions);

    const [countResult] = await this.database
      .select({ total: count() })
      .from(platformActivities)
      .where(whereClause);

    const rows = await this.database
      .select()
      .from(platformActivities)
      .where(whereClause)
      .orderBy(desc(platformActivities.createdAt))
      .limit(limit)
      .offset(offset);

    const items: ActivityRecord[] = rows.map((r) => ({
      id: r.id,
      organizationId: r.organizationId,
      actorUserId: r.actorUserId,
      module: r.module,
      entityType: r.entityType,
      entityId: r.entityId,
      activityType: r.activityType,
      title: r.title,
      description: r.description,
      metadata: r.metadata as Record<string, unknown> | null,
      createdAt: r.createdAt,
    }));

    return {
      items,
      total: Number(countResult?.total || 0),
    };
  }
}

export const platformActivityService = new ActivityService();
