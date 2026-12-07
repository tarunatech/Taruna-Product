import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCard,
  Eye,
  FileSearch,
  Globe,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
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
  useActivatePlatformPlan,
  useDeactivatePlatformPlan,
  usePlatformPlans,
} from '../hooks/usePlatformAdmin';
import { ApiFieldError } from '@/types/common';
import { AdminPlanDto } from '../types/platformAdmin.types';
import { getPlanEditability } from '../utils/planAdminHelpers';
import { formatPriceFromCents } from '../utils/subscriptionLifecycleHelpers';
import { PlanDetailModal } from '../components/admin/PlanDetailModal';
import { PlanFormModal } from '../components/admin/PlanFormModal';

type BooleanFilterValue = '' | 'true' | 'false';

interface PendingPlanStatusAction {
  plan: AdminPlanDto;
  action: 'activate' | 'deactivate';
}

export const PlatformAdminPlansPage: React.FC = () => {
  const { platformRole } = useAuth();

  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<BooleanFilterValue>('');
  const [publicFilter, setPublicFilter] = useState<BooleanFilterValue>('');

  const [detailPlanId, setDetailPlanId] = useState<string | null>(null);
  const [formState, setFormState] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit';
    plan: AdminPlanDto | null;
  }>({
    isOpen: false,
    mode: 'create',
    plan: null,
  });
  const [pendingStatusAction, setPendingStatusAction] = useState<PendingPlanStatusAction | null>(
    null
  );
  const [feedback, setFeedback] = useState<{
    variant: 'success' | 'error';
    message: string;
    details?: ApiFieldError[];
  } | null>(null);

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

  const plansQuery = usePlatformPlans({
    page,
    limit,
    isActive: activeFilter === '' ? undefined : activeFilter === 'true',
    isPublic: publicFilter === '' ? undefined : publicFilter === 'true',
    search: debouncedSearch || undefined,
  });

  const activateMutation = useActivatePlatformPlan();
  const deactivateMutation = useDeactivatePlatformPlan();

  const plans = plansQuery.data?.items || [];
  const meta = plansQuery.data?.meta;
  const hasActiveFilters = Boolean(debouncedSearch || activeFilter || publicFilter);

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setActiveFilter('');
    setPublicFilter('');
    setPage(1);
  };

  const handleOpenCreate = () => {
    setFeedback(null);
    setFormState({ isOpen: true, mode: 'create', plan: null });
  };

  const handleOpenEdit = (plan: AdminPlanDto) => {
    setFeedback(null);
    setDetailPlanId(null);
    setFormState({ isOpen: true, mode: 'edit', plan });
  };

  const isStatusMutating = activateMutation.isPending || deactivateMutation.isPending;

  const handleOpenToggleStatus = (plan: AdminPlanDto) => {
    if (isStatusMutating) return;
    const editability = getPlanEditability(plan);
    if (plan.isActive && !editability.canDeactivate) {
      return;
    }

    const nextAction = plan.isActive ? 'deactivate' : 'activate';
    if (nextAction === 'activate') {
      activateMutation.reset();
    } else {
      deactivateMutation.reset();
    }

    setFeedback(null);
    setDetailPlanId(null);
    setPendingStatusAction({
      plan,
      action: nextAction,
    });
  };

  const handleCloseStatusModal = () => {
    if (isStatusMutating) return;
    if (pendingStatusAction?.action === 'activate') {
      activateMutation.reset();
    } else if (pendingStatusAction?.action === 'deactivate') {
      deactivateMutation.reset();
    }
    setPendingStatusAction(null);
  };

  const handleConfirmStatusAction = async (reason: string) => {
    if (!pendingStatusAction) return;
    const { plan, action } = pendingStatusAction;

    if (action === 'activate') {
      const updated = await activateMutation.mutateAsync({ planId: plan.id, reason });
      setFeedback({
        variant: 'success',
        message: `Plan "${updated.name}" (${updated.code}) has been activated.`,
      });
    } else {
      const updated = await deactivateMutation.mutateAsync({ planId: plan.id, reason });
      setFeedback({
        variant: 'success',
        message: `Plan "${updated.name}" (${updated.code}) has been deactivated.`,
      });
    }

    setPendingStatusAction(null);
  };

  const columns: Column<AdminPlanDto>[] = [
    {
      header: 'Plan',
      render: (plan) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{plan.name}</span>
          <span
            style={{
              fontFamily: 'monospace',
              fontSize: '0.78rem',
              color: 'var(--text-secondary)',
            }}
          >
            {plan.code}
          </span>
          {plan.description && (
            <span
              style={{
                fontSize: '0.76rem',
                color: 'var(--text-muted)',
                maxWidth: '250px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={plan.description}
            >
              {plan.description}
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'Classification',
      render: (plan) => {
        const editability = getPlanEditability(plan);
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
            <Badge variant={editability.isSystemPlan ? 'warning' : 'neutral'}>
              {editability.isSystemPlan ? 'SYSTEM' : 'COMMERCIAL'}
            </Badge>
            <Badge variant={plan.isPublic ? 'primary' : 'neutral'}>
              {plan.isPublic ? 'PUBLIC' : 'PRIVATE'}
            </Badge>
            {plan.isDefaultTrial && <Badge variant="primary">DEFAULT TRIAL</Badge>}
          </div>
        );
      },
    },
    {
      header: 'Pricing & Trial',
      render: (plan) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', fontSize: '0.84rem' }}>
          <span>
            <strong>{formatPriceFromCents(plan.priceMonthlyCents, plan.currency)}</strong> / mo
          </span>
          <span style={{ color: 'var(--text-secondary)' }}>
            {formatPriceFromCents(plan.priceYearlyCents, plan.currency)} / yr
          </span>
          <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
            {plan.currency} • {plan.trialDays > 0 ? `${plan.trialDays}d trial` : 'No trial'}
          </span>
        </div>
      ),
    },
    {
      header: 'Entitlements',
      render: (plan) => {
        const pairs = plan.defaultEntitlements || [];
        const visible = pairs.slice(0, 3);
        const remaining = pairs.length - visible.length;

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              {pairs.length} module{pairs.length === 1 ? '' : 's'}
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
              {visible.map((pair) => (
                <Badge key={`${pair.productKey}:${pair.moduleKey}`} variant="neutral">
                  {pair.productKey}:{pair.moduleKey}
                </Badge>
              ))}
              {remaining > 0 && <Badge variant="neutral">+{remaining} more</Badge>}
            </div>
          </div>
        );
      },
    },
    {
      header: 'Subscribers',
      render: (plan) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', fontSize: '0.84rem' }}>
          <span>
            Current: <strong>{plan.activeSubscriberCount}</strong>
          </span>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Historical: {plan.totalSubscriberCount}
          </span>
        </div>
      ),
    },
    {
      header: 'Status',
      render: (plan) => (
        <Badge variant={plan.isActive ? 'success' : 'danger'}>
          {plan.isActive ? 'ACTIVE' : 'INACTIVE'}
        </Badge>
      ),
    },
    {
      header: 'Actions',
      render: (plan) => {
        const editability = getPlanEditability(plan);
        const toggleDisabled = plan.isActive
          ? !editability.canDeactivate || deactivateMutation.isPending
          : !editability.canActivate || activateMutation.isPending;

        return (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.4rem', flexWrap: 'wrap' }}>
            <Button
              size="sm"
              variant="ghost"
              type="button"
              onClick={() => setDetailPlanId(plan.id)}
            >
              <Eye size={14} /> Details
            </Button>
            <Button
              size="sm"
              variant="secondary"
              type="button"
              onClick={() => handleOpenEdit(plan)}
            >
              <Pencil size={13} /> Edit
            </Button>
            <Button
              size="sm"
              type="button"
              variant={plan.isActive ? 'danger' : 'secondary'}
              disabled={toggleDisabled}
              title={
                plan.isActive && !editability.canDeactivate
                  ? editability.deactivateDisabledReason || undefined
                  : undefined
              }
              onClick={() => handleOpenToggleStatus(plan)}
            >
              {plan.isActive && editability.isSystemPlan && <Lock size={12} />}
              {plan.isActive ? 'Deactivate' : 'Activate'}
            </Button>
          </div>
        );
      },
      width: '265px',
    },
  ];

  const listError = plansQuery.isError
    ? extractApiError(plansQuery.error, 'Failed to load subscription plans catalog.')
    : null;

  const activeStatusMutationError =
    pendingStatusAction?.action === 'activate'
      ? activateMutation.error
      : pendingStatusAction?.action === 'deactivate'
        ? deactivateMutation.error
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
            Subscription Plan Administration
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            Manage SaaS plan pricing, default module entitlements, limits JSON, visibility, and
            lifecycle status.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <Badge variant="primary">{platformRole || 'UNKNOWN'}</Badge>
          <Button type="button" variant="primary" onClick={handleOpenCreate}>
            <Plus size={15} /> Create Plan
          </Button>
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
            backgroundColor: 'var(--primary-light)',
            color: 'var(--primary)',
            fontWeight: 600,
            fontSize: '0.84rem',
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

      {feedback && (
        <FeedbackAlert
          variant={feedback.variant}
          message={feedback.message}
          details={feedback.details}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Plans Catalog Directory */}
      <Card style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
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
            <h2 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Subscription Plans Directory</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
              Protected system plans (FREE_TRIAL and LEGACY_ACTIVE) cannot be deactivated and keep
              structural pricing, currency, trial duration, and entitlements immutable.
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ position: 'relative', minWidth: '220px' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: '0.7rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="search"
                aria-label="Search plans by code or name"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search code or plan name..."
                style={{
                  width: '100%',
                  padding: '0.45rem 0.75rem 0.45rem 2.1rem',
                  backgroundColor: 'var(--bg-primary)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.85rem',
                  outline: 'none',
                }}
              />
            </div>

            <select
              aria-label="Filter plans by active state"
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value as BooleanFilterValue);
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
              <option value="true">Active Only</option>
              <option value="false">Inactive Only</option>
            </select>

            <select
              aria-label="Filter plans by visibility"
              value={publicFilter}
              onChange={(e) => {
                setPublicFilter(e.target.value as BooleanFilterValue);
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
              <option value="">All Visibility</option>
              <option value="true">Public Only</option>
              <option value="false">Private Only</option>
            </select>

            {hasActiveFilters && (
              <Button size="sm" variant="ghost" type="button" onClick={handleResetFilters}>
                Reset
              </Button>
            )}
          </div>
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
                onClick={() => plansQuery.refetch()}
                disabled={plansQuery.isFetching}
              >
                <RefreshCw size={14} /> Retry
              </Button>
            </div>
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={plans}
              isLoading={plansQuery.isLoading}
              emptyMessage={
                hasActiveFilters
                  ? 'No subscription plans match the current search or filter criteria.'
                  : 'No subscription plans found.'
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
                  Page {meta.page} of {meta.totalPages} ({meta.total} total plan
                  {meta.total === 1 ? '' : 's'})
                  {plansQuery.isFetching && !plansQuery.isLoading ? ' • Updating...' : ''}
                </span>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    disabled={page <= 1 || plansQuery.isFetching}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    disabled={page >= meta.totalPages || plansQuery.isFetching}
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

      <PlanDetailModal
        isOpen={Boolean(detailPlanId)}
        planId={detailPlanId}
        onClose={() => setDetailPlanId(null)}
        onEdit={handleOpenEdit}
        onToggleStatus={handleOpenToggleStatus}
      />

      <PlanFormModal
        isOpen={formState.isOpen}
        mode={formState.mode}
        plan={formState.plan}
        onClose={() => setFormState((prev) => ({ ...prev, isOpen: false }))}
        onSuccess={(savedPlan, action) => {
          setFeedback({
            variant: 'success',
            message:
              action === 'create'
                ? `Subscription plan "${savedPlan.name}" (${savedPlan.code}) was created.`
                : `Subscription plan "${savedPlan.name}" (${savedPlan.code}) was updated.`,
          });
        }}
      />

      <ReasonConfirmModal
        isOpen={Boolean(pendingStatusAction)}
        onClose={handleCloseStatusModal}
        onConfirm={handleConfirmStatusAction}
        title={
          pendingStatusAction?.action === 'deactivate'
            ? `Deactivate Plan "${pendingStatusAction.plan.code}"`
            : `Activate Plan "${pendingStatusAction?.plan.code || ''}"`
        }
        description={
          pendingStatusAction
            ? pendingStatusAction.action === 'deactivate'
              ? `Deactivating "${pendingStatusAction.plan.name}" prevents new plan assignments or renewals using this plan. Existing active/trialing subscribers (${pendingStatusAction.plan.activeSubscriberCount}) and historical records (${pendingStatusAction.plan.totalSubscriberCount}) remain preserved.`
              : `Activating "${pendingStatusAction.plan.name}" allows administrators to assign and renew tenant subscriptions onto this plan.`
            : undefined
        }
        confirmLabel={pendingStatusAction?.action === 'deactivate' ? 'Deactivate Plan' : 'Activate Plan'}
        confirmVariant={pendingStatusAction?.action === 'deactivate' ? 'danger' : 'primary'}
        reasonLabel="Audit Reason"
        reasonPlaceholder="Explain why this plan status change is being made for the audit log..."
        isSubmitting={isStatusMutating}
        error={activeStatusMutationError}
      />
    </div>
  );
};
