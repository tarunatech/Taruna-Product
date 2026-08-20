/**
 * TarunaERP Notification Engine Contracts
 */

export type NotificationChannel = 'in_app' | 'email' | 'sms' | 'push' | 'whatsapp';

export type NotificationPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface SendNotificationRequest {
  organizationId: string;
  recipientId: string;
  channel: NotificationChannel | 'auto';
  priority?: NotificationPriority;
  template: string;
  data: Record<string, unknown>;
  customContent?: {
    title: string;
    body: string;
    actionUrl?: string;
  };
}

export interface InAppNotificationDto {
  id: string;
  organizationId: string;
  userId: string;
  title: string;
  body: string;
  actionUrl?: string;
  channel: NotificationChannel;
  priority: NotificationPriority;
  isRead: boolean;
  readAt?: Date | string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: Date | string;
}

export interface INotificationService {
  send(notification: SendNotificationRequest): Promise<{ id: string; status: 'QUEUED' | 'SENT' }>;
  sendBulk(
    notifications: SendNotificationRequest[]
  ): Promise<Array<{ id: string; status: string }>>;
  markAsRead(notificationId: string, userId: string, organizationId: string): Promise<void>;
}
