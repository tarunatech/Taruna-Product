# Platform Audit Logging Contract

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Layer:** Platform Governance, Compliance & Security

---

## 1. Overview & Objectives

Enterprise ERP platforms require complete, tamper-evident traceability for critical financial, inventory, operational, and administrative actions. The Platform owns a centralized, append-only **Audit Logging Engine** that records *who* did *what*, *where*, *when*, and *what changed*.

---

## 2. Audit Log Schema Contract

The centralized `audit_logs` table is partitioned by `organization_id` and is strictly immutable (no `UPDATE` or `DELETE` operations permitted).

```typescript
import { pgTable, text, timestamp, uuid, jsonb } from 'drizzle-orm/pg-core';
import { organizations } from './organizations';
import { users } from './users';

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
  action: text('action', {
    enum: [
      'CREATE',
      'UPDATE',
      'DELETE',
      'APPROVE',
      'REJECT',
      'CANCEL',
      'POST',
      'LOGIN',
      'LOGOUT',
      'EXPORT',
      'IMPORT',
      'PERMISSION_CHANGE'
    ]
  }).notNull(),
  module: text('module').notNull(),                 // e.g. 'sales', 'inventory', 'accounting'
  entityType: text('entity_type').notNull(),         // e.g. 'sales_order', 'journal_entry'
  entityId: text('entity_id').notNull(),             // ID of the affected record
  oldValues: jsonb('old_values'),                    // Snapshot of changed fields before mutation
  newValues: jsonb('new_values'),                    // Snapshot of changed fields after mutation
  ipAddress: text('ip_address'),                     // Client IP address
  userAgent: text('user_agent'),                     // Client browser / device agent
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
```

---

## 3. Auditable Actions & Criteria

Every business module must emit audit entries for:

| Category | Typical Events / Actions |
| :--- | :--- |
| **Financial Operations** | Posting journal entries, modifying bank reconciliations, changing tax settings, adjusting prices. |
| **Inventory & Stock** | Manual stock write-offs, warehouse transfers, revaluation entries. |
| **Order & Document Lifecycles** | Sales/Purchase order approvals, cancellations, credit limit overrides. |
| **Security & Identity** | User logins, password resets, role permission updates, invite acceptances. |
| **Data Exports** | Downloading customer lists, exporting general ledger, bulk CSV downloads. |

---

## 4. Audit Service Interface Contract

Platform provides a unified `AuditService` interface for all business modules:

```typescript
export interface AuditLogEntry {
  organizationId: string;
  actorId: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'APPROVE' | 'REJECT' | 'CANCEL' | 'POST' | 'LOGIN' | 'LOGOUT' | 'EXPORT';
  module: string;
  entityType: string;
  entityId: string;
  oldValues?: Record<string, any>;
  newValues?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}

export interface IAuditService {
  /** Record an auditable event */
  log(entry: AuditLogEntry): Promise<void>;

  /** Query audit trail for a specific entity */
  getEntityHistory(organizationId: string, entityType: string, entityId: string): Promise<AuditLogEntry[]>;
}
```

### 4.1. Usage Example in a Business Service

```typescript
export class SalesOrderService {
  constructor(private auditService: IAuditService) {}

  async approveOrder(orderId: string, context: RequestContext) {
    const existing = await this.repo.findById(orderId, context.organizationId);
    const updated = await this.repo.updateStatus(orderId, 'APPROVED', context.organizationId);

    // Record audit trail
    await this.auditService.log({
      organizationId: context.organizationId,
      actorId: context.userId,
      action: 'APPROVE',
      module: 'sales',
      entityType: 'sales_order',
      entityId: orderId,
      oldValues: { status: existing.status },
      newValues: { status: updated.status, approvedBy: context.userId },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return updated;
  }
}
```

---

## 5. Security, Sanitization & Retention Rules

1. **Sensitive Data Sanitization:** Passwords, API tokens, credit card CVVs, and raw banking PINs MUST be redacted/omitted before writing to `oldValues` or `newValues`.
2. **Immutability:** The audit log table must never have `UPDATE` or `DELETE` API endpoints exposed. In production, database-level trigger restrictions will reject manual row modifications.
3. **Partitioning & Retention:** Large-scale deployments partition `audit_logs` by month or organization, with a default 7-year regulatory retention policy.
