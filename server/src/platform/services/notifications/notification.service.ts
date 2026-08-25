import { eq, and, desc, count } from 'drizzle-orm';
import { db } from '../../../database/db';
import { platformNotifications } from '../../../database/schema/platform/platformNotifications';
import {
  INotificationService,
  CreateNotificationInput,
  NotificationRecord,
  NotificationQueryOptions,
} from '../contracts/notification.types';
import { logger } from '../../../common/utils/logger';

export class NotificationService implements INotificationService {
  constructor(private database = db) {}

  async create(input: CreateNotificationInput): Promise<NotificationRecord> {
    if (!input.organizationId || !input.recipientUserId || !input.title || !input.body) {
      throw new Error('NotificationService: organizationId, recipientUserId, title, and body are required.');
    }

    const [saved] = await this.database
      .insert(platformNotifications)
      .values({
        organizationId: input.organizationId,
        recipientUserId: input.recipientUserId,
        title: input.title,
        body: input.body,
        type: input.type || 'system',
        channel: input.channel || 'in_app',
        priority: input.priority || 'normal',
        isRead: false,
        metadata: input.metadata ?? null,
      })
      .returning();

    logger.debug(`[NotificationService] Created notification for user ${input.recipientUserId}`, {
      organizationId: input.organizationId,
      notificationId: saved.id,
      type: saved.type,
    });

    return {
      id: saved.id,
      organizationId: saved.organizationId,
      recipientUserId: saved.recipientUserId,
      title: saved.title,
      body: saved.body,
      type: saved.type,
      channel: saved.channel,
      priority: saved.priority,
      isRead: saved.isRead,
      readAt: saved.readAt,
      metadata: saved.metadata as Record<string, unknown> | null,
      createdAt: saved.createdAt,
    };
  }

  async list(
    organizationId: string,
    userId: string,
    options?: NotificationQueryOptions
  ): Promise<{ items: NotificationRecord[]; total: number; unreadCount: number }> {
    const page = Math.max(1, options?.page || 1);
    const limit = Math.min(100, Math.max(1, options?.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [
      eq(platformNotifications.organizationId, organizationId),
      eq(platformNotifications.recipientUserId, userId),
    ];

    if (options?.isRead !== undefined) {
      conditions.push(eq(platformNotifications.isRead, options.isRead));
    }

    const whereClause = and(...conditions);

    const [countResult] = await this.database
      .select({ total: count() })
      .from(platformNotifications)
      .where(whereClause);

    const unreadCount = await this.getUnreadCount(organizationId, userId);

    const rows = await this.database
      .select()
      .from(platformNotifications)
      .where(whereClause)
      .orderBy(desc(platformNotifications.createdAt))
      .limit(limit)
      .offset(offset);

    const items: NotificationRecord[] = rows.map((r) => ({
      id: r.id,
      organizationId: r.organizationId,
      recipientUserId: r.recipientUserId,
      title: r.title,
      body: r.body,
      type: r.type,
      channel: r.channel,
      priority: r.priority,
      isRead: r.isRead,
      readAt: r.readAt,
      metadata: r.metadata as Record<string, unknown> | null,
      createdAt: r.createdAt,
    }));

    return {
      items,
      total: Number(countResult?.total || 0),
      unreadCount,
    };
  }

  async getUnreadCount(organizationId: string, userId: string): Promise<number> {
    const [result] = await this.database
      .select({ count: count() })
      .from(platformNotifications)
      .where(
        and(
          eq(platformNotifications.organizationId, organizationId),
          eq(platformNotifications.recipientUserId, userId),
          eq(platformNotifications.isRead, false)
        )
      );

    return Number(result?.count || 0);
  }

  async markAsRead(id: string, organizationId: string, userId: string): Promise<boolean> {
    const updated = await this.database
      .update(platformNotifications)
      .set({
        isRead: true,
        readAt: new Date(),
      })
      .where(
        and(
          eq(platformNotifications.id, id),
          eq(platformNotifications.organizationId, organizationId),
          eq(platformNotifications.recipientUserId, userId)
        )
      )
      .returning();

    return updated.length > 0;
  }

  async markAllAsRead(organizationId: string, userId: string): Promise<number> {
    const updated = await this.database
      .update(platformNotifications)
      .set({
        isRead: true,
        readAt: new Date(),
      })
      .where(
        and(
          eq(platformNotifications.organizationId, organizationId),
          eq(platformNotifications.recipientUserId, userId),
          eq(platformNotifications.isRead, false)
        )
      )
      .returning();

    return updated.length;
  }
}

export const platformNotificationService = new NotificationService();
