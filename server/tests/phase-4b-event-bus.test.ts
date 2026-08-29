import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  InMemoryEventBus,
  platformEventBus,
} from '../src/platform/events/bus/inMemoryEventBus';
import {
  PlatformEvent,
  EventPublishInput,
} from '../src/platform/events/contracts/event.types';
import {
  EventValidationError,
  EventBusShutdownError,
} from '../src/platform/events/errors/eventErrors';
import { ModuleRegistry } from '../src/platform/modules/registry/moduleRegistry';
import { createModuleContext } from '../src/platform/modules/bootstrap/moduleBootstrap';

describe('Phase 4B — Platform Event Bus Tests', () => {
  let eventBus: InMemoryEventBus;

  beforeEach(() => {
    eventBus = new InMemoryEventBus();
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 1. Event Contract & Validation Tests
  // ─────────────────────────────────────────────────────────────────────────────
  describe('1. Event Contract & Validation', () => {
    it('should successfully publish a valid domain event with auto-generated ID and timestamp', async () => {
      let receivedEvent: PlatformEvent | null = null;

      eventBus.subscribe('sales.order.created', (event) => {
        receivedEvent = event;
      });

      await eventBus.publish({
        eventName: 'sales.order.created',
        organizationId: 'org_001',
        actor: { userId: 'usr_100' },
        correlationId: 'req_trace_999',
        payload: { orderId: 'SO-1001', totalAmount: 500 },
      });

      assert.ok(receivedEvent);
      assert.ok((receivedEvent as any).eventId.startsWith('evt_'));
      assert.equal((receivedEvent as any).eventName, 'sales.order.created');
      assert.equal((receivedEvent as any).version, 1);
      assert.equal((receivedEvent as any).organizationId, 'org_001');
      assert.equal((receivedEvent as any).actor.userId, 'usr_100');
      assert.equal((receivedEvent as any).correlationId, 'req_trace_999');
      assert.deepEqual((receivedEvent as any).payload, { orderId: 'SO-1001', totalAmount: 500 });
      assert.ok(Date.parse((receivedEvent as any).occurredAt) > 0);
    });

    it('should reject invalid event names (missing segment, uppercase, double-dot, special chars)', () => {
      const invalidNames = [
        'sales',
        'sales.order',
        'Sales.Order.Created',
        'sales..created',
        'sales.order.created!',
        'sales order created',
        '',
      ];

      for (const name of invalidNames) {
        assert.throws(
          () =>
            eventBus.subscribe(name, () => {}),
          (err: any) => {
            assert.ok(err instanceof EventValidationError);
            assert.ok(err.message.includes('Invalid event name'));
            return true;
          }
        );
      }
    });

    it('should reject publish when organizationId is missing or empty', async () => {
      await assert.rejects(
        async () => {
          await eventBus.publish({
            eventName: 'sales.order.created',
            organizationId: '',
            payload: { orderId: 'SO-1001' },
          });
        },
        (err: any) => {
          assert.ok(err instanceof EventValidationError);
          assert.ok(err.message.includes('missing mandatory organizationId'));
          return true;
        }
      );
    });

    it('should reject publish when version is invalid (< 1 or non-integer)', async () => {
      await assert.rejects(
        async () => {
          await eventBus.publish({
            eventName: 'sales.order.created',
            organizationId: 'org_001',
            version: 0,
            payload: { orderId: 'SO-1001' },
          });
        },
        (err: any) => {
          assert.ok(err instanceof EventValidationError);
          assert.ok(err.message.includes('version must be a positive integer'));
          return true;
        }
      );
    });

    it('should reject publish when payload is undefined', async () => {
      await assert.rejects(
        async () => {
          await eventBus.publish({
            eventName: 'sales.order.created',
            organizationId: 'org_001',
            payload: undefined as any,
          });
        },
        (err: any) => {
          assert.ok(err instanceof EventValidationError);
          assert.ok(err.message.includes('must have a defined payload'));
          return true;
        }
      );
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. Publish & Subscribe Flow Tests
  // ─────────────────────────────────────────────────────────────────────────────
  describe('2. Publish & Subscribe Flow', () => {
    it('should deliver events to multiple independent subscribers', async () => {
      const auditLog: string[] = [];
      const inventoryLog: string[] = [];
      const notificationLog: string[] = [];

      eventBus.subscribe('sales.order.created', async (e) => {
        auditLog.push(`Audit:${e.payload.orderId}`);
      });

      eventBus.subscribe('sales.order.created', async (e) => {
        inventoryLog.push(`Inventory:${e.payload.orderId}`);
      });

      eventBus.subscribe('sales.order.created', async (e) => {
        notificationLog.push(`Notification:${e.payload.orderId}`);
      });

      await eventBus.publish({
        eventName: 'sales.order.created',
        organizationId: 'org_001',
        payload: { orderId: 'SO-2002' },
      });

      assert.deepEqual(auditLog, ['Audit:SO-2002']);
      assert.deepEqual(inventoryLog, ['Inventory:SO-2002']);
      assert.deepEqual(notificationLog, ['Notification:SO-2002']);
    });

    it('should not invoke subscribers of unrelated events', async () => {
      let salesInvoked = false;
      let crmInvoked = false;

      eventBus.subscribe('sales.order.created', () => {
        salesInvoked = true;
      });

      eventBus.subscribe('crm.lead.converted', () => {
        crmInvoked = true;
      });

      await eventBus.publish({
        eventName: 'sales.order.created',
        organizationId: 'org_001',
        payload: { orderId: 'SO-3003' },
      });

      assert.equal(salesInvoked, true);
      assert.equal(crmInvoked, false);
    });

    it('should support synchronous and asynchronous handlers safely', async () => {
      let syncResult = '';
      let asyncResult = '';

      eventBus.subscribe('inventory.stock.adjusted', (e) => {
        syncResult = `Sync:${e.payload.sku}`;
      });

      eventBus.subscribe('inventory.stock.adjusted', async (e) => {
        await new Promise((r) => setTimeout(r, 10));
        asyncResult = `Async:${e.payload.sku}`;
      });

      await eventBus.publish({
        eventName: 'inventory.stock.adjusted',
        organizationId: 'org_001',
        payload: { sku: 'WIDGET-01', delta: -5 },
      });

      assert.equal(syncResult, 'Sync:WIDGET-01');
      assert.equal(asyncResult, 'Async:WIDGET-01');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. Subscription Management & Unsubscribe Tests
  // ─────────────────────────────────────────────────────────────────────────────
  describe('3. Subscription Management & Unsubscribe', () => {
    it('should unsubscribe via subscription.unsubscribe() handle', async () => {
      let callCount = 0;

      const sub = eventBus.subscribe('sales.order.approved', () => {
        callCount++;
      });

      assert.equal(eventBus.getActiveSubscriptionCount('sales.order.approved'), 1);

      await eventBus.publish({
        eventName: 'sales.order.approved',
        organizationId: 'org_001',
        payload: { orderId: 'SO-4004' },
      });
      assert.equal(callCount, 1);

      sub.unsubscribe();
      assert.equal(eventBus.getActiveSubscriptionCount('sales.order.approved'), 0);

      await eventBus.publish({
        eventName: 'sales.order.approved',
        organizationId: 'org_001',
        payload: { orderId: 'SO-4004' },
      });
      assert.equal(callCount, 1); // Not incremented
    });

    it('should unsubscribe via eventBus.unsubscribe(id)', async () => {
      let callCount = 0;

      const sub = eventBus.subscribe('sales.order.approved', () => {
        callCount++;
      });

      const unreg = eventBus.unsubscribe(sub.id);
      assert.equal(unreg, true);
      assert.equal(eventBus.getActiveSubscriptionCount('sales.order.approved'), 0);

      await eventBus.publish({
        eventName: 'sales.order.approved',
        organizationId: 'org_001',
        payload: { orderId: 'SO-4004' },
      });
      assert.equal(callCount, 0);
    });

    it('should clear all subscriptions or module-specific subscriptions', () => {
      eventBus.subscribe('crm.lead.created', () => {}, { moduleId: 'crm' });
      eventBus.subscribe('crm.lead.converted', () => {}, { moduleId: 'crm' });
      eventBus.subscribe('sales.order.created', () => {}, { moduleId: 'sales' });

      assert.equal(eventBus.getActiveSubscriptionCount(), 3);

      eventBus.clearSubscriptions('crm');
      assert.equal(eventBus.getActiveSubscriptionCount('crm.lead.created'), 0);
      assert.equal(eventBus.getActiveSubscriptionCount('crm.lead.converted'), 0);
      assert.equal(eventBus.getActiveSubscriptionCount('sales.order.created'), 1);

      eventBus.clearSubscriptions();
      assert.equal(eventBus.getActiveSubscriptionCount(), 0);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. Error Isolation Tests
  // ─────────────────────────────────────────────────────────────────────────────
  describe('4. Error Isolation & Resilience', () => {
    it('should ensure a failing handler does not prevent other handlers from executing', async () => {
      let auditInvoked = false;
      let notificationInvoked = false;

      // 1. Audit handler (healthy)
      eventBus.subscribe('sales.order.created', async () => {
        auditInvoked = true;
      });

      // 2. Inventory handler (throws error)
      eventBus.subscribe('sales.order.created', async () => {
        throw new Error('Inventory database write deadlock');
      });

      // 3. Notification handler (healthy)
      eventBus.subscribe('sales.order.created', async () => {
        notificationInvoked = true;
      });

      // Publish must complete without throwing and without blocking handlers 1 and 3
      await eventBus.publish({
        eventName: 'sales.order.created',
        organizationId: 'org_001',
        payload: { orderId: 'SO-5005' },
      });

      assert.equal(auditInvoked, true);
      assert.equal(notificationInvoked, true);
    });

    it('should complete publish cleanly even if all handlers throw errors', async () => {
      eventBus.subscribe('sales.order.cancelled', () => {
        throw new Error('Handler 1 error');
      });
      eventBus.subscribe('sales.order.cancelled', () => {
        throw new Error('Handler 2 error');
      });

      // Does not throw
      await eventBus.publish({
        eventName: 'sales.order.cancelled',
        organizationId: 'org_001',
        payload: { orderId: 'SO-5005' },
      });
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 5. Tenant Safety & Context Preservation
  // ─────────────────────────────────────────────────────────────────────────────
  describe('5. Tenant Safety & Context Preservation', () => {
    it('should preserve and deliver the correct tenant organizationId to subscribers', async () => {
      const receivedOrgIds: string[] = [];

      eventBus.subscribe('sales.quotation.created', (e) => {
        receivedOrgIds.push(e.organizationId);
      });

      await eventBus.publish({
        eventName: 'sales.quotation.created',
        organizationId: 'ORG_TENANT_ALPHA',
        payload: { quoteId: 'Q-101' },
      });

      await eventBus.publish({
        eventName: 'sales.quotation.created',
        organizationId: 'ORG_TENANT_BETA',
        payload: { quoteId: 'Q-102' },
      });

      assert.deepEqual(receivedOrgIds, ['ORG_TENANT_ALPHA', 'ORG_TENANT_BETA']);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 6. Event Immutability Tests
  // ─────────────────────────────────────────────────────────────────────────────
  describe('6. Event Immutability', () => {
    it('should prevent subscribers from mutating the event payload and corrupting other subscribers', async () => {
      let secondHandlerReceivedValue = '';

      // Handler 1 attempts to mutate the payload
      eventBus.subscribe('sales.order.created', (event) => {
        try {
          (event.payload as any).orderId = 'MUTATED_SO_999';
        } catch {
          // Object.freeze throws TypeError in strict mode
        }
      });

      // Handler 2 verifies it receives original unmutated payload
      eventBus.subscribe('sales.order.created', (event) => {
        secondHandlerReceivedValue = event.payload.orderId;
      });

      await eventBus.publish({
        eventName: 'sales.order.created',
        organizationId: 'org_001',
        payload: { orderId: 'ORIGINAL_SO_111' },
      });

      assert.equal(secondHandlerReceivedValue, 'ORIGINAL_SO_111');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 7. Module Lifecycle & ModuleContext Integration Tests
  // ─────────────────────────────────────────────────────────────────────────────
  describe('7. Module Lifecycle & ModuleContext Integration', () => {
    let registry: ModuleRegistry;
    let customEventBus: InMemoryEventBus;

    beforeEach(() => {
      registry = new ModuleRegistry();
      customEventBus = new InMemoryEventBus();
    });

    it('should provide EventBus via ModuleContext to initializing modules', async () => {
      let eventBusInContext: any = null;

      registry.register({
        id: 'crm',
        name: 'CRM',
        version: '1.0.0',
        initialize: async (context) => {
          eventBusInContext = context.eventBus;
        },
      });

      const context = createModuleContext(registry, customEventBus);
      await registry.initializeAll(context);

      assert.ok(eventBusInContext);
      assert.equal(typeof eventBusInContext.publish, 'function');
      assert.equal(typeof eventBusInContext.subscribe, 'function');
    });

    it('should automatically release module subscriptions upon module.shutdown()', async () => {
      let crmEventCount = 0;
      let salesEventCount = 0;

      registry.register({
        id: 'crm',
        name: 'CRM',
        version: '1.0.0',
        initialize: async (context) => {
          context.eventBus.subscribe(
            'sales.order.created',
            () => {
              crmEventCount++;
            },
            { moduleId: 'crm' }
          );
        },
      });

      registry.register({
        id: 'audit',
        name: 'Audit',
        version: '1.0.0',
        initialize: async (context) => {
          context.eventBus.subscribe(
            'sales.order.created',
            () => {
              salesEventCount++;
            },
            { moduleId: 'audit' }
          );
        },
      });

      const context = createModuleContext(registry, customEventBus);
      await registry.initializeAll(context);

      // Publish event: both CRM and Audit receive it
      await customEventBus.publish({
        eventName: 'sales.order.created',
        organizationId: 'org_001',
        payload: { orderId: 'SO-6006' },
      });
      assert.equal(crmEventCount, 1);
      assert.equal(salesEventCount, 1);

      // Shut down all modules (which cleans up subscriptions per module)
      await registry.shutdownAll(context);

      // Publish again: no handlers invoked because all module subscriptions were released
      await customEventBus.publish({
        eventName: 'sales.order.created',
        organizationId: 'org_001',
        payload: { orderId: 'SO-6006' },
      });
      assert.equal(crmEventCount, 1);
      assert.equal(salesEventCount, 1);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 8. Event Bus Shutdown Tests
  // ─────────────────────────────────────────────────────────────────────────────
  describe('8. Event Bus Shutdown', () => {
    it('should reject publish and subscribe after Event Bus is shut down', async () => {
      await eventBus.shutdown();
      assert.equal(eventBus.isShutdown(), true);

      // Reject subscribe
      assert.throws(
        () => eventBus.subscribe('sales.order.created', () => {}),
        (err: any) => {
          assert.ok(err instanceof EventBusShutdownError);
          return true;
        }
      );

      // Reject publish
      await assert.rejects(
        async () => {
          await eventBus.publish({
            eventName: 'sales.order.created',
            organizationId: 'org_001',
            payload: { orderId: 'SO-7007' },
          });
        },
        (err: any) => {
          assert.ok(err instanceof EventBusShutdownError);
          return true;
        }
      );
    });
  });
});
