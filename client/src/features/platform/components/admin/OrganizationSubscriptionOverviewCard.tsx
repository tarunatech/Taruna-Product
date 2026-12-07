import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import {
  AdminOrganizationSubscriptionsData,
  EffectiveSubscriptionStatus,
  SubscriptionIntegrityDto,
} from '../../types/platformAdmin.types';
import {
  formatDateTimeOrDash,
  formatPriceFromCents,
  getLifecycleActionAvailability,
} from '../../utils/subscriptionLifecycleHelpers';

export type SubscriptionModalAction =
  | 'assign-plan'
  | 'renew'
  | 'schedule-cancel'
  | 'cancel'
  | 'suspend'
  | 'restore';

interface OrganizationSubscriptionOverviewCardProps {
  subscriptionsData?: AdminOrganizationSubscriptionsData;
  integrity?: SubscriptionIntegrityDto;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
  onTriggerAction: (action: SubscriptionModalAction) => void;
  isAnyMutationPending: boolean;
}

function getStatusBadgeVariant(
  status: string | undefined
): 'primary' | 'success' | 'warning' | 'danger' | 'neutral' {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'TRIALING':
      return 'primary';
    case 'SUSPENDED':
    case 'CORRUPT':
    case 'INVALID':
    case 'CANCELLED':
      return 'danger';
    case 'EXPIRED':
    case 'MISSING':
      return 'warning';
    default:
      return 'neutral';
  }
}

export const OrganizationSubscriptionOverviewCard: React.FC<
  OrganizationSubscriptionOverviewCardProps
> = ({
  subscriptionsData,
  integrity,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  onTriggerAction,
  isAnyMutationPending,
}) => {
  const effectiveIntegrity = subscriptionsData?.integrity || integrity;
  const currentSub = subscriptionsData?.currentSubscription || null;
  const effectiveStatus: EffectiveSubscriptionStatus | undefined =
    subscriptionsData?.effectiveStatus ||
    (effectiveIntegrity?.status === 'CORRUPT'
      ? 'INVALID'
      : effectiveIntegrity?.status === 'MISSING'
      ? 'MISSING'
      : undefined);

  const availability =
    effectiveIntegrity && effectiveStatus
      ? getLifecycleActionAvailability(effectiveIntegrity.status, currentSub, effectiveStatus)
      : null;

  return (
    <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.08rem', fontWeight: 600 }}>
            Subscription Overview & Integrity
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
            Authoritative subscription state and lifecycle controls (independent of organization operational status).
          </p>
        </div>

        {effectiveIntegrity && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Badge variant={getStatusBadgeVariant(effectiveIntegrity.status)}>
              Integrity: {effectiveIntegrity.status}
            </Badge>
            {effectiveStatus && (
              <Badge variant={getStatusBadgeVariant(effectiveStatus)}>
                Effective: {effectiveStatus}
              </Badge>
            )}
          </div>
        )}
      </div>

      {isLoading ? (
        <div style={{ padding: '1.25rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          Loading subscription details...
        </div>
      ) : isError ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <FeedbackAlert
            variant="error"
            message={errorMessage || 'Failed to load organization subscription details.'}
          />
          <div>
            <Button size="sm" variant="secondary" type="button" onClick={onRetry}>
              <RefreshCw size={14} /> Retry
            </Button>
          </div>
        </div>
      ) : (
        <>
          {effectiveIntegrity && !effectiveIntegrity.valid && (
            <FeedbackAlert
              variant={effectiveIntegrity.status === 'CORRUPT' ? 'error' : 'warning'}
              title={
                effectiveIntegrity.status === 'CORRUPT'
                  ? 'Subscription Integrity Failure'
                  : 'No Current Subscription Record'
              }
              message={`${effectiveIntegrity.message || 'Subscription requires administrative attention.'}${
                effectiveIntegrity.code ? ` (Code: ${effectiveIntegrity.code})` : ''
              }`}
            />
          )}

          {availability?.corruptBlocked && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.84rem',
                color: 'var(--danger)',
              }}
            >
              <ShieldAlert size={16} />
              <span>
                Lifecycle mutations are disabled in the UI while integrity is CORRUPT.
              </span>
            </div>
          )}

          {currentSub ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: '0.85rem',
                padding: '0.95rem',
                backgroundColor: 'var(--bg-card)',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-color)',
                fontSize: '0.85rem',
              }}
            >
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Plan</div>
                <div style={{ fontWeight: 600 }}>{currentSub.planName}</div>
                <div style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                  {currentSub.planCode}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Billing & Price
                </div>
                <div style={{ fontWeight: 600 }}>
                  {formatPriceFromCents(currentSub.priceCents, currentSub.currency)}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {currentSub.billingCycle} ({currentSub.currency})
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Persisted / Effective Status
                </div>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.2rem' }}>
                  <Badge variant={getStatusBadgeVariant(currentSub.status)}>{currentSub.status}</Badge>
                  <Badge variant={getStatusBadgeVariant(currentSub.effectiveStatus)}>
                    {currentSub.effectiveStatus}
                  </Badge>
                </div>
                {currentSub.preSuspensionStatus && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                    Pre-suspension: <strong>{currentSub.preSuspensionStatus}</strong>
                  </div>
                )}
              </div>

              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Trial Window</div>
                <div>Start: {formatDateTimeOrDash(currentSub.trialStartsAt)}</div>
                <div>End: {formatDateTimeOrDash(currentSub.trialEndsAt)}</div>
                {currentSub.trialDays > 0 && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Configured days: {currentSub.trialDays}
                  </div>
                )}
              </div>

              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Billing Period
                </div>
                <div>Start: {formatDateTimeOrDash(currentSub.currentPeriodStart)}</div>
                <div>End: {formatDateTimeOrDash(currentSub.currentPeriodEnd)}</div>
              </div>

              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Cancellation Schedule
                </div>
                <div>
                  Cancel at period end:{' '}
                  <strong>{currentSub.cancelAtPeriodEnd ? 'Yes' : 'No'}</strong>
                </div>
                <div>Requested: {formatDateTimeOrDash(currentSub.cancellationRequestedAt)}</div>
                <div>Effective: {formatDateTimeOrDash(currentSub.cancellationEffectiveAt)}</div>
              </div>

              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Suspension / Terminal Dates
                </div>
                <div>Suspended at: {formatDateTimeOrDash(currentSub.suspendedAt)}</div>
                <div>Ended at: {formatDateTimeOrDash(currentSub.endedAt)}</div>
                <div>Updated: {formatDateTimeOrDash(currentSub.updatedAt)}</div>
              </div>
            </div>
          ) : (
            <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              No active or current subscription summary is available.
            </div>
          )}

          {/* Lifecycle Action Bar */}
          {availability && !availability.corruptBlocked && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.55rem',
                paddingTop: '0.35rem',
                borderTop: '1px solid var(--border-color)',
              }}
            >
              <Button
                size="sm"
                variant="primary"
                type="button"
                disabled={isAnyMutationPending || !availability.canAssignPlan}
                onClick={() => onTriggerAction('assign-plan')}
              >
                Assign Plan
              </Button>

              <Button
                size="sm"
                variant="secondary"
                type="button"
                disabled={isAnyMutationPending || !availability.canRenew}
                onClick={() => onTriggerAction('renew')}
              >
                Renew Subscription
              </Button>

              {availability.canScheduleCancel && (
                <Button
                  size="sm"
                  variant="secondary"
                  type="button"
                  disabled={isAnyMutationPending}
                  onClick={() => onTriggerAction('schedule-cancel')}
                >
                  Schedule Cancellation
                </Button>
              )}

              {availability.canCancelImmediate && (
                <Button
                  size="sm"
                  variant="danger"
                  type="button"
                  disabled={isAnyMutationPending}
                  onClick={() => onTriggerAction('cancel')}
                >
                  Cancel Immediately
                </Button>
              )}

              {availability.canSuspendSubscription && (
                <Button
                  size="sm"
                  variant="danger"
                  type="button"
                  disabled={isAnyMutationPending}
                  onClick={() => onTriggerAction('suspend')}
                >
                  Suspend Subscription
                </Button>
              )}

              {availability.canRestoreSubscription && (
                <Button
                  size="sm"
                  variant="primary"
                  type="button"
                  disabled={isAnyMutationPending}
                  onClick={() => onTriggerAction('restore')}
                >
                  Restore Subscription
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </Card>
  );
};
