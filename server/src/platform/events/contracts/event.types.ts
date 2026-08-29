/**
 * Platform Event Bus Contracts & Interfaces
 */

export interface EventActor {
  /** User ID who triggered or performed the action */
  userId: string;
  /** Optional email address of the actor */
  email?: string;
  /** Optional flag indicating an automated platform background task or system action */
  system?: boolean;
}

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

export interface EventPublishInput<T = Record<string, unknown>> {
  /** Optional custom event ID (auto-generated if omitted) */
  eventId?: string;

  /** Standardized dot-notated event name: <module>.<entity>.<action> */
  eventName: string;

  /** Event schema version (defaults to 1) */
  version?: number;

  /** Timestamp of occurrence (defaults to current UTC ISO timestamp) */
  occurredAt?: string | Date;

  /** Tenant Organization ID (mandatory for tenant-scoped events) */
  organizationId: string;

  /** Actor information (defaults to system actor if omitted) */
  actor?: EventActor | { userId: string };

  /** Request correlation ID */
  correlationId?: string;

  /** Domain event payload */
  payload: T;

  /** Optional idempotency key */
  idempotencyKey?: string;
}

export type EventHandler<T = Record<string, unknown>> = (
  event: PlatformEvent<T>
) => Promise<void> | void;

export interface EventSubscriptionOptions {
  /** Platform module ID owning this subscription (used for lifecycle cleanup) */
  moduleId?: string;

  /** Optional custom identifier for the subscription */
  subscriptionId?: string;
}

export interface EventSubscription {
  /** Unique subscription ID */
  id: string;

  /** Target event name subscribed to */
  eventName: string;

  /** Module ID owning this subscription if registered through a platform module */
  moduleId?: string;

  /** Unsubscribe handler function */
  unsubscribe: () => void;
}

export interface IEventBus {
  /**
   * Publishes an event to all registered subscribers.
   *
   * Executes handlers concurrently with full error isolation.
   */
  publish<T = Record<string, unknown>>(event: EventPublishInput<T>): Promise<void>;

  /**
   * Subscribes a handler to a specific event name.
   *
   * Returns an EventSubscription object with an `unsubscribe()` method.
   */
  subscribe<T = Record<string, unknown>>(
    eventName: string,
    handler: EventHandler<T>,
    options?: EventSubscriptionOptions
  ): EventSubscription;

  /**
   * Unsubscribes a handler by its subscription object or ID.
   */
  unsubscribe(subscriptionOrId: EventSubscription | string): boolean;

  /**
   * Removes all subscriptions, optionally filtered by owning module ID.
   */
  clearSubscriptions(moduleId?: string): void;

  /**
   * Returns the count of active subscriptions.
   */
  getActiveSubscriptionCount(eventName?: string): number;

  /**
   * Gracefully shuts down the Event Bus and releases all listeners.
   */
  shutdown(): Promise<void>;

  /**
   * Checks if the Event Bus is currently stopped.
   */
  isShutdown(): boolean;

  /**
   * Resets internal subscription tables (used for test isolation).
   */
  reset(): void;
}
