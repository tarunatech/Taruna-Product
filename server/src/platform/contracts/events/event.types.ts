/**
 * TarunaERP Domain Event System Contracts
 */

export interface DomainEventEnvelope<T = Record<string, unknown>> {
  /** Unique UUID v4 identifying the event instance */
  id: string;

  /** Dot-notated domain event name: <domain>.<entity>.<action> */
  event: string;

  /** Version of the event payload schema */
  version: number;

  /** Tenant Organization ID */
  organizationId: string;

  /** Optional Branch ID */
  branchId?: string;

  /** User ID who triggered the action */
  actorId: string;

  /** ISO-8601 UTC timestamp of occurrence */
  timestamp: string;

  /** Idempotency key to prevent duplicate subscriber handling */
  idempotencyKey: string;

  /** Event data payload */
  data: T;
}

export type DomainEventHandler<T = Record<string, unknown>> = (
  envelope: DomainEventEnvelope<T>
) => Promise<void> | void;

export interface IEventPublisher {
  publish<T = Record<string, unknown>>(
    event: Omit<DomainEventEnvelope<T>, 'id' | 'timestamp'> & {
      id?: string;
      timestamp?: string;
    }
  ): Promise<void>;
}

export interface IEventSubscriber {
  subscribe<T = Record<string, unknown>>(
    eventName: string,
    handler: DomainEventHandler<T>
  ): void;
}

export interface IEventBus extends IEventPublisher, IEventSubscriber {}
