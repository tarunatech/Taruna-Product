import React, { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CreditCard, RefreshCw, ShieldAlert } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useOrganizationId } from '@/app/api/apiClient';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { extractApiError } from '@/utils/apiError';
import {
  useDiscoverableOrganizations,
  useTenantSubscriptionHistory,
  useTenantSubscriptionSummary,
} from '../hooks/useTenantSubscription';
import {
  classifySubscriptionSummaryError,
  DEFAULT_TENANT_HISTORY_PAGE_SIZE,
  resolveSelectedSubscriptionOrgId,
} from '../utils/tenantSubscriptionHelpers';
import { TenantRecoveryBanner } from '../components/subscription/TenantRecoveryBanner';
import { TenantSubscriptionOverviewCard } from '../components/subscription/TenantSubscriptionOverviewCard';
import { TenantEntitlementsCard } from '../components/subscription/TenantEntitlementsCard';
import { TenantSubscriptionHistoryCard } from '../components/subscription/TenantSubscriptionHistoryCard';

export const TenantSubscriptionPage: React.FC = () => {
  const activeOrgId = useOrganizationId();
  const orgSelectId = useId();

  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLimit] = useState(DEFAULT_TENANT_HISTORY_PAGE_SIZE);

  const discoverableQuery = useDiscoverableOrganizations();
  const discoverableOrgs = discoverableQuery.data || [];

  useEffect(() => {
    const resolved = resolveSelectedSubscriptionOrgId({
      discoverableOrgs,
      activeOrgId,
      currentSelectedOrgId: selectedOrgId,
    });
    if (resolved !== selectedOrgId) {
      setSelectedOrgId(resolved);
      setHistoryPage(1);
    }
  }, [discoverableOrgs, activeOrgId, selectedOrgId]);

  const effectiveSelectedOrgId = resolveSelectedSubscriptionOrgId({
    discoverableOrgs,
    activeOrgId,
    currentSelectedOrgId: selectedOrgId,
  });

  const selectedOrg =
    discoverableOrgs.find((org) => org.id === effectiveSelectedOrgId) || null;

  const summaryQuery = useTenantSubscriptionSummary(effectiveSelectedOrgId);
  const summary = summaryQuery.data;

  // Fetch history only once Owner authorization and summary integrity succeeded for the selected org
  const historyQuery = useTenantSubscriptionHistory(
    effectiveSelectedOrgId,
    historyPage,
    historyLimit,
    { enabled: Boolean(effectiveSelectedOrgId && summaryQuery.isSuccess) }
  );

  const classifiedSummaryError = summaryQuery.isError
    ? classifySubscriptionSummaryError(summaryQuery.error)
    : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.85rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Subscription & Billing
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            Review your organization&apos;s plan, trial status, product access, billing history, and
            recovery instructions.
          </p>
        </div>

        {selectedOrg && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Badge variant={selectedOrg.status === 'ACTIVE' ? 'success' : 'danger'}>
              Org: {selectedOrg.status}
            </Badge>
            <Button
              size="sm"
              variant="secondary"
              type="button"
              disabled={summaryQuery.isFetching || discoverableQuery.isFetching}
              onClick={() => {
                discoverableQuery.refetch();
                if (effectiveSelectedOrgId) {
                  summaryQuery.refetch();
                  historyQuery.refetch();
                }
              }}
            >
              <RefreshCw size={14} /> Refresh
            </Button>
          </div>
        )}
      </div>

      {/* Initial Discovery Loading */}
      {discoverableQuery.isLoading ? (
        <Card style={{ padding: '1.75rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          Loading organizations...
        </Card>
      ) : discoverableQuery.isError ? (
        <Card style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <FeedbackAlert
            variant="error"
            title="Unable to Load Organizations"
            message={
              extractApiError(
                discoverableQuery.error,
                'Failed to discover your organizations.'
              ).message
            }
          />
          <div>
            <Button
              size="sm"
              variant="secondary"
              type="button"
              onClick={() => discoverableQuery.refetch()}
            >
              <RefreshCw size={14} /> Retry
            </Button>
          </div>
        </Card>
      ) : discoverableOrgs.length === 0 ? (
        <Card style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <CreditCard size={18} color="var(--primary)" />
            <h2 style={{ fontSize: '1.08rem', fontWeight: 600 }}>No Organizations Found</h2>
          </div>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            You do not currently belong to any active or recoverable organization. Create or join an
            organization to view its subscription and module entitlements.
          </p>
          <div>
            <Link to={ROUTES.PLATFORM_ORGANIZATIONS}>
              <Button size="sm" variant="primary" type="button">
                Go to Organizations
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <>
          {/* Organization Selector (never writes suspended org into active_org_id) */}
          <Card
            style={{
              padding: '1rem 1.2rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.85rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
              <Building2 size={18} color="var(--primary)" />
              <div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Selected Organization for Subscription View
                </div>
                <div style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {selectedOrg ? `${selectedOrg.name} (/${selectedOrg.slug})` : 'None selected'}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', minWidth: '250px' }}>
              <label
                htmlFor={orgSelectId}
                style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}
              >
                Switch Inspection Organization
              </label>
              <select
                id={orgSelectId}
                value={effectiveSelectedOrgId || ''}
                onChange={(e) => {
                  const nextId = e.target.value || null;
                  setSelectedOrgId(nextId);
                  setHistoryPage(1);
                }}
                style={{
                  padding: '0.5rem 0.75rem',
                  backgroundColor: 'var(--bg-secondary)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.86rem',
                }}
              >
                {discoverableOrgs.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.status === 'SUSPENDED' ? 'SUSPENDED — Recovery View' : 'ACTIVE'})
                  </option>
                ))}
              </select>
            </div>
          </Card>

          {!effectiveSelectedOrgId ? (
            <Card style={{ padding: '1.5rem' }}>
              <FeedbackAlert
                variant="info"
                message="Select an organization above to view its subscription and entitlements."
              />
            </Card>
          ) : summaryQuery.isLoading ? (
            <Card style={{ padding: '1.75rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Loading subscription summary and entitlements...
            </Card>
          ) : classifiedSummaryError ? (
            classifiedSummaryError.kind === 'FORBIDDEN_NOT_OWNER' ? (
              <Card style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--warning)' }}>
                  <ShieldAlert size={20} />
                  <h2 style={{ fontSize: '1.08rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Organization Owner Access Required
                  </h2>
                </div>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  Only an active Organization Owner can view subscription, billing status, and
                  recovery details for{' '}
                  <strong>{selectedOrg?.name || 'this organization'}</strong>.
                </p>
                <FeedbackAlert variant="warning" message={classifiedSummaryError.parsed.message} />
              </Card>
            ) : classifiedSummaryError.kind === 'INTEGRITY_ERROR' ? (
              <Card style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <FeedbackAlert
                  variant="error"
                  title="Subscription Integrity Verification Error"
                  message="Subscription information could not be verified automatically for this organization. Please contact Platform Support so an administrator can inspect and restore your subscription state."
                />
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Error Code: <code>{classifiedSummaryError.parsed.code}</code>
                </div>
                <div>
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    onClick={() => summaryQuery.refetch()}
                  >
                    <RefreshCw size={14} /> Retry
                  </Button>
                </div>
              </Card>
            ) : (
              <Card style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <FeedbackAlert
                  variant="error"
                  title="Failed to Load Subscription Details"
                  message={classifiedSummaryError.parsed.message}
                  details={classifiedSummaryError.parsed.details}
                />
                <div>
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    onClick={() => summaryQuery.refetch()}
                  >
                    <RefreshCw size={14} /> Retry
                  </Button>
                </div>
              </Card>
            )
          ) : summary ? (
            <>
              <TenantRecoveryBanner
                recovery={summary.recovery}
                enforcementEnabled={summary.enforcementEnabled}
              />

              <TenantSubscriptionOverviewCard
                subscription={summary.subscription}
                effectiveStatus={summary.effectiveStatus}
                isTrialing={summary.recovery.isTrialing}
                isLegacyActive={summary.recovery.isLegacyActive}
                isScheduledForCancellation={summary.recovery.isScheduledForCancellation}
              />

              <TenantEntitlementsCard entitlements={summary.entitlements} />

              <TenantSubscriptionHistoryCard
                history={historyQuery.data?.items || []}
                meta={historyQuery.data?.meta}
                page={historyPage}
                onPageChange={setHistoryPage}
                isLoading={historyQuery.isLoading}
                isFetching={historyQuery.isFetching}
                isError={historyQuery.isError}
                errorMessage={
                  historyQuery.isError
                    ? extractApiError(
                        historyQuery.error,
                        'Failed to load organization subscription history.'
                      ).message
                    : undefined
                }
                onRetry={() => historyQuery.refetch()}
              />
            </>
          ) : null}
        </>
      )}
    </div>
  );
};
