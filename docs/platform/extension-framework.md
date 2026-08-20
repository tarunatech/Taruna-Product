# Extension & Plugin Framework Contract

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Layer:** Platform Extensibility & Plugin Architecture

---

## 1. Vision & Architecture

TarunaERP is designed to evolve into a pluggable Business OS (similar to Odoo/Shopify app ecosystems). The **Extension Framework** defines the formal integration contracts through which internal business modules, third-party plugins, and industry packs attach to the core platform without editing core source files.

```
+-------------------------------------------------------------------------+
|                              PLUGIN CONTAINER                           |
|  Manifest | Backend Routes | Frontend Slots | Permissions | Migrations  |
+-------------------------------------------------------------------------+
                                    │
                                    ▼ Registers with Platform
+-------------------------------------------------------------------------+
|                      PLATFORM EXTENSION REGISTRIES                      |
|                                                                         |
|  [1] Route Registry         [2] Permission Registry   [3] Menu Registry |
|  [4] Event Bus Handlers     [5] Settings Registry     [6] DB Migrations |
|  [7] Workflow Triggers      [8] Workflow Actions      [9] UI Slots/Hooks|
+-------------------------------------------------------------------------+
```

---

## 2. Capabilities Contributed by a Plugin / Module

Every module or extension can register any of the following 10 capabilities:

| # | Capability | Description & Registration Mechanism |
| :--- | :--- | :--- |
| **1** | **API Routes** | Express routers mounted under `/api/v1/:moduleName` with auto-attached tenant/auth middleware. |
| **2** | **Permissions** | Granular permission keys registered with RBAC engine (e.g. `pos.cash.reconcile`). |
| **3** | **Menu Navigation** | Sidebar and sub-navigation links injected into App Shell based on user permissions. |
| **4** | **Event Publishers & Subscribers** | Subscriptions to domain events (e.g. listen to `sales.order.paid`) and declarations of published events. |
| **5** | **Settings Schemas** | Configurable settings schemas editable in the Platform Settings UI. |
| **6** | **Database Migrations** | Drizzle ORM migration files executed within the tenant database schema. |
| **7** | **Background Jobs** | Periodic or asynchronous worker jobs (e.g. nightly sync, invoice aging calc). |
| **8** | **Workflow Triggers** | Event triggers exposed to the Workflow Engine (e.g. "When Quotation > $50k"). |
| **9** | **Workflow Actions** | Automation actions exposed to Workflow Engine (e.g. "Send Slack Alert", "Hold Order"). |
| **10** | **UI Extension Points (Slots)** | React components mounted into predefined UI slots (e.g. "Customer Profile Extra Tabs", "Order Action Menu Item"). |

---

## 3. Standard Plugin Directory Layout

```
plugins/[plugin-name]/
├── manifest.json              # Plugin identity, version, dependencies, capabilities
├── backend/
│   ├── routes/                # Express router
│   ├── services/              # Business logic
│   ├── subscribers/           # Event listeners
│   └── jobs/                  # Cron/background jobs
├── frontend/
│   ├── pages/                 # Full React page components
│   ├── slots/                 # Slot injection components
│   └── routes.tsx             # React Router slice
├── permissions/
│   └── index.ts               # Contributed permission keys
├── settings/
│   └── schema.json            # Settings definition
└── migrations/
    └── *.sql                  # Database migrations
```

---

## 4. UI Extension Points (Slot System)

The Platform Frontend Shell provides designated **Extension Slots** allowing plugins to inject UI components dynamically:

### Standard Available Slots:
- `header.actions`: Quick actions in top navbar (e.g. POS Quick Sale button).
- `customer.profile.tabs`: Additional tabs on Customer View page (e.g. "Loyalty Points Tab").
- `sales.order.actions`: Extra buttons in Order Details header (e.g. "Export to Custom Courier").
- `dashboard.widgets`: Custom metric cards on the main dashboard.

### Example Slot Usage in React:

```tsx
// Core Platform Component
export const CustomerProfilePage = ({ customerId }) => {
  return (
    <div>
      <CustomerOverview customerId={customerId} />
      
      {/* Extension Slot rendering all plugins registered for this target */}
      <ExtensionSlot name="customer.profile.tabs" props={{ customerId }} />
    </div>
  );
};
```

---

## 5. Plugin Lifecycle Contract

Plugins transition through formal lifecycle states managed by the Platform:

```
[ UNINSTALLED ] ──▶ install() ──▶ [ INSTALLED / INACTIVE ] ──▶ activate() ──▶ [ ACTIVE ]
                                                                                │
[ DELETED ]     ◀── uninstall() ◀── [ INACTIVE ] ◀─────────── deactivate() ◀────┘
```

1. **`install()`**: Runs initial database migrations, creates default settings, registers permissions.
2. **`activate()`**: Mounts API routes, registers event subscribers, enables UI menus and slots.
3. **`deactivate()`**: Unmounts routes and event listeners, hides UI elements; preserves database tables.
4. **`uninstall()`**: Cleans up settings, drops or archives plugin tables (subject to safety confirmations).
