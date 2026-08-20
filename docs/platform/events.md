# Domain Event System Contract

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Layer:** Platform Event Bus & Cross-Module Communication

---

## 1. Overview & Principles

In TarunaERP, business modules must remain strictly decoupled. Cross-module side effects (e.g. Sales creating an Invoice, or CRM converting a Lead to a Customer) must be orchestrated through **Domain Events** rather than direct service-to-service method calls or shared database queries.

```
+------------------+                    +-------------------------+
|   Sales Module   |                    |    Inventory Module     |
| (Order Confirmed)|                    | (Deduct Stock & Reserve)|
+------------------+                    +-------------------------+
         │                                           ▲
         │ Publishes                                 │ Subscribes
         ▼                                           │
+-----------------------------------------------------------------+
|                    PLATFORM EVENT BUS                           |
|       (Validation -> Outbox -> Dispatcher -> DLQ / Retries)    |
+-----------------------------------------------------------------+
         │                                           │
         │ Subscribes                                │ Subscribes
         ▼                                           ▼
+-------------------------+             +-------------------------+
|    Accounting Module    |             |   Notification Service  |
|  (Draft Invoice Created)|             |  (Send Customer Email)  |
+-------------------------+             +-------------------------+
```

---

## 2. Event Naming Convention

All events must follow the strict 3-segment dot notation:

```
<domain>.<entity>.<action>
```

### Approved Standard Event Names:

| Domain | Event Name | Trigger Condition |
| :--- | :--- | :--- |
| **Customer / Master** | `customer.created` | New customer account created |
| | `customer.updated` | Customer contact or credit terms updated |
| **CRM** | `crm.lead.created` | New prospect/lead ingested |
| | `crm.lead.converted` | Lead successfully converted to deal/account |
| **Sales** | `sales.quotation.created` | New quotation drafted |
| | `sales.quotation.approved` | Quotation accepted by client |
| | `sales.order.created` | Sales order finalized and placed |
| | `sales.order.approved` | Sales order authorized by manager |
| | `sales.order.cancelled` | Sales order cancelled or voided |
| **Inventory** | `inventory.stock.updated` | Physical stock balance adjusted |
| | `inventory.transfer.completed` | Warehouse-to-warehouse stock transfer done |
| **Purchase** | `purchase.order.created` | Purchase order issued to supplier |
| | `purchase.order.approved` | PO approved by procurement lead |
| **Accounting** | `invoice.created` | Sales/Purchase invoice generated |
| | `invoice.paid` | Payment recorded against invoice |

---

## 3. Standard Event Envelope Specification

Every event published through the Platform Event Bus must conform to the standard event envelope:

```typescript
export interface DomainEventEnvelope<T = any> {
  /** Unique event identifier (UUID v4) */
  id: string;

  /** Standard event name in <domain>.<entity>.<action> format */
  event: string;

  /** Schema version for this event payload (increments on breaking changes) */
  version: number;

  /** Tenant ID where the event occurred */
  organizationId: string;

  /** Optional branch ID where event occurred */
  branchId?: string;

  /** User ID who triggered the action */
  actorId: string;

  /** ISO-8601 UTC timestamp of occurrence */
  timestamp: string;

  /** Idempotency key to prevent duplicate consumer processing */
  idempotencyKey: string;

  /** Domain-specific data payload */
  data: T;
}
```

### Example JSON Payload:

```json
{
  "id": "evt_e7a68d04-58a2-4a27-a16f-42e88a099a4e",
  "event": "sales.order.created",
  "version": 1,
  "organizationId": "org_7b8a1c99-92f1-46df-a8b4-098712345678",
  "branchId": "br_09812345-aaaa-bbbb-cccc-111122223333",
  "actorId": "usr_456a1b2c-3d4e-5f6a-7b8c-9d0e1f2a3b4c",
  "timestamp": "2026-08-20T10:30:00.000Z",
  "idempotencyKey": "order_confirmed_SO-2026-001",
  "data": {
    "orderId": "so_94b1a4f0",
    "orderNumber": "SO-2026-001",
    "customerId": "cust_821389",
    "totalAmount": 1450.00,
    "currency": "USD",
    "lineItems": [
      {
        "itemId": "item_101",
        "quantity": 2,
        "unitPrice": 725.00
      }
    ]
  }
}
```

---

## 4. Publisher & Subscriber Contracts

### 4.1. Publishing Events (Application Layer)

```typescript
import { EventBus } from '@/common/events/eventBus';

export class SalesOrderService {
  constructor(
    private orderRepo: SalesOrderRepository,
    private eventBus: EventBus
  ) {}

  async confirmOrder(orderId: string, context: RequestContext) {
    const order = await this.orderRepo.updateStatus(orderId, 'CONFIRMED', context.organizationId);

    // Publish domain event via Platform Event Bus
    await this.eventBus.publish({
      event: 'sales.order.created',
      version: 1,
      organizationId: context.organizationId,
      actorId: context.userId,
      idempotencyKey: `sales_order_created_${order.id}`,
      data: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        totalAmount: order.totalAmount,
      },
    });

    return order;
  }
}
```

### 4.2. Subscribing to Events (Subscriber Registration)

```typescript
import { EventBus } from '@/common/events/eventBus';
import { DomainEventEnvelope } from '@/common/events/types';

export const registerInventorySubscribers = (eventBus: EventBus) => {
  eventBus.subscribe('sales.order.created', async (envelope: DomainEventEnvelope) => {
    const { organizationId, data, idempotencyKey } = envelope;
    
    // 1. Check idempotency (prevent double processing)
    // 2. Reserve stock in Inventory warehouse
    console.log(`[Inventory Module] Reserving stock for Order ${data.orderNumber} in Org ${organizationId}`);
  });
};
```

---

## 5. Reliability, Idempotency & Failure Handling

1. **Transactional Outbox Pattern:** In production, events should first be written to an `outbox_events` database table inside the same database transaction as the business entity. A background worker dispatches outbox records to avoid lost events on crashes.
2. **Idempotency Guarantee:** Every subscriber must record processed `envelope.id` or `envelope.idempotencyKey` to guarantee at-least-once delivery safety without double processing.
3. **Retry Policy:** Failed event handlers are automatically retried with exponential backoff (e.g. 1s, 5s, 30s, 5m).
4. **Dead-Letter Queue (DLQ):** If a handler fails 5 consecutive times, the event is moved to a DLQ table for inspection and manual re-triggering.
5. **Synchronous vs Asynchronous Modes:**
   - Development mode / Monolith default: In-process asynchronous dispatch via Node.js EventEmitter.
   - Production / Distributed mode: Backed by Redis / BullMQ / Kafka queues without changing module subscriber code.
