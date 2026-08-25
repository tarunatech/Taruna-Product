# Phase 4A Initial Analysis: Module Registry & Lifecycle System

**Date:** 2026-08-24  
**Status:** In Progress  
**Milestone:** Phase 4A — Platform Module Registry & Module Lifecycle  
**Platform:** TarunaERP Modular Monolith Backend & Frontend Foundation

---

## 1. Current System Baseline & Analysis

### 1.1 Existing Validation Baseline
- **Existing Test Suite:** 88/88 passed across Phase 1, Phase 2, Phase 3, CRM, and Sales tests.
- **Server TypeScript Build (`npm --prefix server run build`):** 0 errors.
- **Client Build (`npm --prefix client run build`):** 0 errors.

### 1.2 Current Application Startup Flow
1. `server/src/server.ts` invokes `createApp()` from `server/src/app.ts`.
2. `createApp()` configures Express middlewares in sequence:
   - `requestIdMiddleware` (`X-Request-ID` generation / propagation)
   - `securityMiddleware` (Helmet-style headers, X-Frame-Options, X-Content-Type-Options)
   - `cors(corsOptions)`
   - `express.json()` and `express.urlencoded()` body parsers
   - `cookieParser()`
   - `requestLogger` (structured HTTP Morgan logger)
   - `/health` routes (`healthRoutes`)
   - `/api/v1` routes (`v1Router` from `server/src/routes/v1.routes.ts`)
   - 404 Fallback Route Handler (`ApiResponse.error`)
   - Centralized `errorHandler`
3. `startServer()` tests PostgreSQL connectivity (`checkDatabaseConnection()`) and binds `app.listen(port)`.
4. Graceful shutdown listeners (`SIGTERM`, `SIGINT`) close the HTTP server and invoke `closeDatabasePool()`.

### 1.3 Current Route Registration Flow
- `server/src/routes/v1.routes.ts` mounts routes statically:
  - `/auth` -> `authRoutes`
  - `/organizations` -> `organizationRoutes`
  - `/roles`, `/members`, `/permissions`, `/me` -> RBAC routes
  - `/features` -> `featureRoutes`
  - `/sales` -> `salesRouter`
  - `/crm` -> `crmRouter`
- Routes are manually referenced and aggregated inside `v1.routes.ts`. There is currently no dynamic or registry-driven module router aggregation.

### 1.4 Current Permission Registry Flow
- `server/src/platform/rbac/permissionRegistry.ts` contains `PermissionRegistry`:
  - Static methods: `register(defs)`, `getRegistered()`, `has(key)`, `syncToDatabase()`.
  - In-memory `Map<string, PermissionDefinition>` stores all registered permission definitions.
  - Automatically loads core platform permissions: `PermissionRegistry.register(PLATFORM_PERMISSIONS)`.
  - Modules such as Sales (`sales.permissions.ts`) and CRM (`crm.permissions.ts`) currently import `PermissionRegistry` and call `PermissionRegistry.register(...)` on import.

### 1.5 Current Module Folder Structure
- `server/src/platform/`: Core platform services, contracts, and rbac engine.
  - `contracts/`: `api/`, `audit/`, `events/`, `extension/`, `files/`, `modules/`, `navigation/`, `notifications/`, `organization/`, `rbac/`, `settings/`.
  - `rbac/`: `permissionRegistry.ts`.
- `server/src/modules/`: Business domain modules.
  - `auth/`: Authentication module.
  - `organization/`: Organization context and memberships module.
  - `rbac/`: Role & permission management module.
  - `[feature-name]/`: Reference module template.
  - `sales/`: Sales domain module.
  - `CRM/`: CRM domain module.

---

## 2. Extension Mechanisms & Architectural Evaluation

### 2.1 Existing Extension Contracts (`server/src/platform/contracts/modules/`)
- Currently defines preliminary `ModuleManifest`, `ModuleExport`, and `IModuleRegistry` in `manifest.types.ts`.
- Lacks lifecycle state modeling (`REGISTERED`, `INITIALIZING`, `READY`, `FAILED`, `SHUTTING_DOWN`, `STOPPED`).
- Lacks topological dependency resolution and circular dependency detection.
- Lacks controlled `ModuleContext` injection.
- Lacks module route registration hooks and namespace ownership validation.

### 2.2 Relationship: Module Registry vs Permission Registry
- **Guiding Rule:** The existing `PermissionRegistry` (`server/src/platform/rbac/permissionRegistry.ts`) is NOT replaced.
- The `ModuleRegistry` acts as the parent orchestrator.
- Modules register with `ModuleRegistry`, and during initialization (or via manifest declarations), contribute permissions through the existing `PermissionRegistry`.

```
                  Module Registry (Parent Extension Engine)
                                     │
         ┌───────────────────────────┼───────────────────────────┐
         ▼                           ▼                           ▼
  Module Metadata             Module Lifecycle           Module Routes
  (id, name, version,      (Topological Init,        (/api/v1/:moduleId/*)
   dependencies)            Reverse Shutdown)                    │
                                     │                           │
                                     ▼                           ▼
                             Module Context ──────────► Permission Registry
                             (db, logger, config,       (server/src/platform/rbac/
                              permissionRegistry)        permissionRegistry.ts)
```

---

## 3. What to Reuse vs What to Add

### 3.1 What Should Be Reused (Zero Regression)
1. `server/src/platform/rbac/permissionRegistry.ts`: Unaltered as the canonical permission store.
2. `server/src/common/utils/logger.ts`: Platform structured logger for lifecycle events.
3. `server/src/database/db.ts`: PostgreSQL pool and Drizzle ORM instance passed via context.
4. `server/src/config/index.ts`: Centralized validated configuration.
5. `server/src/common/errors/`: Standard `AppError` and `HttpErrors` hierarchy.
6. `server/src/common/responses/apiResponse.ts`: Standard API envelope.
7. Existing auth, organization, and RBAC middlewares (`requireAuth`, `requireOrganization`, `requirePermission`).

### 3.2 What Should Be Added
1. **Module Contracts (`server/src/platform/modules/contracts/`)**:
   - `PlatformModule`: Standard interface for all modules (`id`, `name`, `version`, `description`, `dependencies`, `initialize`, `shutdown`, `registerRoutes`, `permissions`).
   - `ModuleLifecycleState`: Enum (`REGISTERED`, `INITIALIZING`, `READY`, `FAILED`, `SHUTTING_DOWN`, `STOPPED`).
   - `ModuleContext`: Controlled dependency container (`logger`, `database`, `permissionRegistry`, `config`, `moduleRegistry`).
   - `ModuleRouteContext`: Context for route attachment.
   - `ModuleDescriptor` & `ModuleStatusInfo`: Public metadata types.
2. **Module Registry Engine (`server/src/platform/modules/registry/`)**:
   - `ModuleRegistry`: In-memory registry with duplicate detection, registration, unregistration, status tracking, query methods, lifecycle orchestration.
3. **Dependency Resolution & Cycle Detection (`server/src/platform/modules/lifecycle/`)**:
   - `DependencyResolver`: Topological sorting using Kahn's algorithm / DFS.
   - Detection and reporting of missing dependencies with explicit errors.
   - Detection of circular dependencies with formatted cycle paths (e.g. `crm -> sales -> inventory -> crm`).
4. **Platform Module Errors (`server/src/platform/modules/errors/`)**:
   - `ModuleAlreadyRegisteredError`
   - `ModuleNotFoundError`
   - `ModuleValidationError`
   - `ModuleDependencyError`
   - `ModuleCircularDependencyError`
   - `ModuleInitializationError`
   - `ModuleShutdownError`
5. **Platform Module Bootstrap & HTTP Routes (`server/src/platform/modules/`)**:
   - Platform module bootstrap mechanism to coordinate discovery and initialization.
   - Module status endpoint: `GET /api/v1/platform/modules` (protected by `requireAuth` and optional platform permission).
6. **Frontend Module Contract Foundation (`client/src/platform/contracts/modules/`)**:
   - Strongly typed `FrontendModuleDescriptor` / `FrontendModuleContract`.
7. **Comprehensive Tests (`server/tests/phase-4a-module-registry.test.ts`)**:
   - Registration, validation, lifecycle states, dependency ordering, circular dependency rejection, missing dependency handling, route registration, permission integration, failure handling.

---

## 4. Potential Conflicts & Mitigations

| Potential Risk / Conflict | Mitigation Strategy |
| :--- | :--- |
| Breaking static routes in `v1.routes.ts` | Integrate module route router dynamically into `v1Router` alongside existing core platform routes without breaking backwards compatibility. |
| Duplicate permission registration | Existing `PermissionRegistry.register` idempotently updates metadata if key already exists. `ModuleRegistry` passes canonical `PermissionRegistry` to ensure single source of truth. |
| Memory leaks or state bleed during test runs | Provide clean reset/unregister facilities on `ModuleRegistry` for isolated testing. |
| Circular dependencies during startup | Deterministic dependency graph analysis before any `initialize()` hook runs. Fail-fast with clear path representation. |
| Partial initialization on module failure | When any core module fails `initialize()`, mark status `FAILED`, immediately halt startup, and execute clean teardown. |

---

## 5. Phase 4A Implementation Plan Summary

1. **Step 1: Module Contracts & Error Hierarchy**
   - Create typed errors in `server/src/platform/modules/errors/moduleErrors.ts`.
   - Create contracts in `server/src/platform/modules/contracts/module.types.ts`.
   - Update `server/src/platform/contracts/modules/index.ts` to re-export new module contracts.
2. **Step 2: Dependency Resolution & Cycle Detection**
   - Implement `DependencyResolver` in `server/src/platform/modules/lifecycle/dependencyResolver.ts` with topological sort and cycle detection.
3. **Step 3: Module Registry & Lifecycle Manager**
   - Implement `ModuleRegistry` in `server/src/platform/modules/registry/moduleRegistry.ts`.
   - Support `register()`, `get()`, `has()`, `list()`, `getStatus()`, `initializeAll()`, `shutdownAll()`.
4. **Step 4: Route & Permission Integration**
   - Create module route registry and integrate with `server/src/routes/v1.routes.ts`.
   - Add platform module status route (`GET /api/v1/platform/modules`).
5. **Step 5: Application Startup & Shutdown Hooks**
   - Integrate module registry lifecycle into `server/src/server.ts` and `app.ts`.
6. **Step 6: Frontend Module Foundation**
   - Define `FrontendModuleContract` in `client/src/platform/contracts/`.
7. **Step 7: Comprehensive Automated Verification**
   - Implement `server/tests/phase-4a-module-registry.test.ts` covering all required scenarios.
   - Validate full test suite (all tests passing) and TypeScript builds on both server and client.
8. **Step 8: Platform Documentation**
   - Update `docs/platform/module-system.md` and `docs/platform/developer-guide.md`.
   - Create `docs/platform/phase-4a-completion.md` and `docs/platform/phase-4a-walkthrough.md`.
