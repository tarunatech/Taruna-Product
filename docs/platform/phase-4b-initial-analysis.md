# Phase 4B Initial Analysis: Platform Event Bus System

**Date:** 2026-08-24  
**Status:** In Progress  
**Milestone:** Phase 4B — Platform In-Process Event Bus  
**Platform:** TarunaERP Modular Monolith

---

## 1. Existing System Analysis & Baseline

### 1.1 Existing Architecture Baseline
- **Phases 0–4A Status:** Fully implemented and validated.
- **Backend Tests:** 110/110 passed across Phase 1, 2, 3, CRM, Sales, and Phase 4A Module Registry.
- **TypeScript Builds:** 0 errors across server and client.
- **Module Subsystem (Phase 4A):** Provides `PlatformModule`, `ModuleRegistry`, `ModuleContext`, and topological lifecycle execution.

### 1.2 Existing Contracts (`server/src/platform/contracts/events/`)
- `event.types.ts` defines preliminary `DomainEventEnvelope<T>`, `DomainEventHandler<T>`, `IEventPublisher`, `IEventSubscriber`, and `IEventBus`.
- `event.constants.ts` defines canonical domain event name constants (`STANDARD_DOMAIN_EVENTS`).
- Current contracts lack:
  - Strongly-typed `EventSubscription` object with `.unsubscribe()` handle.
  - Module ownership / lifecycle-bound subscription scoping.
  - Event immutability enforcement.
  - In-process concurrency execution models with error isolation (`Promise.allSettled`).
  - Strict event name regex validation (`<module>.<entity>.<action>`).
  - Concrete in-memory implementation (`InMemoryEventBus`).

### 1.3 Existing Service Injection (`ModuleContext`)
- `ModuleContext` currently provides:
  - `logger`: Structured platform logger.
  - `database`: PostgreSQL Drizzle ORM instance.
  - `permissionRegistry`: RBAC catalog registration.
  - `config`: Centralized configuration.
  - `moduleRegistry`: Module lifecycle coordinator.
- **Phase 4B Extension:** Inject `eventBus: IEventBus` into `ModuleContext` so modules receive decoupled event publishing and subscription capabilities without depending on global singletons.

---

## 2. Event Bus Design Principles

```
                                  PLATFORM
                                      │
            ┌─────────────────────────┼─────────────────────────┐
            ▼                         ▼                         ▼
     Module Registry         Permission Registry            Event Bus
            │                                                   │
            │ (lifecycle)                                       │ (in-process pub/sub)
            ▼                                                   ▼
     Platform Module ────────► ModuleContext ──────────► publish / subscribe
   (CRM, Sales, Inv)       (logger, db, eventBus)        (Isolated Handlers)
```

### 2.1 In-Process Scope
- Phase 4B implements an in-memory, process-local Event Bus (`InMemoryEventBus`).
- No external dependencies (no Redis, Kafka, RabbitMQ, BullMQ).
- The `IEventBus` contract is decoupled from the underlying transport to allow distributed adapters in future phases without altering business module code.

### 2.2 Event Contract
- `eventId`: Unique identifier generated cryptographically (`evt_${randomUUID()}`).
- `eventName`: Standardized dot-notation `<module>.<entity>.<action>` (e.g. `sales.order.created`).
- `version`: Positive integer (e.g. `1`).
- `occurredAt`: ISO-8601 UTC timestamp string.
- `organizationId`: Multi-tenant organization UUID. Mandatory for all tenant-scoped domain events.
- `actor`: `{ userId: string }`. Identifies the user who caused the action.
- `correlationId`: Tracing identifier propagated from incoming HTTP requests (`req.id` / `X-Request-ID`).
- `payload`: Domain-specific immutable data.

### 2.3 Event Immutability & Handler Isolation
- **Immutability:** Events are deep-frozen (`Object.freeze`) or deep-cloned before delivery so no handler can modify the payload for other handlers.
- **Error Isolation:** Handlers execute concurrently via `Promise.allSettled`. If Handler A throws, Handlers B and C still execute, and the failure is captured and logged with structured error context.
- **Module Lifecycle Binding:** Subscriptions registered by a module are tracked. When a module is shut down, its subscriptions are automatically released to prevent memory leaks and dangling handlers.

---

## 3. What to Reuse vs What to Add

### 3.1 Reusable Platform Components
1. `server/src/common/utils/logger.ts`: Structured logging for event publishing, subscription, and handler failures.
2. `server/src/common/middleware/requestId.middleware.ts`: `req.id` correlation ID propagation.
3. `server/src/platform/modules/contracts/module.types.ts`: `ModuleContext` extension.
4. `server/src/platform/modules/bootstrap/moduleBootstrap.ts`: Bootstrap wiring.
5. `crypto.randomUUID()`: Native secure UUID generation.

### 3.2 Additions for Phase 4B
1. **Event Contracts (`server/src/platform/events/contracts/event.types.ts`)**:
   - `PlatformEvent<T>` / `EventPublishInput<T>`
   - `EventSubscription`
   - `EventHandler<T>`
   - `IEventBus`
2. **Event Errors (`server/src/platform/events/errors/eventErrors.ts`)**:
   - `EventValidationError`
   - `EventBusShutdownError`
3. **Event Bus Implementation (`server/src/platform/events/bus/inMemoryEventBus.ts`)**:
   - `InMemoryEventBus` implementing `IEventBus`.
   - Event name regex validation.
   - Tenant context validation.
   - Frozen event dispatching with `Promise.allSettled`.
   - Module-scoped subscription tracking and lifecycle cleanup.
4. **ModuleContext & Lifecycle Integration**:
   - Extend `ModuleContext` to include `eventBus`.
   - Update `createModuleContext` to inject platform event bus.
   - Clean teardown during module and server shutdown.
5. **Comprehensive Tests (`server/tests/phase-4b-event-bus.test.ts`)**:
   - Verification of contract, publish, subscribe, unsubscribe, duplicate subscription, error isolation, tenant safety, immutability, module lifecycle, and shutdown.

---

## 4. Implementation Plan & Steps

1. **Step 1:** Create `server/src/platform/events/errors/eventErrors.ts`.
2. **Step 2:** Create `server/src/platform/events/contracts/event.types.ts` and update `server/src/platform/contracts/events/index.ts`.
3. **Step 3:** Implement `InMemoryEventBus` in `server/src/platform/events/bus/inMemoryEventBus.ts`.
4. **Step 4:** Create `server/src/platform/events/index.ts`.
5. **Step 5:** Extend `ModuleContext` in `server/src/platform/modules/contracts/module.types.ts` and update `moduleBootstrap.ts`.
6. **Step 6:** Write comprehensive test suite `server/tests/phase-4b-event-bus.test.ts`.
7. **Step 7:** Run tests and build validation (110 previous tests + Phase 4B tests, 0 TypeScript errors).
8. **Step 8:** Documentation (`docs/platform/event-bus.md`, `developer-guide.md`, `phase-4b-completion.md`, `phase-4b-walkthrough.md`).
