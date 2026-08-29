# Platform Notification Engine Contract

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Layer:** Platform Communications & Multi-Channel Dispatch

---

## 1. Overview & Principles

Business modules must be able to trigger user communications (e.g. "Low stock alert", "Invoice overdue", "Leave approved") without knowing the underlying delivery providers (e.g. SendGrid, AWS SES, Twilio, Firebase Cloud Messaging, WhatsApp Cloud API, Pusher).

### Golden Rule:
> **Business modules request notifications via abstract channel types and templates.**  
> The Platform handles template rendering, provider selection, user preference resolution, batching, and delivery tracking.

```
+-------------------------------------------------------------------+
|                        Business Modules                           |
|      (Sales: Order Confirmation, HR: Leave Request, CRM: Lead)    |
+-------------------------------------------------------------------+
                                  |
                                  | Requests Notification
                                  v
+-------------------------------------------------------------------+
|                   PLATFORM NOTIFICATION ENGINE                    |
|   (User Channel Preferences -> Template Engine -> Dispatch Queue) |
+-------------------------------------------------------------------+
                                  |
    +---------------+-------------+-------------+---------------+
    |               |             |             |               |
    v               v             v             v               v
[ In-App ]      [ Email ]      [ SMS ]       [ Push ]     [ WhatsApp ]
(WebSocket/DB)  (SendGrid/SES) (Twilio/AWS)  (FCM/APNS)   (Meta API)
```

---

## 2. Notification Channels

The Platform supports 5 standard notification channels:
1. **`in_app`**: Persisted in the `notifications` database table and pushed via WebSockets / SSE to the frontend header bell icon.
2. **`email`**: Rendered HTML email sent via configured SMTP / transactional email provider.
3. **`sms`**: Short text message for urgent OTPs or critical alerts.
4. **`push`**: Mobile and browser Web Push notifications.
5. **`whatsapp`**: Business WhatsApp template messaging.

---

## 3. Notification Interface Contract

```typescript
export type NotificationChannel = 'in_app' | 'email' | 'sms' | 'push' | 'whatsapp';

export interface SendNotificationRequest {
  /** Target organization boundary */
  organizationId: string;

  /** Recipient User ID (or external customer ID if external channel) */
  recipientId: string;

  /** Target channel or 'auto' (resolves based on user preferences) */
  channel: NotificationChannel | 'auto';

  /** Notification category/priority */
  priority?: 'low' | 'normal' | 'high' | 'urgent';

  /** Identifier of registered notification template */
  template: string;

  /** Dynamic data passed into template placeholders */
  data: Record<string, any>;

  /** Optional direct title/body override if not using template */
  customContent?: {
    title: string;
    body: string;
    actionUrl?: string;
  };
}

export interface INotificationService {
  /** Send or queue a single notification */
  send(notification: SendNotificationRequest): Promise<{ id: string; status: 'QUEUED' | 'SENT' }>;

  /** Send bulk notification to a list of users */
  sendBulk(notifications: SendNotificationRequest[]): Promise<Array<{ id: string; status: string }>>;

  /** Mark an in-app notification as read */
  markAsRead(notificationId: string, userId: string, organizationId: string): Promise<void>;
}
```

---

## 4. Usage Example in a Business Module

```typescript
export class SalesOrderService {
  constructor(private notificationService: INotificationService) {}

  async notifyOrderApproved(order: SalesOrder, context: RequestContext) {
    // Business module simply declares the notification request
    await this.notificationService.send({
      organizationId: context.organizationId,
      recipientId: order.createdById,
      channel: 'in_app',
      priority: 'high',
      template: 'sales.order.approved',
      data: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        totalAmount: order.totalAmount,
        approvedByName: context.userName,
      },
      customContent: {
        title: `Order ${order.orderNumber} Approved`,
        body: `Your order for $${order.totalAmount} has been approved by ${context.userName}.`,
        actionUrl: `/sales/orders/${order.id}`,
      }
    });
  }
}
```

---

## 5. In-App Notification Database Schema (Platform Owned)

```typescript
import { pgTable, text, timestamp, uuid, boolean, jsonb } from 'drizzle-orm/pg-core';
import { organizations } from './organizations';
import { users } from './users';

export const notifications = pgTable('notifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  actionUrl: text('action_url'),
  channel: text('channel').default('in_app').notNull(),
  priority: text('priority', { enum: ['low', 'normal', 'high', 'urgent'] }).default('normal').notNull(),
  isRead: boolean('is_read').default(false).notNull(),
  readAt: timestamp('read_at'),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
```
