# Platform Services Architecture & Developer Guide

## Overview

Platform Services in TarunaERP provide reusable, tenant-isolated, transaction-safe utilities that modular business packages (such as CRM, Sales, Inventory, Purchase, Accounting, HR, etc.) can consume through standard interfaces exposed via `ModuleContext.services`.

---

## Service Catalog

```
                                  ┌───────────────────────────┐
                                  │       ModuleContext       │
                                  │   (context.services.*)    │
                                  └─────────────┬─────────────┘
                                                │
         ┌───────────────┬──────────────────────┼──────────────────────┬────────────────┐
         ▼               ▼                      ▼                      ▼                ▼
┌─────────────────┐ ┌──────────────┐ ┌────────────────────┐ ┌───────────────────┐ ┌───────────────────┐
│ SequenceService │ │ AuditService │ │  SettingsService   │ │NotificationService│ │ AttachmentService │
│ (PostgreSQL     │ │ (Immutable   │ │  (Tenant-Scoped    │ │(Multi-channel     │ │ (Storage Provider │
│  Atomic UPSERT) │ │  Audit Logs) │ │   Key/Value JSONB) │ │ In-App Alerts)    │ │  Abstraction)     │
└─────────────────┘ └──────────────┘ └────────────────────┘ └───────────────────┘ └───────────────────┘
```

### 1. Sequence / Numbering Service (`ISequenceService`)
- **Purpose**: Generates guaranteed gapless, collision-free, formatted sequential identifiers for ERP documents (e.g. Sales Orders `SO-00001`, Quotations `QT-00123`, Invoices `INV-00045`).
- **Concurrency Safety**: Employs an atomic PostgreSQL single-statement UPSERT:
  ```sql
  INSERT INTO platform_sequences (organization_id, key, prefix, next_number, padding, updated_at)
  VALUES ($orgId, $key, $prefix, $nextVal, $padding, NOW())
  ON CONFLICT (organization_id, key)
  DO UPDATE SET next_number = platform_sequences.next_number + 1, updated_at = NOW()
  RETURNING prefix, (next_number - 1) AS issued_number, padding;
  ```
- **Tenant Isolation**: Sequences are scoped by `(organization_id, key)`. Different tenants maintain independent counters.

### 2. Audit Log Service (`IAuditService`)
- **Purpose**: Records immutable compliance and operational audit trails for business entities.
- **Fields**: `organizationId`, `actorUserId`, `module`, `action`, `entityType`, `entityId`, `correlationId`, `oldValues`, `newValues`, `ipAddress`, `userAgent`.
- **Querying**: Provides structured entity history and paginated audit queries filtered by module, actor, entity, and action.

### 3. Organization Settings Service (`ISettingsService`)
- **Purpose**: Stores and retrieves tenant-scoped and module-specific configurations as structured JSONB documents.
- **API**:
  - `get<T>(organizationId, key, defaultValue?)`: Retrieves a value with fallback.
  - `set(organizationId, module, key, value)`: Upserts key-value setting.
  - `getModuleSettings(organizationId, module)`: Returns all settings for a module.
  - `getAll(organizationId)`: Returns a flat dictionary of all settings for the organization.

### 4. Notification Service (`INotificationService`)
- **Purpose**: Handles in-app alerts and notifications dispatched across the platform.
- **Features**: Tracks read/unread states, recipient user scoping, tenant boundary enforcement, priority levels, and batch mark-as-read operations.

### 5. Attachment & Storage Service (`IAttachmentService`)
- **Purpose**: Manages file attachments associated with business entities with a decoupled storage provider abstraction (`IStorageProvider`).
- **Providers**: `LocalStorageProvider` (local/dev buffer map or disk) and cloud-ready for S3/MinIO.
- **Tenant Isolation**: Enforces storage key isolation (`org_<organizationId>/...`) and database access controls.

### 6. Activity / Timeline Service (`IActivityService`)
- **Purpose**: Tracks chronological customer and business interaction timelines (e.g. calls, meetings, notes, status milestones).

---

## Consuming Services in Business Modules

Platform services are automatically injected into each module during lifecycle execution:

```typescript
import { PlatformModule, ModuleContext } from '../../platform/modules/contracts/module.types';

export const salesModule: PlatformModule = {
  id: 'sales',
  name: 'Sales Management',
  version: '1.0.0',

  async initialize(context: ModuleContext) {
    // Generate order number atomically
    const orderNumber = await context.services.sequence.next({
      organizationId: 'tenant-uuid',
      key: 'sales.order',
      prefix: 'SO-',
      padding: 5,
    });

    // Record audit event
    await context.services.audit.log({
      organizationId: 'tenant-uuid',
      actorUserId: 'user-uuid',
      module: 'sales',
      action: 'CREATE',
      entityType: 'order',
      entityId: 'so-12345',
      newValues: { orderNumber, totalAmount: 1500 },
    });
  },
};
```

---

## HTTP API Surface

Platform services expose administrative and inspection endpoints under `/api/v1/platform/*`:

| Endpoint | Method | Permission | Description |
| :--- | :--- | :--- | :--- |
| `/api/v1/platform/audit-logs` | `GET` | `platform.audit.view` | Paginated audit log inspection |
| `/api/v1/platform/settings` | `GET` | `platform.settings.view` | Retrieve tenant configuration dictionary |
| `/api/v1/platform/settings/:key` | `GET` | `platform.settings.view` | Retrieve single setting |
| `/api/v1/platform/settings/:key` | `PUT` | `platform.settings.update` | Update or create a setting |
| `/api/v1/platform/notifications` | `GET` | `platform.notification.view` | Retrieve current user's notifications |
| `/api/v1/platform/notifications/unread-count` | `GET` | `platform.notification.view` | Unread notifications count |
| `/api/v1/platform/notifications/:id/read` | `PATCH` | `platform.notification.update` | Mark single notification as read |
| `/api/v1/platform/notifications/read-all` | `PATCH` | `platform.notification.update` | Mark all notifications as read |
| `/api/v1/platform/attachments` | `POST` | `platform.attachment.create` | Upload attachment |
| `/api/v1/platform/attachments/:id` | `GET` | `platform.attachment.view` | Get attachment metadata |
| `/api/v1/platform/attachments/:id/download` | `GET` | `platform.attachment.view` | Download raw attachment buffer |
| `/api/v1/platform/attachments/:id` | `DELETE` | `platform.attachment.delete` | Delete attachment |
| `/api/v1/platform/activities` | `GET` | `platform.activity.view` | Paginated entity activity timeline |
