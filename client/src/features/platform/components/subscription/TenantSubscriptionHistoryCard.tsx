import React from 'react';
import { History, RefreshCw } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import type { PaginationMeta } from '@/types/common';
import type { TenantSubscriptionHistoryItemDto } from '../../types/platform.types';
import {
  formatDateTimeOrDash,
  formatPriceFromCents,
} from '../../utils/subscriptionLifecycleHelpers';

interface TenantSubscriptionHistoryCardProps {
  history: TenantSubscriptionHistoryItemDto[];
  meta?: PaginationMeta;
  page: number;
  onPageChange: (nextPage: number) => void;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}

export const TenantSubscriptionHistoryCard: React.FC<
  TenantSubscriptionHistoryCardProps
> = ({
  history,
  meta,
  page,
  onPageChange,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  onRetry,
}) => {
  return (
    <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <History size={17} color="var(--primary)" />
          <h2 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Subscription History</h2>
        </div>
        {meta && (
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            {meta.total} record{meta.total === 1 ? '' : 's'}
            {isFetching && !isLoading ? ' • Refreshing...' : ''}
          </span>
        )}
      </div>

      {isLoading ? (
        <div style={{ padding: '1rem', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Loading subscription history...
        </div>
      ) : isError ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <FeedbackAlert
            variant="error"
            message={errorMessage || 'Failed to load subscription history.'}
          />
          <div>
            <Button size="sm" variant="secondary" type="button" onClick={onRetry}>
              <RefreshCw size={14} /> Retry
            </Button>
          </div>
        </div>
      ) : history.length === 0 ? (
        <div style={{ padding: '0.75rem', color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
          No subscription history records exist for this organization yet.
        </div>
      ) : (
        <>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    textAlign: 'left',
                    color: 'var(--text-muted)',
                  }}
                >
                  <th style={{ padding: '0.55rem 0.7rem' }}>Plan</th>
                  <th style={{ padding: '0.55rem 0.7rem' }}>Cycle & Price</th>
                  <th style={{ padding: '0.55rem 0.7rem' }}>Status</th>
                  <th style={{ padding: '0.55rem 0.7rem' }}>Period / Trial Window</th>
                  <th style={{ padding: '0.55rem 0.7rem' }}>Cancellation & Created</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item, idx) => (
                  <tr
                    key={`${item.planCode}-${item.createdAt}-${idx}`}
                    style={{ borderBottom: '1px solid var(--border-color)' }}
                  >
                    <td style={{ padding: '0.65rem 0.7rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 600 }}>{item.planName}</span>
                        <Badge variant={item.isCurrent ? 'primary' : 'neutral'}>
                          {item.isCurrent ? 'Current' : 'Historical'}
                        </Badge>
                      </div>
                      <div style={{ fontSize: '0.74rem', fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                        {item.planCode}
                      </div>
                    </td>

                    <td style={{ padding: '0.65rem 0.7rem' }}>
                      <div style={{ fontWeight: 500 }}>{item.billingCycle}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                        {formatPriceFromCents(item.priceCents, item.currency)} ({item.currency})
                      </div>
                    </td>

                    <td style={{ padding: '0.65rem 0.7rem' }}>
                      <Badge
                        variant={
                          item.status === 'ACTIVE'
                            ? 'success'
                            : item.status === 'TRIALING'
                              ? 'primary'
                              : item.status === 'SUSPENDED' || item.status === 'CANCELLED'
                                ? 'danger'
                                : 'warning'
                        }
                      >
                        {item.status}
                      </Badge>
                    </td>

                    <td style={{ padding: '0.65rem 0.7rem', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      {item.billingCycle === 'TRIAL' ? (
                        <>
                          <div>Trial Start: {formatDateTimeOrDash(item.trialStartsAt)}</div>
                          <div>Trial End: {formatDateTimeOrDash(item.trialEndsAt)}</div>
                        </>
                      ) : (
                        <>
                          <div>Period Start: {formatDateTimeOrDash(item.currentPeriodStart)}</div>
                          <div>Period End: {formatDateTimeOrDash(item.currentPeriodEnd)}</div>
                        </>
                      )}
                    </td>

                    <td style={{ padding: '0.65rem 0.7rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      <div>Created: {formatDateTimeOrDash(item.createdAt)}</div>
                      {item.cancelAtPeriodEnd && (
                        <div>
                          Cancel Requested: {formatDateTimeOrDash(item.cancellationRequestedAt)}
                        </div>
                      )}
                      {item.cancellationEffectiveAt && (
                        <div>
                          Cancel Effective: {formatDateTimeOrDash(item.cancellationEffectiveAt)}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {meta && meta.totalPages > 1 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                fontSize: '0.84rem',
                color: 'var(--text-secondary)',
              }}
            >
              <span>
                Page {meta.page} of {meta.totalPages} ({meta.total} total)
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Button
                  size="sm"
                  variant="secondary"
                  type="button"
                  disabled={page <= 1 || isFetching}
                  onClick={() => onPageChange(Math.max(1, page - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  type="button"
                  disabled={page >= meta.totalPages || isFetching}
                  onClick={() => onPageChange(page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  );
};
