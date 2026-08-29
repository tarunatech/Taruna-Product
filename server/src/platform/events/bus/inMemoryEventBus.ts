/**
 * In-Memory Platform Event Bus Implementation
 *
 * Provides in-process publish/subscribe messaging with event immutability,
 * tenant context enforcement, error isolation, and module lifecycle subscription scoping.
 */

import { randomUUID } from 'crypto';
import {
  IEventBus,
  PlatformEvent,
  EventPublishInput,
  EventHandler,
  EventSubscription,
  EventSubscriptionOptions,
} from '../contracts/event.types';
import {
  EventValidationError,
  EventBusShutdownError,
} from '../errors/eventErrors';
import { logger } from '../../../common/utils/logger';

const EVENT_NAME_REGEX = /^[a-z][a-z0-9_-]*\.[a-z][a-z0-9_-]*\.[a-z][a-z0-9_-]+$/;

interface InternalSubscriptionEntry {
  id: string;
  eventName: string;
  moduleId?: string;
  handler: EventHandler<any>;
}

export class InMemoryEventBus implements IEventBus {
  private subscriptions = new Map<string, InternalSubscriptionEntry>();
  private eventHandlers = new Map<string, Set<string>>();
  private _isShutdown = false;

  /**
   * Publishes an event to all registered subscribers.
   *
   * Executes handlers concurrently with full error isolation.
   */
  async publish<T = Record<string, unknown>>(input: EventPublishInput<T>): Promise<void> {
    if (this._isShutdown) {
      throw new EventBusShutdownError('Cannot publish event: Event Bus is shut down.');
    }

    this.validatePublishInput(input);

    const eventId = input.eventId || `evt_${randomUUID()}`;
    const version = input.version || 1;
    const occurredAt = input.occurredAt
      ? typeof input.occurredAt === 'string'
        ? input.occurredAt
        : input.occurredAt.toISOString()
      : new Date().toISOString();

    // Construct deeply frozen immutable event envelope
    const platformEvent: PlatformEvent<T> = Object.freeze({
      eventId,
      eventName: input.eventName,
      version,
      occurredAt,
      organizationId: input.organizationId,
      actor: Object.freeze({
        userId: input.actor?.userId || 'system',
        ...(input.actor && 'email' in input.actor ? { email: input.actor.email } : {}),
        ...(input.actor && 'system' in input.actor ? { system: input.actor.system } : {}),
      }),
      correlationId: input.correlationId,
      payload: Object.freeze(JSON.parse(JSON.stringify(input.payload))),
      ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
    });

    const subscriberIds = this.eventHandlers.get(input.eventName);
    if (!subscriberIds || subscriberIds.size === 0) {
      logger.debug(`[EventBus] No subscribers for event: ${input.eventName}`, {
        eventId,
        organizationId: input.organizationId,
      });
      return;
    }

    logger.info(`[EventBus] Publishing event: ${input.eventName}`, {
      eventId,
      eventName: input.eventName,
      organizationId: input.organizationId,
      correlationId: input.correlationId,
      subscriberCount: subscriberIds.size,
    });

    // Execute all registered subscriber handlers concurrently with error isolation
    const subscriberEntries = Array.from(subscriberIds)
      .map((id) => this.subscriptions.get(id))
      .filter((entry): entry is InternalSubscriptionEntry => entry !== undefined);

    const handlerPromises = subscriberEntries.map(async (entry) => {
      try {
        await entry.handler(platformEvent);
      } catch (err: any) {
        logger.error(
          `[EventBus] Subscriber handler failed for event "${platformEvent.eventName}": ${err?.message}`,
          {
            eventId: platformEvent.eventId,
            eventName: platformEvent.eventName,
            organizationId: platformEvent.organizationId,
            subscriptionId: entry.id,
            moduleId: entry.moduleId,
            error: err?.message,
            stack: err?.stack,
          }
        );
      }
    });

    await Promise.allSettled(handlerPromises);
  }

  /**
   * Subscribes a handler to a specific domain event.
   */
  subscribe<T = Record<string, unknown>>(
    eventName: string,
    handler: EventHandler<T>,
    options?: EventSubscriptionOptions
  ): EventSubscription {
    if (this._isShutdown) {
      throw new EventBusShutdownError('Cannot subscribe: Event Bus is shut down.');
    }

    this.validateEventName(eventName);

    if (typeof handler !== 'function') {
      throw new EventValidationError('Event handler must be a function.');
    }

    const subscriptionId = options?.subscriptionId || `sub_${randomUUID()}`;

    const entry: InternalSubscriptionEntry = {
      id: subscriptionId,
      eventName,
      moduleId: options?.moduleId,
      handler,
    };

    this.subscriptions.set(subscriptionId, entry);

    if (!this.eventHandlers.has(eventName)) {
      this.eventHandlers.set(eventName, new Set<string>());
    }
    this.eventHandlers.get(eventName)!.add(subscriptionId);

    logger.debug(`[EventBus] Subscribed to ${eventName}`, {
      subscriptionId,
      moduleId: options?.moduleId,
    });

    return {
      id: subscriptionId,
      eventName,
      moduleId: options?.moduleId,
      unsubscribe: () => this.unsubscribe(subscriptionId),
    };
  }

  /**
   * Unsubscribes a handler by subscription object or ID.
   */
  unsubscribe(subscriptionOrId: EventSubscription | string): boolean {
    const id = typeof subscriptionOrId === 'string' ? subscriptionOrId : subscriptionOrId.id;
    const entry = this.subscriptions.get(id);
    if (!entry) {
      return false;
    }

    this.subscriptions.delete(id);
    const handlerSet = this.eventHandlers.get(entry.eventName);
    if (handlerSet) {
      handlerSet.delete(id);
      if (handlerSet.size === 0) {
        this.eventHandlers.delete(entry.eventName);
      }
    }

    logger.debug(`[EventBus] Unsubscribed ${id} from ${entry.eventName}`);
    return true;
  }

  /**
   * Removes all subscriptions, optionally filtered by owning module ID.
   */
  clearSubscriptions(moduleId?: string): void {
    if (!moduleId) {
      this.subscriptions.clear();
      this.eventHandlers.clear();
      logger.debug('[EventBus] Cleared all event subscriptions.');
      return;
    }

    const toRemove: string[] = [];
    for (const [id, entry] of this.subscriptions.entries()) {
      if (entry.moduleId === moduleId) {
        toRemove.push(id);
      }
    }

    for (const id of toRemove) {
      this.unsubscribe(id);
    }

    logger.debug(`[EventBus] Cleared ${toRemove.length} subscriptions for module "${moduleId}".`);
  }

  /**
   * Returns count of active subscriptions.
   */
  getActiveSubscriptionCount(eventName?: string): number {
    if (eventName) {
      return this.eventHandlers.get(eventName)?.size || 0;
    }
    return this.subscriptions.size;
  }

  /**
   * Gracefully shuts down the Event Bus.
   */
  async shutdown(): Promise<void> {
    this._isShutdown = true;
    this.clearSubscriptions();
    logger.info('[EventBus] Platform Event Bus shut down successfully.');
  }

  /**
   * Returns whether the Event Bus is shut down.
   */
  isShutdown(): boolean {
    return this._isShutdown;
  }

  /**
   * Resets the Event Bus (used for test isolation).
   */
  reset(): void {
    this._isShutdown = false;
    this.subscriptions.clear();
    this.eventHandlers.clear();
  }

  /**
   * Validates event publish payload structure and mandatory fields.
   */
  private validatePublishInput<T>(input: EventPublishInput<T>): void {
    if (!input || typeof input !== 'object') {
      throw new EventValidationError('Event publish input must be a non-null object.');
    }

    this.validateEventName(input.eventName);

    if (
      !input.organizationId ||
      typeof input.organizationId !== 'string' ||
      input.organizationId.trim().length === 0
    ) {
      throw new EventValidationError(
        `Event "${input.eventName}" is missing mandatory organizationId. All tenant-scoped events must specify organizationId.`
      );
    }

    if (input.version !== undefined && (!Number.isInteger(input.version) || input.version < 1)) {
      throw new EventValidationError(
        `Event "${input.eventName}" version must be a positive integer >= 1.`
      );
    }

    if (input.payload === undefined) {
      throw new EventValidationError(
        `Event "${input.eventName}" must have a defined payload.`
      );
    }
  }

  /**
   * Validates standard dot-notation event naming: <module>.<entity>.<action>
   */
  private validateEventName(eventName: string): void {
    if (!eventName || typeof eventName !== 'string' || !EVENT_NAME_REGEX.test(eventName)) {
      throw new EventValidationError(
        `Invalid event name "${eventName}". Event names must follow lowercase dot notation: <module>.<entity>.<action> (e.g. "sales.order.created", "crm.lead.converted").`
      );
    }
  }
}

// Global Singleton Instance for Platform Runtime
export const platformEventBus = new InMemoryEventBus();
