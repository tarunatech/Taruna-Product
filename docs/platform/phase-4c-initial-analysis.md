# Phase 4C Initial Analysis: Reusable Platform Services

**Date:** 2026-08-24  
**Status:** In Progress  
**Milestone:** Phase 4C — Platform Services Foundation  
**Platform:** TarunaERP Modular Monolith

---

## 1. Executive Summary & Existing System Analysis

### 1.1 Existing Architecture Baseline
- **Phases 0–4B Status:** Fully completed and validated (128/128 tests passing, 0 TypeScript errors).
- **Subsystems Active:**
  - `PlatformModuleRegistry` (Phase 4A)
  - `InMemoryEventBus` (Phase 4B)
  - `PermissionRegistry` (Phase 3)
  - `requireAuth` & `requireOrganization` (Phase 2)
  - `ModuleContext` provides `logger`, `database`, `permissionRegistry`, `config`, `moduleRegistry`, `eventBus`.

### 1.2 Existing Platform Contracts Inspection (`server/src/platform/contracts/`)
1. **Audit Contracts (`contracts/audit/audit.types.ts`):** Defines `AuditLogEntry`, `AuditAction`, `IAuditService`. Missing schema and concrete repository/service implementation.
2. **Settings Contracts (`contracts/settings/settings.types.ts`):** Defines `SettingsScope`, `SettingDefinition`, `SettingRecord`, `ISettingsService`. Missing schema and concrete service implementation.
3. **Notification Contracts (`contracts/notifications/notification.types.ts`):** Defines `NotificationChannel`, `SendNotificationRequest`, `InAppNotificationDto`, `INotificationService`. Missing schema and in-app delivery implementation.
4. **File / Attachment Contracts (`contracts/files/file.types.ts`):** Defines `UploadFileInput`, `FileMetadataDto`, `IFileService`. Missing schema, storage adapter, and attachment entity tracking.
5. **Missing Contracts:**
   - Sequence / Numbering Service (`ISequenceService`).
   - Activity / Timeline Service (`IActivityService`).

---

## 2. Platform Services Architecture & Scope

```
                                  PLATFORM SERVICES
                                         │
       ┌───────────────┬─────────────────┼─────────────────┬─────────────────┐
       ▼               ▼                 ▼                 ▼                 ▼
  Audit Service  Sequence Service  Settings Service Notification Svc Attachment Svc Activity Svc
 (Compliance Log) (Atomic Number) (Tenant Settings) (In-App Alerts)  (Metadata & FS) (Entity Timeline)
```

### 2.1 Service Overview

| Service | Primary Responsibility | Storage / Persistence | Concurrency / Safety |
| :--- | :--- | :--- | :--- |
| **Audit Log Service** | Immutable security and compliance action logging | `platform_audit_logs` | Tenant-scoped, sanitized metadata |
| **Sequence Service** | Atomic, unique document numbering (`SO-00001`, `QT-00001`) | `platform_sequences` | PostgreSQL atomic `ON CONFLICT DO UPDATE` |
| **Organization Settings** | Tenant-specific config & defaults (`currency`, `timezone`) | `platform_settings` | JSONB key/value with unique tenant index |
| **Notification Service** | In-app user notifications, unread counts, mark-as-read | `platform_notifications` | Tenant & recipient isolated, event-reactive |
| **Attachment Service** | File upload metadata, storage provider abstraction | `platform_attachments` | Local dev adapter + tenant authorization |
| **Activity Service** | Entity timeline & business interactions tracking | `platform_activities` | Generic entity timeline (`entityType`, `entityId`) |

---

## 3. Integration with ModuleContext

We will extend `ModuleContext` with a unified `services` container:

```typescript
export interface PlatformServices {
  audit: IAuditService;
  sequence: ISequenceService;
  settings: ISettingsService;
  notifications: INotificationService;
  attachments: IAttachmentService;
  activities: IActivityService;
}

export interface ModuleContext {
  logger: typeof logger;
  database: typeof db;
  permissionRegistry: { ... };
  config: typeof config;
  moduleRegistry: IModuleRegistry;
  eventBus: IEventBus;
  services: PlatformServices;
}
```

Business modules access platform services strictly via `context.services.<service>` without importing internal repositories or database schemas.

---

## 4. Multi-Tenant Safety & Data Isolation Rules

1. Every platform service table includes `organization_id (UUID NOT NULL)` with foreign key cascade to `organizations(id)`.
2. Indexes on `organization_id` and composite indexes on `(organization_id, entity_type, entity_id)` or `(organization_id, key)`.
3. Services strictly require `organizationId` for all reads, writes, and mutations.
4. HTTP routes for platform services enforce `requireAuth` + `requireOrganization` + `requirePermission`.

---

## 5. Event Bus Integration Patterns

- **Notification Reaction:** Platform notification handlers can subscribe to domain events (e.g. `sales.order.approved` ➔ create in-app notification).
- **Audit Logging:** Modules can log explicitly via `context.services.audit.log(...)` or through audit event subscribers.
- **Activity Recording:** High-level business milestones record activity entries via `context.services.activities.record(...)`.

---

## 6. Implementation Plan & Steps

1. **Step 1: Database Schemas (`server/src/database/schema/platform/`):**
   - `platformAuditLogs.ts`
   - `platformSequences.ts`
   - `platformSettings.ts`
   - `platformNotifications.ts`
   - `platformAttachments.ts`
   - `platformActivities.ts`
   - Export in `server/src/database/schema/index.ts`.
2. **Step 2: Service Contracts & Errors (`server/src/platform/services/`):**
   - Define contracts for Sequence, Settings, Notification, Attachment, Activity, and Audit.
3. **Step 3: Concrete Service Implementations:**
   - `AuditService`
   - `SequenceService` (Atomic SQL increment)
   - `SettingsService`
   - `NotificationService`
   - `AttachmentService` (with `LocalStorageProvider`)
   - `ActivityService`
4. **Step 4: Platform Services Container & ModuleContext Integration:**
   - Create `platformServices` singleton and wire into `ModuleContext` in `moduleBootstrap.ts`.
5. **Step 5: Platform HTTP Routes & RBAC Permissions:**
   - `/api/v1/platform/audit-logs`
   - `/api/v1/platform/settings`
   - `/api/v1/platform/notifications`
   - `/api/v1/platform/attachments`
   - `/api/v1/platform/activities`
6. **Step 6: Comprehensive Automated Test Suite:**
   - `server/tests/phase-4c-platform-services.test.ts`
7. **Step 7: Verification & Documentation:**
   - `docs/platform/platform-services.md`
   - `docs/platform/phase-4c-completion.md`
   - `docs/platform/phase-4c-walkthrough.md`
