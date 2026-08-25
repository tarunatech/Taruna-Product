# Module Architecture & Lifecycle Specification

**Date:** 2026-08-24  
**Status:** Approved Platform Architecture (Phase 4A Completed)  
**Milestone:** Phase 4A — Module Registry & Lifecycle System  
**Target:** Business Module Developers (CRM, Sales, Purchase, Inventory, Accounting, HR, POS, etc.)

---

## 1. What is a Module?

A **Module** is a first-class business or platform capability in TarunaERP (such as `crm`, `sales`, `inventory`, `purchase`, `accounting`, `hr`, `pos`). Each module encapsulates its domain models, application logic, database schemas, API routes, RBAC permissions, and lifecycle hooks behind a standard Platform Contract.

Modules are registered with the central `ModuleRegistry` during application startup, allowing TarunaERP to resolve inter-module dependencies deterministically, manage lifecycle transitions, isolate routing namespaces, and register security permissions without modifying core platform code.

---

## 2. Module Contract (`PlatformModule`)

Every module implements the strongly-typed `PlatformModule` contract (`server/src/platform/modules/contracts/module.types.ts`):

```typescript
export interface PlatformModule {
  /** Unique, stable, lowercase machine-readable module identifier (e.g. "crm", "sales") */
  id: string;

  /** Human-readable module name */
  name: string;

  /** Semantic version string */
  version: string;

  /** Brief description */
  description?: string;

  /** Module dependencies required to initialize before this module */
  dependencies?: string[];

  /** RBAC permission definitions contributed by this module */
  permissions?: PermissionDefinition[];

  /** Lifecycle hook invoked during startup in topological order */
  initialize?(context: ModuleContext): Promise<void> | void;

  /** Lifecycle hook invoked during graceful shutdown in reverse order */
  shutdown?(context: ModuleContext): Promise<void> | void;

  /** Express route registration hook for isolated module endpoints */
  registerRoutes?(context: ModuleRouteContext): void;

  /** Optional pre-configured Express router */
  router?: Router;
}
```

### 2.1 Module ID Rules
- Must match `/^[a-z][a-z0-9_-]*$/` (lowercase, alphanumeric, underscores/dashes).
- Must be stable and machine-readable (e.g. `crm`, `sales`, `inventory`, `purchase`, `pos`).
- Never use display names (e.g. `"Sales Management"` is invalid, use `"sales"`).

---

## 3. Module Context (`ModuleContext`)

Modules receive a controlled dependency injection container (`ModuleContext`) during lifecycle events:

```typescript
export interface ModuleContext {
  /** Platform structured logger */
  logger: typeof logger;

  /** PostgreSQL Drizzle ORM instance */
  database: typeof db;

  /** Platform Permission Registry */
  permissionRegistry: {
    register: (defs: PermissionDefinition[]) => void;
    getRegistered: () => PermissionDefinition[];
    has: (key: string) => boolean;
  };

  /** Centralized validated configuration */
  config: typeof config;

  /** Read-only inspection of module registry */
  moduleRegistry: IModuleRegistry;
}
```

---

## 4. Module Lifecycle & State Machine

```
Application Startup:
  DISCOVER -> REGISTER -> VALIDATE -> RESOLVE DEPENDENCIES -> INITIALIZE -> READY

Application Shutdown:
  READY -> SHUTTING_DOWN -> shutdown() -> STOPPED

Initialization Error:
  INITIALIZING -> FAILED
```

### Lifecycle States (`ModuleLifecycleState`)
- `REGISTERED`: Module has passed validation and is added to the in-memory registry.
- `INITIALIZING`: Dependency resolution succeeded; module permissions and routes are being registered, and `initialize(context)` is running.
- `READY`: Module initialization completed successfully and is ready to accept requests.
- `FAILED`: Initialization threw an error. Halts application startup and prevents server from entering ready state.
- `SHUTTING_DOWN`: Graceful shutdown initiated; executing `shutdown(context)`.
- `STOPPED`: Module has completed shutdown and released all resources.

---

## 5. Topological Dependency Resolution

Modules can declare dependencies on other modules via `dependencies: ['module_id']`.

```
Example Dependency Graph:
      crm
       │
       ▼
     sales
       │
       ▼
  manufacturing
```

1. **Deterministic Ordering:** Resolved using Kahn's algorithm (`DependencyResolver.resolveInitializationOrder`). Dependencies always initialize before dependents.
2. **Missing Dependencies:** If `sales` requires `crm`, but `crm` is not registered, startup throws `ModuleDependencyError` with a clear explanation.
3. **Circular Dependencies:** Cycles (e.g. `A -> B -> C -> A`) are detected before initialization, throwing `ModuleCircularDependencyError` with the exact path (`Circular module dependency detected: a -> b -> c -> a`).
4. **Shutdown Order:** Modules are shut down in reverse topological order (dependents shut down before dependencies).

---

## 6. Route Registration & Namespace Isolation

Modules own their isolated routing namespace:
- A module with ID `crm` mounts routes under `/api/v1/crm/*`.
- A module with ID `sales` mounts routes under `/api/v1/sales/*`.
- Modules register routes either by exporting an Express `router` or implementing `registerRoutes({ router, prefix })`.
- Dynamic route registration occurs automatically during module lifecycle initialization.

---

## 7. Permission Registry Integration

The `ModuleRegistry` coordinates with the existing Platform `PermissionRegistry` (`server/src/platform/rbac/permissionRegistry.ts`):
- Modules declare permissions in `permissions: [...]` or call `context.permissionRegistry.register(...)` inside `initialize()`.
- The existing `PermissionRegistry` remains the canonical single source of truth for authorization checks (`requirePermission`) and database synchronization (`PermissionRegistry.syncToDatabase()`).
- Permissions follow standard dot notation: `<module>.<resource>.<action>` (e.g. `sales.order.create`, `crm.lead.convert`).

---

## 8. Application Startup & Graceful Shutdown Sequence

```
1. Configuration Loaded & Validated (Zod)
2. Database Connectivity Verified (PostgreSQL Pool)
3. Module Discovery & Registration
4. Module Contract Validation
5. Topological Dependency Resolution
6. Module Permission Registration
7. Module Route Registration
8. Module initialize(context) execution
9. Modules marked READY
10. HTTP Server Listen on Port
```

```
Graceful Teardown (SIGTERM / SIGINT):
1. Stop accepting new HTTP requests (server.close())
2. Module shutdown(context) in REVERSE dependency order
3. Modules marked STOPPED
4. Close Database Pool (pool.end())
5. Process exit(0)
```

---

## 9. Failure Strategy

- All registered platform modules are required during startup.
- If any module fails `initialize()`, it is marked `FAILED` and `ModuleInitializationError` is thrown.
- The HTTP server will **not** start or report ready if any module fails initialization.
- If a module throws during `shutdown()`, the error is logged and the registry safely proceeds with shutting down the remaining modules.

---

## 10. Architectural Distinctions

### 10.1 Module vs Feature
- **Module:** Major business capability (e.g. `crm`, `sales`, `inventory`, `accounting`).
- **Feature:** Granular sub-capability inside a module (e.g. `quotations`, `orders`, `invoices` within `sales`). Features are not standalone platform modules.

### 10.2 Module vs Plugin
- **Module:** First-class core capability compiled into the TarunaERP codebase.
- **Plugin:** Optional externally installable extension (future capability).

### 10.3 Module vs Organization Enablement
- Phase 4A Module Registry is an **application-level runtime registry** (which modules are available in the server runtime).
- Organization-level feature flags / module licensing (enabling a module for Organization A vs Organization B) is managed at the tenant layer and does not alter server-level module registration.
