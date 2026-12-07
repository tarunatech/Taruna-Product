import React from 'react';
import { CreditCard } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import type {
  TenantEffectiveSubscriptionStatus,
  TenantSubscriptionDetailDto,
} from '../../types/platform.types';
import {
  formatDateTimeOrDash,
  formatPriceFromCents,
} from '../../utils/subscriptionLifecycleHelpers';

interface TenantSubscriptionOverviewCardProps {
  subscription: TenantSubscriptionDetailDto | null;
  effectiveStatus: TenantEffectiveSubscriptionStatus;
  isTrialing: boolean;
  isLegacyActive: boolean;
  isScheduledForCancellation: boolean;
}

function getStatusVariant(
  status: string | undefined
): 'primary' | 'success' | 'warning' | 'danger' | 'neutral' {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'TRIALING':
      return 'primary';
    case 'EXPIRED':
    case 'MISSING':
      return 'warning';
    case 'CANCELLED':
    case 'SUSPENDED':
    case 'INVALID':
      return 'danger';
    default:
      return 'neutral';
  }
}

export const TenantSubscriptionOverviewCard: React.FC<
  TenantSubscriptionOverviewCardProps
> = ({
  subscription,
  effectiveStatus,
  isTrialing,
  isLegacyActive,
  isScheduledForCancellation,
}) => {
  return (
    <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.6rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CreditCard size={17} color="var(--primary)" />
          <h2 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Current Plan & Billing Overview</h2>
        </div>

        <Badge variant={getStatusVariant(effectiveStatus)}>
          Effective Status: {effectiveStatus}
        </Badge>
      </div>

      {!subscription ? (
        <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', padding: '0.5rem 0' }}>
          No active or historical subscription record is linked to this organization yet. Contact
          Platform Support to assign a subscription or trial plan.
        </div>
      ) : (
        <>
          {isScheduledForCancellation && (
            <FeedbackAlert
              variant="warning"
              title="Cancellation Scheduled at Period End"
              message={`Cancellation was requested on ${formatDateTimeOrDash(
                subscription.cancellationRequestedAt
              )} and is scheduled to take effect on ${formatDateTimeOrDash(
                subscription.cancellationEffectiveAt
              )}.`}
            />
          )}

          {subscription.effectiveStatus === 'EXPIRED' && subscription.billingCycle === 'TRIAL' && (
            <FeedbackAlert
              variant="warning"
              title="Free Trial Expired"
              message={`Your organization's trial ended on ${formatDateTimeOrDash(
                subscription.trialEndsAt
              )}. Contact billing or platform support to activate an ongoing plan.`}
            />
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '0.85rem',
              padding: '0.95rem',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.85rem',
            }}
          >
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Current Plan</div>
              <div style={{ fontWeight: 600, marginTop: '0.15rem' }}>{subscription.planName}</div>
              <div style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                {subscription.planCode}
              </div>
              {isLegacyActive && (
                <div style={{ marginTop: '0.25rem' }}>
                  <Badge variant="neutral">Legacy Perpetual Plan</Badge>
                </div>
              )}
            </div>

            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Billing Cycle & Price
              </div>
              <div style={{ fontWeight: 600, marginTop: '0.15rem' }}>
                {formatPriceFromCents(subscription.priceCents, subscription.currency)}
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                Cycle: {subscription.billingCycle} • Currency: {subscription.currency}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Persisted / Effective Status
              </div>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                <Badge variant={getStatusVariant(subscription.status)}>{subscription.status}</Badge>
                <Badge variant={getStatusVariant(subscription.effectiveStatus)}>
                  {subscription.effectiveStatus}
                </Badge>
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                Days Remaining:{' '}
                <strong>
                  {subscription.daysRemaining === null
                    ? '—'
                    : `${subscription.daysRemaining} day${subscription.daysRemaining === 1 ? '' : 's'}`}
                </strong>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {isTrialing || subscription.billingCycle === 'TRIAL'
                  ? 'Trial Window'
                  : 'Current Billing Period'}
              </div>
              {subscription.billingCycle === 'TRIAL' ? (
                <>
                  <div style={{ marginTop: '0.15rem' }}>
                    Start: {formatDateTimeOrDash(subscription.trialStartsAt)}
                  </div>
                  <div>End: {formatDateTimeOrDash(subscription.trialEndsAt)}</div>
                </>
              ) : (
                <>
                  <div style={{ marginTop: '0.15rem' }}>
                    Start: {formatDateTimeOrDash(subscription.currentPeriodStart)}
                  </div>
                  <div>End: {formatDateTimeOrDash(subscription.currentPeriodEnd)}</div>
                </>
              )}
            </div>

            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Cancellation Schedule
              </div>
              <div style={{ marginTop: '0.15rem' }}>
                Cancel at period end:{' '}
                <strong>{subscription.cancelAtPeriodEnd ? 'Yes' : 'No'}</strong>
              </div>
              <div>Requested: {formatDateTimeOrDash(subscription.cancellationRequestedAt)}</div>
              <div>Effective: {formatDateTimeOrDash(subscription.cancellationEffectiveAt)}</div>
            </div>
          </div>
        </>
      )}
    </Card>
  );
};
