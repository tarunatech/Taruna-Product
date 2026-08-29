# ADR 004: Event-Driven Cross-Module Communication

**Date:** 2026-08-20  
**Status:** Accepted  
**Deciders:** Platform Architecture Team

---

## Context
Multiple development teams are implementing independent business modules (CRM, Sales, Inventory, Accounting). If Module A directly calls Module B's database or service classes, circular dependencies and tight architectural coupling will quickly destabilize the codebase.

---

## Decision
We mandate **Domain Event Pub/Sub via the Platform Event Bus** for all cross-module workflows.
1. Modules publish domain events using the 3-segment naming convention: `<domain>.<entity>.<action>` (e.g. `sales.order.created`).
2. Sibling modules register event subscribers to react to side effects (e.g. Inventory reserves stock upon `sales.order.created`).
3. Direct database table imports across module boundaries are strictly prohibited.

---

## Alternatives Considered
- **Direct Synchronous Method Calls:** E.g., `SalesService` directly importing and calling `InventoryService.deductStock()`. Creates high compile-time and runtime coupling.
- **HTTP/REST Microservices:** High operational and deployment complexity at this stage of the project.

---

## Reason
Event-driven communication enables modular decoupling, independent testing of modules, pluggability, and seamless future transition to background worker queues without rewriting business domain code.

---

## Consequences
- **Positive:** Zero cross-module coupling; modules can be enabled/disabled without breaking others.
- **Negative:** Handlers execute asynchronously; developers must implement idempotent consumers to handle duplicate event deliveries safely.
