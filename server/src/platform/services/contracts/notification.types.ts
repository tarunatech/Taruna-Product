/**
 * Platform Notification Service Contracts
 */

export interface CreateNotificationInput {
  organizationId: string;
  recipientUserId: string;
  title: string;
  body: string;
  type?: string;
  channel?: 'in_app' | 'email' | 'sms' | 'push' | 'whatsapp';
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  metadata?: Record<string, unknown> | null;
}

export interface NotificationRecord {
  id: string;
  organizationId: string;
  recipientUserId: string;
  title: string;
  body: string;
  type: string;
  channel: string;
  priority: string;
  isRead: boolean;
  readAt: Date | string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: Date | string;
}

export interface NotificationQueryOptions {
  isRead?: boolean;
  page?: number;
  limit?: number;
}

export interface INotificationService {
  create(input: CreateNotificationInput): Promise<NotificationRecord>;
  list(
    organizationId: string,
    userId: string,
    options?: NotificationQueryOptions
  ): Promise<{ items: NotificationRecord[]; total: number; unreadCount: number }>;
  getUnreadCount(organizationId: string, userId: string): Promise<number>;
  markAsRead(id: string, organizationId: string, userId: string): Promise<boolean>;
  markAllAsRead(organizationId: string, userId: string): Promise<number>;
}
