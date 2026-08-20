# Module Architecture & Manifest Specification

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Target:** Business Module Developers (CRM, Sales, Purchase, Inventory, Accounting, HR, etc.)

---

## 1. Standard Module Architecture

To allow multiple developers to build business modules simultaneously without conflicts, every module must follow a uniform, domain-driven structure.

```
server/src/modules/[module-name]/
├── manifest.json              # Module metadata, dependencies, and permissions
├── domain/                    # Pure business entities, domain types, value objects
│   ├── entities/              # Entity interfaces (e.g. Order, Quotation)
│   └── types/                 # Domain-specific enums, state definitions
├── application/               # Application orchestration and business use cases
│   ├── services/              # Business services (e.g. OrderCalculationService)
│   ├── dto/                   # Data Transfer Objects (inputs/outputs)
│   ├── mappers/               # Entity <-> DTO converters
│   └── use-cases/             # Complex transactional workflows
├── infrastructure/            # Data access and external integrations
│   ├── database/              # Drizzle ORM schemas and relations for this module
│   │   ├── schema.ts          # Table definitions with organization_id
│   │   └── relations.ts       # Foreign key and relational joins
│   └── repositories/          # Drizzle query implementations (tenant-scoped)
├── presentation/              # External interfaces (HTTP, Webhooks)
│   ├── controllers/           # Express request handlers
│   ├── routes/                # Express router declarations
│   ├── validators/            # Zod validation schemas
│   └── middleware/            # Module-specific middleware (if any)
├── permissions/               # Permission declarations contributed by this module
│   └── permissions.ts         # Array of permission keys & descriptions
├── events/                    # Event publishers and event subscribers
│   ├── publishers/            # Typed event dispatchers
│   └── subscribers/           # Event listeners subscribing to other modules
├── migrations/                # Drizzle migration files specific to this module
└── index.ts                   # Public API & entry point for the module
```

---

## 2. Layer Responsibilities & Contracts

| Layer | Responsibility | Allowed Dependencies | Prohibited Actions |
| :--- | :--- | :--- | :--- |
| **Domain** | Core business rules, invariants, validation logic, entity definitions. | None (pure TypeScript). | No database calls, no HTTP calls, no framework dependencies. |
| **Application** | Orchestrating use cases, invoking repositories, emitting domain events, calculating business totals. | Domain layer, Platform service contracts (Events, Audit, Files, Notifs). | No direct HTTP `req`/`res` manipulation. |
| **Infrastructure** | Drizzle ORM table definitions, SQL queries, database transactions. | Drizzle ORM, Domain layer, Database pool. | Must NEVER query tables without `organization_id` tenant scoping. |
| **Presentation** | Parsing HTTP requests, running Zod validation, mapping responses using `ApiResponse`. | Application layer, Presentation validators, Express types. | No direct SQL queries in controllers. |
| **Permissions** | Declaring granular permission strings contributed to the Platform. | Platform Permission Types. | No runtime mutating of system permissions. |
| **Events** | Publishing domain events and handling subscribed events. | Platform Event Bus contract, Application layer. | No cross-module direct imports. |

---

## 3. Module Manifest Specification

Every module MUST include a `manifest.json` (or `manifest.ts`) in its root directory. The Platform uses this manifest for discovery, validation, dependency checking, and capability registration.

### 3.1. Manifest Schema Definition

```typescript
export interface ModuleManifest {
  /** Unique snake_case or kebab-case identifier (e.g. "sales", "crm", "inventory") */
  name: string;

  /** Human-readable module name for UI displays */
  displayName: string;

  /** Semantic version string (SemVer, e.g. "1.0.0") */
  version: string;

  /** Module classification */
  type: 'core' | 'module' | 'plugin' | 'industry-pack';

  /** Short description of the business capability */
  description: string;

  /** Module author or development team */
  author: string;

  /** List of module dependencies required before this module can activate */
  dependencies: string[];

  /** Compatibility constraints */
  compatibility: {
    platformVersion: string; // e.g. "^1.0.0"
    nodeVersion?: string;
  };

  /** Declared permission strings contributed to the RBAC registry */
  permissions: Array<{
    key: string;            // e.g. "sales.order.create"
    name: string;           // e.g. "Create Sales Orders"
    description: string;    // e.g. "Allows creating quotations and sales orders"
    group: string;          // e.g. "Sales Orders"
  }>;

  /** Declared navigation items for the frontend sidebar */
  navigation?: Array<{
    id: string;
    label: string;
    path: string;
    icon: string;
    permission?: string;
    order?: number;
    children?: Array<{
      id: string;
      label: string;
      path: string;
      permission?: string;
    }>;
  }>;

  /** Declared settings schemas contributed by this module */
  settings?: Array<{
    key: string;
    type: 'string' | 'number' | 'boolean' | 'select' | 'json';
    label: string;
    defaultValue: any;
    options?: Array<{ label: string; value: any }>;
  }>;

  /** Declared domain events published by this module */
  publishedEvents?: string[];

  /** Declared domain events subscribed to by this module */
  subscribedEvents?: string[];
}
```

### 3.2. Concrete Manifest Example (`sales/manifest.json`)

```json
{
  "name": "sales",
  "displayName": "Sales Management",
  "version": "1.0.0",
  "type": "module",
  "description": "Quotations, Sales Orders, Pricing rules, and Invoicing triggers",
  "author": "Sales Domain Team",
  "dependencies": ["crm", "inventory"],
  "compatibility": {
    "platformVersion": ">=1.0.0"
  },
  "permissions": [
    {
      "key": "sales.order.view",
      "name": "View Sales Orders",
      "description": "View sales orders and quotation details",
      "group": "Sales Orders"
    },
    {
      "key": "sales.order.create",
      "name": "Create Sales Order",
      "description": "Create new sales quotations and orders",
      "group": "Sales Orders"
    },
    {
      "key": "sales.order.approve",
      "name": "Approve Sales Order",
      "description": "Approve sales orders over specified credit limits",
      "group": "Sales Orders"
    },
    {
      "key": "sales.order.delete",
      "name": "Delete Sales Order",
      "description": "Cancel or delete sales orders",
      "group": "Sales Orders"
    }
  ],
  "navigation": [
    {
      "id": "sales-menu",
      "label": "Sales",
      "path": "/sales",
      "icon": "shopping-cart",
      "permission": "sales.order.view",
      "order": 20,
      "children": [
        {
          "id": "sales-orders",
          "label": "Orders",
          "path": "/sales/orders",
          "permission": "sales.order.view"
        },
        {
          "id": "sales-quotations",
          "label": "Quotations",
          "path": "/sales/quotations",
          "permission": "sales.order.view"
        }
      ]
    }
  ],
  "settings": [
    {
      "key": "sales.default_payment_terms_days",
      "type": "number",
      "label": "Default Payment Terms (Days)",
      "defaultValue": 30
    },
    {
      "key": "sales.require_manager_approval_over",
      "type": "number",
      "label": "Require Manager Approval For Orders Over",
      "defaultValue": 10000
    }
  ],
  "publishedEvents": [
    "sales.quotation.created",
    "sales.quotation.approved",
    "sales.order.created",
    "sales.order.approved",
    "sales.order.cancelled"
  ],
  "subscribedEvents": [
    "crm.lead.converted",
    "inventory.stock.updated"
  ]
}
```

---

## 4. Supported Module Types

1. **`core`**: Foundational business infrastructure modules provided out-of-the-box (e.g. Base Settings, Master Data). Cannot be disabled.
2. **`module`**: Standard domain modules (CRM, Sales, Purchase, Inventory, Accounting, HR). Can be enabled/disabled per tenant.
3. **`plugin`**: Optional third-party or internal add-on extensions (e.g. Stripe Payment Gateway, WhatsApp Messaging Integration).
4. **`industry-pack`**: Vertical configuration packs bundle-tailored for specific industries (e.g. `retail-pos-pack`, `healthcare-clinic-pack`, `manufacturing-discrete-pack`).

---

## 5. Module Entry Point (`index.ts`)

Every module must export a uniform interface from `index.ts`:

```typescript
import { Router } from 'express';
import manifest from './manifest.json';
import { salesRoutes } from './presentation/routes/sales.routes';
import { registerSalesEventSubscribers } from './events/subscribers';

export interface ModuleExport {
  manifest: typeof manifest;
  router: Router;
  initializeSubscribers?: (eventBus: any) => void;
}

export const SalesModule: ModuleExport = {
  manifest,
  router: salesRoutes,
  initializeSubscribers: (eventBus) => registerSalesEventSubscribers(eventBus),
};

export default SalesModule;
```
