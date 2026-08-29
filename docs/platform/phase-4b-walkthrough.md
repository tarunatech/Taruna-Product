# Phase 4B Walkthrough: Platform Event Bus in Action

**Date:** 2026-08-24  
**Status:** Completed & Validated  
**Platform:** TarunaERP Modular Monolith

---

## 1. Concrete Example: Sales Order Created Event Flow

Consider an enterprise order created via the Sales Service:

```
[HTTP POST /api/v1/sales/orders] (X-Request-ID: req_7788)
               │
               ▼
       Sales Order Created
               │
               ▼
  context.eventBus.publish({
    eventName: "sales.order.created",
    organizationId: "org_alpha",
    correlationId: "req_7788",
    actor: { userId: "usr_123" },
    payload: { orderId: "SO-1001", totalAmount: 1500 }
  })
               │
               ▼
       Platform Event Bus (InMemoryEventBus)
       [Validates Event, Deep-Freezes Payload]
               │
       ┌───────┼────────────────┬───────────────┐
       ▼       ▼                ▼               ▼
     Audit  Inventory     Notification      Analytics
     (200)   (Fails 500)       (200)          (200)
```

---

## 2. Walkthrough Scenarios & Edge Cases

### Scenario 1: What happens if Inventory fails?
- **Execution:** Handlers execute concurrently inside `Promise.allSettled()`.
- **Behavior:** The Inventory handler throws an error (e.g. `Database write timeout`).
- **Isolation:** The Event Bus catches the error and logs a structured error with event metadata:
  ```json
  {
    "level": "error",
    "message": "[EventBus] Subscriber handler failed for event \"sales.order.created\": Database write timeout",
    "eventId": "evt_abc123",
    "eventName": "sales.order.created",
    "organizationId": "org_alpha",
    "subscriptionId": "sub_inv_99",
    "moduleId": "inventory"
  }
  ```
- **Result:** The Audit, Notification, and Analytics handlers complete successfully. The Sales Order HTTP response returns `201 Created` without being crashed by downstream subscriber failures.

---

### Scenario 2: What happens if a module shuts down?
- **Execution:** When the CRM or Inventory module is shut down by the platform operator:
- **Teardown:** `ModuleRegistry.shutdownAll()` invokes `module.shutdown(context)`.
- **Cleanup:** `context.eventBus.clearSubscriptions(moduleId)` is called automatically.
- **Result:** All handlers owned by that module are cleanly removed from the topic map. Subsequent events will never invoke dead module code or cause memory leaks. Subscriptions belonging to other active modules (Audit, Sales) remain completely untouched.

---

### Scenario 3: What happens if another organization creates an order?
- **Multi-Tenant Safety:** The event carries `organizationId: "org_beta"`.
- **Tenant Context:** Handlers receive the event envelope with `event.organizationId === 'org_beta'`.
- **Result:** Subscribers use this ID to scope database queries strictly to `org_beta`. Data from `org_alpha` and `org_beta` are never mixed or leaked across tenants.

---

### Scenario 4: What happens if there are multiple subscribers?
- All registered subscribers for that event name receive the deeply frozen event instance.
- Handlers run concurrently.
- No subscriber can mutate `event.payload` to alter what another subscriber sees.
