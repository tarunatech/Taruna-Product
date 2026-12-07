import React from 'react';
import { History, RefreshCw } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { DataTable, Column } from '@/components/widgets/DataTable';
import type { PaginationMeta } from '@/types/common';
import { AdminSubscriptionDetailDto } from '../../types/platformAdmin.types';
import {
  formatDateTimeOrDash,
  formatPriceFromCents,
} from '../../utils/subscriptionLifecycleHelpers';

interface OrganizationSubscriptionHistoryCardProps {
  history: AdminSubscriptionDetailDto[];
  meta?: PaginationMeta;
  page: number;
  onPageChange: (nextPage: number) => void;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}

export const OrganizationSubscriptionHistoryCard: React.FC<
  OrganizationSubscriptionHistoryCardProps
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
  const columns: Column<AdminSubscriptionDetailDto>[] = [
    {
      header: 'Plan',
      render: (sub) => (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 600 }}>{sub.planName}</span>
            {sub.isCurrent ? (
              <Badge variant="primary">Current</Badge>
            ) : (
              <Badge variant="neutral">Historical</Badge>
            )}
          </div>
          <div style={{ fontSize: '0.74rem', fontFamily: 'monospace', color: 'var(--text-muted)' }}>
            {sub.planCode}
          </div>
        </div>
      ),
    },
    {
      header: 'Cycle & Price',
      render: (sub) => (
        <div>
          <div style={{ fontWeight: 500 }}>{sub.billingCycle}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            {formatPriceFromCents(sub.priceCents, sub.currency)}
          </div>
        </div>
      ),
    },
    {
      header: 'Status',
      render: (sub) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
          <Badge
            variant={
              sub.status === 'ACTIVE'
                ? 'success'
                : sub.status === 'TRIALING'
                ? 'primary'
                : sub.status === 'SUSPENDED' || sub.status === 'CANCELLED'
                ? 'danger'
                : 'warning'
            }
          >
            {sub.status}
          </Badge>
          {sub.isCurrent && sub.effectiveStatus !== sub.status && (
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              Effective: {sub.effectiveStatus}
            </span>
          )}
          {sub.cancelAtPeriodEnd && (
            <span style={{ fontSize: '0.72rem', color: 'var(--warning)' }}>
              Cancel scheduled
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'Period / Trial Window',
      render: (sub) => (
        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
          {sub.billingCycle === 'TRIAL' ? (
            <>
              <div>Start: {formatDateTimeOrDash(sub.trialStartsAt)}</div>
              <div>End: {formatDateTimeOrDash(sub.trialEndsAt)}</div>
            </>
          ) : (
            <>
              <div>Start: {formatDateTimeOrDash(sub.currentPeriodStart)}</div>
              <div>End: {formatDateTimeOrDash(sub.currentPeriodEnd)}</div>
            </>
          )}
        </div>
      ),
    },
    {
      header: 'Lifecycle Timestamps',
      render: (sub) => (
        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
          <div>Created: {formatDateTimeOrDash(sub.createdAt)}</div>
          {sub.cancellationEffectiveAt && (
            <div>Cancel eff.: {formatDateTimeOrDash(sub.cancellationEffectiveAt)}</div>
          )}
          {sub.suspendedAt && <div>Suspended: {formatDateTimeOrDash(sub.suspendedAt)}</div>}
          {sub.supersededAt && <div>Superseded: {formatDateTimeOrDash(sub.supersededAt)}</div>}
          {sub.endedAt && <div>Ended: {formatDateTimeOrDash(sub.endedAt)}</div>}
        </div>
      ),
    },
  ];

  return (
    <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <History size={17} color="var(--primary)" />
        <h2 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Subscription History</h2>
      </div>

      {isError ? (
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
      ) : (
        <>
          <DataTable
            columns={columns}
            data={history}
            isLoading={isLoading}
            emptyMessage="No subscription history records exist for this organization."
          />

          {meta && (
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
                Page {meta.page} of {meta.totalPages} ({meta.total} total record
                {meta.total === 1 ? '' : 's'})
                {isFetching && !isLoading ? ' • Updating...' : ''}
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
