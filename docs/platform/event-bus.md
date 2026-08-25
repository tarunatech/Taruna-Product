# Platform Event Bus Architecture & Specification

**Date:** 2026-08-24  
**Status:** Approved Platform Architecture (Phase 4B Completed)  
**Milestone:** Phase 4B — Platform In-Process Event Bus  
**Target:** Business Module & Platform Engineers

---

## 1. Why Event Bus Exists

In a large multi-tenant Enterprise Resource Planning (ERP) platform, direct cross-module service invocation introduces tight coupling:

### 1.1 Direct Coupling (Anti-Pattern)
```
Sales Service ──► Inventory Service
              ──► Notification Service
              ──► Audit Service
              ──► Analytics Service
```
*Problems with direct invocation:*
- **Cascading Failures:** An analytics failure or notification timeout halts the core order creation transaction.
- **Circular Dependencies:** Module A depends on Module B, which depends on Module A.
- **Brittle Module Boundaries:** Every module must know the internal interfaces of every other subsystem.

### 1.2 Event-Driven Architecture (TarunaERP Pattern)
```
Sales Service ──► publish("sales.order.created")
                        │
                        ▼
                 Platform Event Bus
                        │
       ┌────────────────┼────────────────┬────────────────┐
       ▼                ▼                ▼                ▼
  Inventory          Audit          Notification      Analytics
```
The Sales service only knows that an order was created. It publishes an event and remains completely decoupled from consumers.

---

## 2. Event Bus Scope & In-Memory Principle

Phase 4B implements an **In-Process, Memory-Based Event Bus** (`InMemoryEventBus`):
- **Local:** Runs inside the Node.js application process memory.
- **Zero External Infrastructure:** No Redis, Kafka, RabbitMQ, or BullMQ required.
- **Future-Proof Abstraction:** Modules program strictly against the `IEventBus` interface. A future distributed adapter (e.g. `RedisEventBus`) can be swapped in without changing module business code.

---

## 3. Platform Event Contract (`PlatformEvent`)

Located at `server/src/platform/events/contracts/event.types.ts`:

```typescript
export interface PlatformEvent<T = Record<string, unknown>> {
  /** Cryptographically unique event ID (e.g. "evt_019...") */
  eventId: string;

  /** Standardized dot-notated event name: <module>.<entity>.<action> */
  eventName: string;

  /** Event schema version number (default: 1) */
  version: number;

  /** ISO-8601 UTC timestamp string of occurrence */
  occurredAt: string;

  /** Tenant Organization ID (mandatory for all business domain events) */
  organizationId: string;

  /** Actor responsible for triggering this event */
  actor: EventActor;

  /** Optional request or workflow correlation ID for cross-system tracing */
  correlationId?: string;

  /** Domain-specific event payload */
  payload: T;

  /** Optional idempotency key to protect against duplicate handling */
  idempotencyKey?: string;
}
```

---

## 4. Standard Event Naming Convention

Every domain event name must follow strict lowercase dot notation:
```
<module>.<entity>.<action>
```

### Examples:
- `sales.order.created`
- `sales.order.approved`
- `sales.quotation.created`
- `crm.lead.converted`
- `inventory.stock.adjusted`
- `platform.application.started`

**Validation Rules:**
- Must match `/^[a-z][a-z0-9_-]*\.[a-z][a-z0-9_-]*\.[a-z][a-z0-9_-]+$/`.
- Rejects uppercase characters, spaces, special characters, and consecutive dots (`..`).
- Module ownership: Each module publishes events only within its own namespace (`crm.*`, `sales.*`, `inventory.*`).

---

## 5. Multi-Tenant Safety & Organization Context

In TarunaERP's multi-tenant architecture:
- Every business domain event **must** contain a valid `organizationId`.
- Publishing an event with an empty or missing `organizationId` is rejected with `EventValidationError`.
- Subscribers always receive the event's `organizationId`, guaranteeing that handlers process data strictly within the originating tenant's boundary.

---

## 6. Correlation ID & Request Tracing

Events accept an optional `correlationId` propagated from the incoming HTTP request (`req.id` via `requestIdMiddleware`):
```
HTTP Request (X-Request-ID: req_abc)
     │
     ▼
Sales Service
     │
     ▼
publish({ ... correlationId: 'req_abc' })
     │
     ▼
Subscribers (Inventory, Audit) log correlationId: 'req_abc'
```
This enables end-to-end distributed tracing across all asynchronous event handlers.

---

## 7. Event Immutability

Events are deeply frozen (`Object.freeze`) before delivery to subscribers:
- If Subscriber A mutates `event.payload.orderId`, it is blocked or has no effect.
- Subscriber B is guaranteed to receive the original, unaltered payload.

---

## 8. Handler Execution & Error Isolation

- Handlers execute concurrently via `Promise.allSettled()`.
- **Error Isolation:** If one handler throws an error (e.g. database timeout in Inventory), the Event Bus catches the error, logs it with structured diagnostics, and ensures all other independent handlers (Audit, Notification) run to completion.
- The publishing service does not crash if subscribers fail.

---

## 9. Module Lifecycle Integration & Subscription Cleanup

Modules receive `IEventBus` through `ModuleContext`:

```typescript
export const crmModule: PlatformModule = {
  id: 'crm',
  name: 'CRM',
  version: '1.0.0',

  initialize(context: ModuleContext) {
    context.eventBus.subscribe(
      'sales.order.created',
      async (event) => {
        // Handle event
      },
      { moduleId: 'crm' }
    );
  },

  shutdown(context: ModuleContext) {
    // Handlers tagged with { moduleId: 'crm' } are automatically cleaned up by ModuleRegistry
  },
};
```

When a module shuts down:
1. `ModuleRegistry.shutdownAll()` executes the module's `shutdown(context)` hook.
2. The platform automatically calls `context.eventBus.clearSubscriptions(moduleId)`, releasing all event handlers owned by that module and preventing memory leaks or zombie event invocation.

---

## 10. Application Shutdown & Teardown

During server shutdown (`SIGTERM` / `SIGINT`):
1. HTTP server stops accepting new connections.
2. Modules shut down in reverse topological order, clearing module-scoped subscriptions.
3. `eventBus.shutdown()` is called, setting `isShutdown = true` and clearing remaining global listeners.
4. Database pool is closed, and the process exits cleanly.

---

## 11. Architectural Distinctions

| Concept | Purpose | When to Use |
| :--- | :--- | :--- |
| **Event Bus** | Decoupled in-process notification | "Something happened and other modules might care." |
| **Direct Service Call** | Synchronous dependency requiring an immediate return value | "I need this calculation or validation result right now." |
| **Message Queue** | Reliable asynchronous job processing with retries and DLQs | Background video processing, heavy report generation. |
| **Event Store** | Append-only event persistence for event sourcing | Full audit auditability and state replay (future). |
| **Workflow Engine** | Stateful, multi-step orchestrations with delays and approvals | Multi-step approval chains (future). |

---

## 12. Future Distributed Adapters

The `IEventBus` interface is designed to support drop-in distributed implementations (e.g. Redis Streams, Kafka, RabbitMQ) in future phases without modifying any business module code:

```
Platform Module / Business Service
            │
            ▼
        IEventBus (Interface)
            │
    ┌───────┴────────┬───────────────┐
    ▼                ▼               ▼
InMemoryEventBus  RedisEventBus   KafkaEventBus
  (Phase 4B)     (Future Scale)  (Future Scale)
```
