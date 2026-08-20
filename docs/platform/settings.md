# Platform Settings Engine Contract

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Layer:** Platform Configuration & Preferences Management

---

## 1. Settings Hierarchy & Resolution Cascade

TarunaERP implements a 4-tier hierarchical settings resolution cascade. When a module requests the value of a setting, the Platform resolves it from top-specific to broad-default:

```
+-------------------------------------------------------------+
|                      1. USER SETTINGS                       |
|           (Theme, Date Format, Personal Notifications)      |
+-------------------------------------------------------------+
                              │
                              ▼ Fallback if not overridden
+-------------------------------------------------------------+
|                     2. MODULE SETTINGS                      |
|         (Sales: Default Margin; Inventory: Valuation Method)|
+-------------------------------------------------------------+
                              │
                              ▼ Fallback if not overridden
+-------------------------------------------------------------+
|                  3. ORGANIZATION SETTINGS                   |
|        (Org Currency, Fiscal Year Start, Tax Country)       |
+-------------------------------------------------------------+
                              │
                              ▼ Fallback if not overridden
+-------------------------------------------------------------+
|                    4. SYSTEM DEFAULTS                       |
|          (Global Fallback declared in Manifest/Schema)      |
+-------------------------------------------------------------+
```

---

## 2. Settings Database Schema Contract

Settings are stored in a key-value structure indexed by tenant and scope:

```typescript
import { pgTable, text, timestamp, uuid, jsonb, uniqueIndex } from 'drizzle-orm/pg-core';
import { organizations } from './organizations';

export const settings = pgTable(
  'settings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }), // Nullable for global system settings
    scope: text('scope', { enum: ['SYSTEM', 'ORGANIZATION', 'MODULE', 'USER'] }).notNull(),
    module: text('module').notNull(),                 // e.g. 'core', 'sales', 'inventory'
    key: text('key').notNull(),                       // e.g. 'sales.invoice_prefix'
    value: jsonb('value').notNull(),                  // Typed JSON payload
    userId: uuid('user_id'),                          // Nullable (only populated for USER scope)
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    scopedKeyIdx: uniqueIndex('settings_scope_key_idx').on(table.organizationId, table.scope, table.module, table.key, table.userId),
  })
);
```

---

## 3. Module Setting Registration Contract

Business modules declare their configurable settings inside their `manifest.json`:

```json
{
  "settings": [
    {
      "key": "sales.invoice_prefix",
      "type": "string",
      "label": "Invoice Number Prefix",
      "defaultValue": "INV-",
      "description": "Prefix prepended to generated invoice numbers"
    },
    {
      "key": "sales.auto_lock_orders",
      "type": "boolean",
      "label": "Auto-Lock Finalized Orders",
      "defaultValue": true,
      "description": "Prevent editing sales orders after approval"
    }
  ]
}
```

---

## 4. Platform SettingsService Interface Contract

```typescript
export interface ISettingsService {
  /** Get a resolved setting value (evaluating cascade: User -> Module -> Org -> System Default) */
  get<T = any>(key: string, organizationId: string, userId?: string): Promise<T>;

  /** Set an organization-level setting value */
  setOrganizationSetting(organizationId: string, module: string, key: string, value: any): Promise<void>;

  /** Set a user-specific preference */
  setUserPreference(userId: string, organizationId: string, module: string, key: string, value: any): Promise<void>;

  /** Get all settings registered for a specific module */
  getModuleSettings(module: string, organizationId: string): Promise<Record<string, any>>;
}
```

---

## 5. Usage in a Business Service

```typescript
export class SalesInvoiceService {
  constructor(private settingsService: ISettingsService) {}

  async generateInvoiceNumber(context: RequestContext): Promise<string> {
    // Read prefix from settings (resolves Org override -> Module default)
    const prefix = await this.settingsService.get<string>('sales.invoice_prefix', context.organizationId);
    const nextSeq = 1001; // Obtained from sequence generator
    return `${prefix}${nextSeq}`;
  }
}
```
