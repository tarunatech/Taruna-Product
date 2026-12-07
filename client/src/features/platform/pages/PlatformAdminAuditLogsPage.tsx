import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCard,
  Eye,
  FileSearch,
  Filter,
  Globe,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { extractApiError } from '@/utils/apiError';
import { usePlatformAuditLogs, usePlatformOrganizations } from '../hooks/usePlatformAdmin';
import {
  GlobalAuditLogItemDto,
  ListGlobalAuditLogsQuery,
} from '../types/platformAdmin.types';
import {
  AUDIT_LOG_PAGE_SIZES,
  AuditLogFilterDraft,
  DEFAULT_AUDIT_LOG_PAGE_SIZE,
  formatAuditActorPrimary,
  GLOBAL_AUDIT_TARGET_TYPES,
  KNOWN_GLOBAL_AUDIT_ACTIONS,
  MAX_AUDIT_ACTION_LENGTH,
  validateAndBuildAuditLogsFilter,
} from '../utils/auditLogHelpers';
import { formatDateTimeOrDash } from '../utils/subscriptionLifecycleHelpers';
import { AuditLogDetailModal } from '../components/admin/AuditLogDetailModal';

const CUSTOM_OPTION_VALUE = '__CUSTOM__';

const INITIAL_DRAFT: AuditLogFilterDraft = {
  targetType: '',
  action: '',
  targetOrganizationId: '',
  actorUserId: '',
  fromDate: '',
  toDate: '',
};

const selectStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.58rem 0.8rem',
  backgroundColor: 'var(--bg-secondary)',
  color: 'var(--text-primary)',
  border: '1px solid var(--border-color)',
  borderRadius: 'var(--radius-md)',
  fontSize: '0.88rem',
  outline: 'none',
};

export const PlatformAdminAuditLogsPage: React.FC = () => {
  const { platformRole } = useAuth();

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<number>(DEFAULT_AUDIT_LOG_PAGE_SIZE);

  const [draft, setDraft] = useState<AuditLogFilterDraft>(INITIAL_DRAFT);
  const [useCustomAction, setUseCustomAction] = useState(false);
  const [useCustomOrgUuid, setUseCustomOrgUuid] = useState(false);

  const [appliedFilters, setAppliedFilters] = useState<
    Omit<ListGlobalAuditLogsQuery, 'page' | 'limit'>
  >({});
  const [filterError, setFilterError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof AuditLogFilterDraft, string>>
  >({});

  const [selectedLog, setSelectedLog] = useState<GlobalAuditLogItemDto | null>(null);

  const targetTypeId = useId();
  const actionPresetId = useId();
  const orgSelectId = useId();
  const fromDateId = useId();
  const toDateId = useId();
  const pageSizeId = useId();

  const orgsQuery = usePlatformOrganizations({ page: 1, limit: 100 });
  const orgOptions = orgsQuery.data?.items || [];

  const auditQuery = usePlatformAuditLogs({
    page,
    limit,
    ...appliedFilters,
  });

  const logs = auditQuery.data?.items || [];
  const meta = auditQuery.data?.meta;

  const hasAppliedFilters = Boolean(
    appliedFilters.targetType ||
      appliedFilters.action ||
      appliedFilters.targetOrganizationId ||
      appliedFilters.actorUserId ||
      appliedFilters.from ||
      appliedFilters.to
  );

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateAndBuildAuditLogsFilter(draft);
    if (!validation.ok) {
      setFilterError(validation.message);
      setFieldErrors(validation.fieldErrors);
      return;
    }

    setFilterError(null);
    setFieldErrors({});
    setPage(1);
    setAppliedFilters(validation.filters);
  };

  const handleResetFilters = () => {
    setDraft(INITIAL_DRAFT);
    setUseCustomAction(false);
    setUseCustomOrgUuid(false);
    setFilterError(null);
    setFieldErrors({});
    setPage(1);
    setAppliedFilters({});
  };

  const handlePageSizeChange = (nextLimit: number) => {
    setLimit(nextLimit);
    setPage(1);
  };

  const columns: Column<GlobalAuditLogItemDto>[] = [
    {
      header: 'Timestamp',
      render: (log) => (
        <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
          {formatDateTimeOrDash(log.createdAt)}
        </span>
      ),
    },
    {
      header: 'Action',
      render: (log) => <Badge variant="primary">{log.action}</Badge>,
    },
    {
      header: 'Target',
      render: (log) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
            <Badge variant="neutral">{log.targetType}</Badge>
            <span
              style={{
                fontFamily: 'monospace',
                fontSize: '0.76rem',
                color: 'var(--text-secondary)',
              }}
              title={log.targetId}
            >
              {log.targetId}
            </span>
          </div>
          {log.targetOrganizationId && (
            <span
              style={{
                fontFamily: 'monospace',
                fontSize: '0.72rem',
                color: 'var(--text-muted)',
              }}
              title={`Organization ID: ${log.targetOrganizationId}`}
            >
              Org: {log.targetOrganizationId}
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'Actor',
      render: (log) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
          <span style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>
            {formatAuditActorPrimary(log)}
          </span>
          <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
            {log.actorPlatformRole || 'UNKNOWN'}
          </span>
        </div>
      ),
    },
    {
      header: 'Reason',
      render: (log) => (
        <span
          style={{
            display: 'block',
            maxWidth: '260px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            color: log.reason ? 'var(--text-primary)' : 'var(--text-muted)',
            fontSize: '0.84rem',
          }}
          title={log.reason || undefined}
        >
          {log.reason || '—'}
        </span>
      ),
    },
    {
      header: 'Details',
      render: (log) => (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button size="sm" variant="ghost" type="button" onClick={() => setSelectedLog(log)}>
            <Eye size={14} /> Inspect
          </Button>
        </div>
      ),
      width: '110px',
    },
  ];

  const listError = auditQuery.isError
    ? extractApiError(auditQuery.error, 'Failed to load global audit logs.')
    : null;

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
            Global Audit Log Explorer
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            Read-only global SaaS administration trail across organizations, subscription plans, and
            tenant subscription lifecycle events.
          </p>
        </div>
        <Badge variant="primary">{platformRole || 'UNKNOWN'}</Badge>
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
            backgroundColor: 'var(--bg-card)',
            color: 'var(--text-secondary)',
            fontWeight: 500,
            fontSize: '0.84rem',
            border: '1px solid var(--border-color)',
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
            backgroundColor: 'var(--primary-light)',
            color: 'var(--primary)',
            fontWeight: 600,
            fontSize: '0.84rem',
          }}
        >
          <FileSearch size={15} />
          <span>Global Audit Logs</span>
        </Link>
      </nav>

      {/* Filter Card */}
      <Card style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <form
          onSubmit={handleApplyFilters}
          style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Audit Event Filters</h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                Dates are interpreted as inclusive UTC calendar dates (`00:00:00.000Z` to
                `23:59:59.999Z`). Action matches exact event names.
              </p>
            </div>
          </div>

          {filterError && <FeedbackAlert variant="error" message={filterError} />}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '0.85rem',
              alignItems: 'start',
            }}
          >
            {/* Target Type */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label
                htmlFor={targetTypeId}
                style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }}
              >
                Target Type
              </label>
              <select
                id={targetTypeId}
                value={draft.targetType}
                onChange={(e) => setDraft((prev) => ({ ...prev, targetType: e.target.value }))}
                style={selectStyle}
              >
                <option value="">All Target Types</option>
                {GLOBAL_AUDIT_TARGET_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              {fieldErrors.targetType && (
                <span style={{ fontSize: '0.78rem', color: 'var(--danger)' }}>
                  {fieldErrors.targetType}
                </span>
              )}
            </div>

            {/* Exact Action */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label
                htmlFor={actionPresetId}
                style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }}
              >
                Action (Exact Match)
              </label>
              <select
                id={actionPresetId}
                value={useCustomAction ? CUSTOM_OPTION_VALUE : draft.action}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === CUSTOM_OPTION_VALUE) {
                    setUseCustomAction(true);
                    setDraft((prev) => ({ ...prev, action: '' }));
                  } else {
                    setUseCustomAction(false);
                    setDraft((prev) => ({ ...prev, action: val }));
                  }
                }}
                style={selectStyle}
              >
                <option value="">All Actions</option>
                {KNOWN_GLOBAL_AUDIT_ACTIONS.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
                <option value={CUSTOM_OPTION_VALUE}>Custom exact action...</option>
              </select>
              {useCustomAction && (
                <Input
                  aria-label="Custom exact action"
                  value={draft.action}
                  maxLength={MAX_AUDIT_ACTION_LENGTH}
                  onChange={(e) => setDraft((prev) => ({ ...prev, action: e.target.value }))}
                  placeholder="Enter exact action name (e.g. PLAN_CREATED)"
                  error={fieldErrors.action}
                />
              )}
              {!useCustomAction && fieldErrors.action && (
                <span style={{ fontSize: '0.78rem', color: 'var(--danger)' }}>
                  {fieldErrors.action}
                </span>
              )}
            </div>

            {/* Target Organization UUID */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label
                htmlFor={orgSelectId}
                style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }}
              >
                Target Organization
              </label>
              <select
                id={orgSelectId}
                value={useCustomOrgUuid ? CUSTOM_OPTION_VALUE : draft.targetOrganizationId}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === CUSTOM_OPTION_VALUE) {
                    setUseCustomOrgUuid(true);
                    setDraft((prev) => ({ ...prev, targetOrganizationId: '' }));
                  } else {
                    setUseCustomOrgUuid(false);
                    setDraft((prev) => ({ ...prev, targetOrganizationId: val }));
                  }
                }}
                style={selectStyle}
              >
                <option value="">All Organizations</option>
                {orgOptions.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.slug})
                  </option>
                ))}
                <option value={CUSTOM_OPTION_VALUE}>Enter Organization UUID...</option>
              </select>
              {useCustomOrgUuid && (
                <Input
                  aria-label="Target Organization UUID"
                  value={draft.targetOrganizationId}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, targetOrganizationId: e.target.value }))
                  }
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  error={fieldErrors.targetOrganizationId}
                />
              )}
              {!useCustomOrgUuid && fieldErrors.targetOrganizationId && (
                <span style={{ fontSize: '0.78rem', color: 'var(--danger)' }}>
                  {fieldErrors.targetOrganizationId}
                </span>
              )}
            </div>

            {/* Actor User UUID */}
            <Input
              label="Actor User ID (UUID)"
              value={draft.actorUserId}
              onChange={(e) => setDraft((prev) => ({ ...prev, actorUserId: e.target.value }))}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              error={fieldErrors.actorUserId}
              helperText="Exact Platform Owner user UUID filter."
            />

            {/* From UTC Date */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label
                htmlFor={fromDateId}
                style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }}
              >
                From Date (UTC)
              </label>
              <input
                id={fromDateId}
                type="date"
                value={draft.fromDate}
                onChange={(e) => setDraft((prev) => ({ ...prev, fromDate: e.target.value }))}
                style={{
                  ...selectStyle,
                  border: fieldErrors.fromDate
                    ? '1px solid var(--danger)'
                    : '1px solid var(--border-color)',
                }}
              />
              {fieldErrors.fromDate && (
                <span style={{ fontSize: '0.78rem', color: 'var(--danger)' }}>
                  {fieldErrors.fromDate}
                </span>
              )}
            </div>

            {/* To UTC Date */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label
                htmlFor={toDateId}
                style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }}
              >
                To Date (UTC)
              </label>
              <input
                id={toDateId}
                type="date"
                value={draft.toDate}
                onChange={(e) => setDraft((prev) => ({ ...prev, toDate: e.target.value }))}
                style={{
                  ...selectStyle,
                  border: fieldErrors.toDate
                    ? '1px solid var(--danger)'
                    : '1px solid var(--border-color)',
                }}
              />
              {fieldErrors.toDate && (
                <span style={{ fontSize: '0.78rem', color: 'var(--danger)' }}>
                  {fieldErrors.toDate}
                </span>
              )}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.75rem',
              paddingTop: '0.25rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <label
                htmlFor={pageSizeId}
                style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}
              >
                Rows per page:
              </label>
              <select
                id={pageSizeId}
                value={limit}
                onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                style={{
                  padding: '0.38rem 0.65rem',
                  backgroundColor: 'var(--bg-secondary)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.83rem',
                }}
              >
                {AUDIT_LOG_PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
              <Button type="button" variant="secondary" onClick={handleResetFilters}>
                <RotateCcw size={14} /> Reset Filters
              </Button>
              <Button type="submit" variant="primary">
                <Filter size={14} /> Apply Filters
              </Button>
            </div>
          </div>
        </form>
      </Card>

      {/* Audit Feed Table Card */}
      <Card style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <h2 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Global Audit Records</h2>
          {meta && (
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Sorted newest first
            </span>
          )}
        </div>

        {listError ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <FeedbackAlert
              variant="error"
              message={listError.message}
              details={listError.details}
            />
            <div>
              <Button
                size="sm"
                variant="secondary"
                type="button"
                onClick={() => auditQuery.refetch()}
                disabled={auditQuery.isFetching}
              >
                <RefreshCw size={14} /> Retry
              </Button>
            </div>
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={logs}
              isLoading={auditQuery.isLoading}
              emptyMessage={
                hasAppliedFilters
                  ? 'No global audit records match the applied filters.'
                  : 'No global audit records found.'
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
                  Page {meta.page} of {meta.totalPages} ({meta.total} total record
                  {meta.total === 1 ? '' : 's'})
                  {auditQuery.isFetching && !auditQuery.isLoading ? ' • Updating...' : ''}
                </span>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    disabled={page <= 1 || auditQuery.isFetching}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    disabled={page >= meta.totalPages || auditQuery.isFetching}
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

      <AuditLogDetailModal
        isOpen={Boolean(selectedLog)}
        log={selectedLog}
        onClose={() => setSelectedLog(null)}
      />
    </div>
  );
};
