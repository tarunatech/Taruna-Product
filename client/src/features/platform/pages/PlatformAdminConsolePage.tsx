import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Building2,
  Clock,
  CreditCard,
  Eye,
  FileSearch,
  Globe,
  Layers,
  Package,
  RefreshCw,
  Search,
  TrendingUp,
  Users,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { ReasonConfirmModal } from '@/components/ui/ReasonConfirmModal';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { extractApiError } from '@/utils/apiError';
import {
  usePlatformAuditPreview,
  usePlatformOrganizations,
  usePlatformOverview,
  useUpdatePlatformOrganizationStatus,
} from '../hooks/usePlatformAdmin';
import {
  PlatformOrganizationListItem,
  PlatformOrganizationStatus,
} from '../types/platformAdmin.types';
import { formatAuditActorPrimary } from '../utils/auditLogHelpers';
import {
  formatAuditPreviewDescription,
  getAuditTargetBadgeVariant,
  getSafeNormalUsersCount,
  getSortedCurrencyMrr,
  RECENT_AUDIT_PREVIEW_LIMIT,
  SUBSCRIPTION_STATUS_DISPLAY_ORDER,
} from '../utils/platformOverviewHelpers';
import {
  formatDateTimeOrDash,
  formatPriceFromCents,
} from '../utils/subscriptionLifecycleHelpers';

const SkeletonBlock: React.FC<{ width?: string; height?: string }> = ({
  width = '100%',
  height = '1rem',
}) => (
  <div
    aria-hidden="true"
    style={{
      width,
      height,
      borderRadius: 'var(--radius-sm)',
      backgroundColor: 'var(--bg-hover)',
    }}
  />
);

interface PendingStatusChange {
  organization: PlatformOrganizationListItem;
  nextStatus: PlatformOrganizationStatus;
}

export const PlatformAdminConsolePage: React.FC = () => {
  const { platformRole } = useAuth();

  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PlatformOrganizationStatus | ''>('');
  const [pendingChange, setPendingChange] = useState<PendingStatusChange | null>(null);
  const [successFeedback, setSuccessFeedback] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      setDebouncedSearch((prev) => {
        if (prev !== trimmed) {
          setPage(1);
        }
        return trimmed;
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  const overviewQuery = usePlatformOverview();
  const recentAuditQuery = usePlatformAuditPreview(RECENT_AUDIT_PREVIEW_LIMIT);
  const orgsQuery = usePlatformOrganizations({
    page,
    limit,
    search: debouncedSearch || undefined,
    status: statusFilter || undefined,
  });
  const updateStatusMutation = useUpdatePlatformOrganizationStatus();

  const overview = overviewQuery.data;
  const recentAuditLogs = recentAuditQuery.data || [];
  const organizations = orgsQuery.data?.items || [];
  const meta = orgsQuery.data?.meta;

  const isRefreshingAny =
    overviewQuery.isFetching || recentAuditQuery.isFetching || orgsQuery.isFetching;

  const handleRefreshAll = () => {
    void Promise.all([
      overviewQuery.refetch(),
      recentAuditQuery.refetch(),
      orgsQuery.refetch(),
    ]);
  };

  const hasActiveFilters = Boolean(debouncedSearch || statusFilter);

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('');
    setPage(1);
  };

  const handleConfirmStatusChange = async (reason: string) => {
    if (!pendingChange) return;
    const { organization, nextStatus } = pendingChange;

    await updateStatusMutation.mutateAsync({
      organizationId: organization.id,
      status: nextStatus,
      reason,
    });

    setPendingChange(null);
    setSuccessFeedback(
      `Organization "${organization.name}" status updated to ${nextStatus}.`
    );
  };

  const columns: Column<PlatformOrganizationListItem>[] = [
    {
      header: 'Organization',
      render: (org) => (
        <div>
          <Link
            to={ROUTES.PLATFORM_ADMIN_ORGANIZATION_DETAIL(org.id)}
            style={{ fontWeight: 600, color: 'var(--text-primary)' }}
          >
            {org.name}
          </Link>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {org.currency} • {org.timezone}
          </div>
        </div>
      ),
    },
    {
      header: 'Slug',
      render: (org) => (
        <span style={{ color: 'var(--text-secondary)', fontFamily: 'monospace', fontSize: '0.82rem' }}>
          {org.slug}
        </span>
      ),
    },
    {
      header: 'Members',
      render: (org) => <span>{org.memberCount}</span>,
      width: '90px',
    },
    {
      header: 'Active Modules',
      render: (org) => {
        const active = org.activeModules || [];
        if (active.length === 0) {
          return (
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>None</span>
          );
        }
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
            {active.map((mod) => (
              <Badge key={`${mod.productKey}:${mod.moduleKey}`} variant="primary">
                {mod.moduleKey.toUpperCase()}
              </Badge>
            ))}
          </div>
        );
      },
    },
    {
      header: 'Status',
      render: (org) => (
        <Badge variant={org.status === 'ACTIVE' ? 'success' : 'danger'}>{org.status}</Badge>
      ),
      width: '120px',
    },
    {
      header: 'Created',
      render: (org) => (
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          {new Date(org.createdAt).toLocaleDateString()}
        </span>
      ),
      width: '130px',
    },
    {
      header: 'Actions',
      render: (org) => {
        const nextStatus: PlatformOrganizationStatus =
          org.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
        return (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <Link to={ROUTES.PLATFORM_ADMIN_ORGANIZATION_DETAIL(org.id)}>
              <Button size="sm" variant="ghost" type="button">
                <Eye size={14} /> Details
              </Button>
            </Link>
            <Button
              size="sm"
              type="button"
              variant={org.status === 'ACTIVE' ? 'danger' : 'secondary'}
              disabled={updateStatusMutation.isPending}
              onClick={() => {
                setSuccessFeedback(null);
                setPendingChange({ organization: org, nextStatus });
              }}
            >
              {org.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
            </Button>
          </div>
        );
      },
      width: '210px',
    },
  ];

  const orgsError = orgsQuery.isError
    ? extractApiError(orgsQuery.error, 'Failed to load global organizations directory.')
    : null;
  const overviewError = overviewQuery.isError
    ? extractApiError(overviewQuery.error, 'Failed to load platform overview metrics.')
    : null;
  const recentAuditError = recentAuditQuery.isError
    ? extractApiError(recentAuditQuery.error, 'Failed to load recent global audit activity.')
    : null;

  const normalUsersCount = overview ? getSafeNormalUsersCount(overview) : 0;
  const currencyMrrList = overview
    ? getSortedCurrencyMrr(overview.estimatedContractMrrByCurrency)
    : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      {/* Header */}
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
          <h1 style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Global Platform Administration
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            SaaS-wide oversight across all tenant organizations, subscriptions, plans, users, and global audit activity.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Button
            size="sm"
            variant="secondary"
            type="button"
            disabled={isRefreshingAny}
            onClick={handleRefreshAll}
          >
            <RefreshCw size={14} />
            <span>{isRefreshingAny ? 'Refreshing...' : 'Refresh'}</span>
          </Button>
          <Badge variant="primary">{platformRole || 'UNKNOWN'}</Badge>
        </div>
      </div>

      {/* Platform Admin Section Navigation */}
      <nav
        aria-label="Platform Admin Sections"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          flexWrap: 'wrap',
          borderBottom: '1px solid var(--border-color)',
          paddingBottom: '0.65rem',
        }}
      >
        <Link
          to={ROUTES.PLATFORM_ADMIN}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.45rem 0.85rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--primary-light)',
            color: 'var(--primary)',
            fontWeight: 600,
            fontSize: '0.84rem',
          }}
        >
          <Globe size={15} />
          <span>Organizations</span>
        </Link>

        <Link
          to={ROUTES.PLATFORM_ADMIN_PLANS}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.45rem 0.85rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-card)',
            color: 'var(--text-secondary)',
            fontWeight: 500,
            fontSize: '0.84rem',
            border: '1px solid var(--border-color)',
          }}
        >
          <CreditCard size={15} />
          <span>Subscription Plans</span>
        </Link>

        <Link
          to={ROUTES.PLATFORM_ADMIN_AUDIT_LOGS}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.45rem 0.85rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-card)',
            color: 'var(--text-secondary)',
            fontWeight: 500,
            fontSize: '0.84rem',
            border: '1px solid var(--border-color)',
          }}
        >
          <FileSearch size={15} />
          <span>Global Audit Logs</span>
        </Link>
      </nav>

      {/* Overview Telemetry Error State (Isolated — does not block Activity or Organizations) */}
      {overviewError && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <FeedbackAlert
            variant="error"
            title="Platform overview telemetry unavailable"
            message={overviewError.message}
            details={overviewError.details}
          />
          <div>
            <Button
              size="sm"
              variant="secondary"
              type="button"
              onClick={() => void overviewQuery.refetch()}
            >
              <RefreshCw size={14} /> Retry Overview
            </Button>
          </div>
        </div>
      )}

      {/* Telemetry Cards */}
      {overviewQuery.isLoading ? (
        <div
          aria-label="Loading platform telemetry cards"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 205px), 1fr))',
            gap: '1rem',
          }}
        >
          {Array.from({ length: 5 }).map((_, idx) => (
            <Card key={idx} style={{ padding: '1rem 1.15rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <SkeletonBlock width="60%" height="0.85rem" />
              <SkeletonBlock width="40%" height="1.6rem" />
              <SkeletonBlock width="85%" height="0.75rem" />
            </Card>
          ))}
        </div>
      ) : (
        overview && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 205px), 1fr))',
              gap: '1rem',
            }}
          >
            <Card style={{ padding: '1rem 1.15rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Organizations
                </span>
                <Building2 size={16} color="var(--primary)" />
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: 700 }}>
                {overview.totalOrganizations}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {overview.activeOrganizations} active • {overview.suspendedOrganizations} suspended
              </div>
            </Card>

            <Card style={{ padding: '1rem 1.15rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Registered Users
                </span>
                <Users size={16} color="var(--primary)" />
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: 700 }}>{overview.totalUsers}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {normalUsersCount} normal • {overview.platformOwnersCount} owner(s)
              </div>
            </Card>

            <Card style={{ padding: '1rem 1.15rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Subscription Plans
                </span>
                <Layers size={16} color="var(--primary)" />
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: 700 }}>{overview.plans.total}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {overview.plans.active} active • {overview.plans.public} public
              </div>
            </Card>

            <Card style={{ padding: '1rem 1.15rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Trials Expiring Soon
                </span>
                <Clock
                  size={16}
                  color={
                    overview.subscriptions.trialsExpiringSoonCount > 0
                      ? 'var(--warning)'
                      : 'var(--primary)'
                  }
                />
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: 700 }}>
                {overview.subscriptions.trialsExpiringSoonCount}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Within next {overview.subscriptions.trialsExpiringWindowDays} days
              </div>
            </Card>

            <Card style={{ padding: '1rem 1.15rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Registered Modules
                </span>
                <Package size={16} color="var(--primary)" />
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: 700 }}>
                {overview.registeredModulesCount}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Runtime catalog count
              </div>
            </Card>
          </div>
        )
      )}

      {/* Subscription Insights & Recent Global Audit Activity */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
          gap: '1rem',
          alignItems: 'start',
        }}
      >
        {/* Subscription Lifecycle Distribution & Estimated Contract MRR */}
        <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.1rem', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <CreditCard size={18} color="var(--primary)" />
              <h2 style={{ fontSize: '1.05rem', fontWeight: 600 }}>
                Subscriptions & Estimated Contract MRR
              </h2>
            </div>
            <Link
              to={ROUTES.PLATFORM_ADMIN_PLANS}
              style={{ fontSize: '0.8rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
            >
              <span>Manage Plans</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          {overviewQuery.isLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <SkeletonBlock height="2.2rem" />
              <SkeletonBlock height="2.2rem" />
              <SkeletonBlock height="3.5rem" />
            </div>
          ) : overviewError ? (
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Subscription distribution and Estimated Contract MRR could not be loaded. Use Retry Overview above.
            </p>
          ) : overview ? (
            <>
              {/* Status Breakdown */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                  Current Subscriptions by Effective Status
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 120px), 1fr))',
                    gap: '0.55rem',
                  }}
                >
                  {SUBSCRIPTION_STATUS_DISPLAY_ORDER.map((item) => (
                    <div
                      key={item.status}
                      style={{
                        padding: '0.55rem 0.7rem',
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: 'var(--bg-primary)',
                        border: '1px solid var(--border-color)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.4rem',
                      }}
                    >
                      <Badge variant={item.badgeVariant}>{item.label}</Badge>
                      <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                        {overview.subscriptions.byStatus[item.status]}
                      </span>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    marginTop: '0.25rem',
                    padding: '0.6rem 0.8rem',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor:
                      overview.subscriptions.organizationsWithoutCurrent > 0
                        ? 'var(--warning-light)'
                        : 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '0.84rem',
                  }}
                >
                  <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                    Organizations without a current subscription
                  </span>
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {overview.subscriptions.organizationsWithoutCurrent}
                  </strong>
                </div>
              </div>

              {/* Estimated Contract MRR */}
              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <TrendingUp size={15} color="var(--primary)" />
                    <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      Estimated Contract MRR (by Currency)
                    </span>
                  </div>
                  <Badge variant="neutral">Snapshot Estimate</Badge>
                </div>

                <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                  Normalized monthly value from eligible active paid Monthly and Yearly subscription snapshots grouped separately by currency (excludes trials, legacy, cancelled, expired, and suspended subscriptions). Not collected cash revenue.
                </p>

                {currencyMrrList.length === 0 ? (
                  <div
                    style={{
                      padding: '0.85rem',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px dashed var(--border-color)',
                      fontSize: '0.83rem',
                      color: 'var(--text-muted)',
                      textAlign: 'center',
                    }}
                  >
                    No eligible active paid contracts yet for Estimated Contract MRR.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {currencyMrrList.map((row) => (
                      <div
                        key={row.currency}
                        style={{
                          padding: '0.65rem 0.85rem',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: 'var(--bg-primary)',
                          border: '1px solid var(--border-color)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '0.75rem',
                          flexWrap: 'wrap',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Badge variant="primary">{row.currency}</Badge>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            {row.activePaidSubscriptionsCount} active paid subscription
                            {row.activePaidSubscriptionsCount === 1 ? '' : 's'}
                          </span>
                        </div>
                        <span style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                          {formatPriceFromCents(row.estimatedMonthlyCents, row.currency)} / mo
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </Card>

        {/* Recent Global Audit Activity Preview */}
        <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Activity size={18} color="var(--primary)" />
              <h2 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Recent Global Activity</h2>
            </div>
            <Link
              to={ROUTES.PLATFORM_ADMIN_AUDIT_LOGS}
              style={{ fontSize: '0.8rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
            >
              <span>View Full Audit Log</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          {recentAuditQuery.isLoading ? (
            <div aria-label="Loading recent global audit activity" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '0.7rem 0.8rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.45rem',
                  }}
                >
                  <SkeletonBlock width="70%" height="0.9rem" />
                  <SkeletonBlock width="50%" height="0.75rem" />
                </div>
              ))}
            </div>
          ) : recentAuditError ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <FeedbackAlert
                variant="error"
                title="Failed to load recent audit activity"
                message={recentAuditError.message}
                details={recentAuditError.details}
              />
              <div>
                <Button
                  size="sm"
                  variant="secondary"
                  type="button"
                  onClick={() => void recentAuditQuery.refetch()}
                >
                  <RefreshCw size={14} /> Retry Activity Feed
                </Button>
              </div>
            </div>
          ) : recentAuditLogs.length === 0 ? (
            <div
              style={{
                padding: '1.5rem 1rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-primary)',
                border: '1px dashed var(--border-color)',
                textAlign: 'center',
                color: 'var(--text-muted)',
                fontSize: '0.85rem',
              }}
            >
              No global platform audit events have been recorded yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {recentAuditLogs.map((log) => {
                const { headline, reasonPreview } = formatAuditPreviewDescription(log);
                return (
                  <div
                    key={log.id}
                    style={{
                      padding: '0.7rem 0.85rem',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.35rem',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '0.5rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <Badge variant={getAuditTargetBadgeVariant(log.targetType)}>
                          {log.targetType}
                        </Badge>
                        <span style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                          {headline}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {formatDateTimeOrDash(log.createdAt)}
                      </span>
                    </div>

                    {reasonPreview && (
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                        {reasonPreview}
                      </p>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.5rem',
                        flexWrap: 'wrap',
                        fontSize: '0.75rem',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <span>Actor: {formatAuditActorPrimary(log)}</span>
                      {log.targetOrganizationId && (
                        <Link
                          to={ROUTES.PLATFORM_ADMIN_ORGANIZATION_DETAIL(log.targetOrganizationId)}
                          style={{ fontSize: '0.75rem', fontWeight: 600 }}
                        >
                          Inspect Organization
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {successFeedback && (
        <FeedbackAlert
          variant="success"
          message={successFeedback}
          onDismiss={() => setSuccessFeedback(null)}
        />
      )}

      {/* Global Organizations Directory */}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Globe size={18} color="var(--primary)" />
            <h2 style={{ fontSize: '1.08rem', fontWeight: 600 }}>All Platform Organizations</h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                padding: '0.4rem 0.7rem',
                minWidth: '230px',
              }}
            >
              <Search size={14} color="var(--text-muted)" />
              <input
                type="search"
                aria-label="Search organizations by name or slug"
                placeholder="Search name or slug..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  outline: 'none',
                  fontSize: '0.85rem',
                  color: 'var(--text-primary)',
                  width: '100%',
                }}
              />
            </div>

            <select
              aria-label="Filter organizations by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as PlatformOrganizationStatus | '');
                setPage(1);
              }}
              style={{
                padding: '0.45rem 0.75rem',
                backgroundColor: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.85rem',
                outline: 'none',
              }}
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>

            {hasActiveFilters && (
              <Button size="sm" variant="ghost" type="button" onClick={handleResetFilters}>
                Reset
              </Button>
            )}
          </div>
        </div>

        {orgsError ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <FeedbackAlert
              variant="error"
              message={orgsError.message}
              details={orgsError.details}
            />
            <div>
              <Button
                size="sm"
                variant="secondary"
                type="button"
                onClick={() => void orgsQuery.refetch()}
              >
                <RefreshCw size={14} /> Retry Organizations
              </Button>
            </div>
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={organizations}
              isLoading={orgsQuery.isLoading}
              emptyMessage={
                hasActiveFilters
                  ? 'No organizations match the current search or status filters.'
                  : 'No organizations found.'
              }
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
                  Page {meta.page} of {meta.totalPages} ({meta.total} total organization
                  {meta.total === 1 ? '' : 's'})
                  {orgsQuery.isFetching && !orgsQuery.isLoading ? ' • Updating...' : ''}
                </span>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    disabled={page <= 1 || orgsQuery.isFetching}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    disabled={page >= meta.totalPages || orgsQuery.isFetching}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      <ReasonConfirmModal
        isOpen={Boolean(pendingChange)}
        onClose={() => {
          if (!updateStatusMutation.isPending) {
            setPendingChange(null);
          }
        }}
        onConfirm={handleConfirmStatusChange}
        title={
          pendingChange?.nextStatus === 'SUSPENDED'
            ? `Suspend "${pendingChange.organization.name}"`
            : `Activate "${pendingChange?.organization.name || ''}"`
        }
        description={
          pendingChange?.nextStatus === 'SUSPENDED'
            ? 'Suspending this organization blocks tenant workspace access globally and records an immutable audit log entry.'
            : 'Activating this organization restores tenant operational access globally and records an immutable audit log entry.'
        }
        confirmLabel={
          pendingChange?.nextStatus === 'SUSPENDED'
            ? 'Suspend Organization'
            : 'Activate Organization'
        }
        confirmVariant={pendingChange?.nextStatus === 'SUSPENDED' ? 'danger' : 'primary'}
        reasonPlaceholder={
          pendingChange?.nextStatus === 'SUSPENDED'
            ? 'e.g., Policy violation investigation or customer request...'
            : 'e.g., Verification completed and cleared for reactivation...'
        }
        isSubmitting={updateStatusMutation.isPending}
      />
    </div>
  );
};
