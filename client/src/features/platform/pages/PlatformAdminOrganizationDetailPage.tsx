import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, RefreshCw } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { ReasonConfirmModal } from '@/components/ui/ReasonConfirmModal';
import { extractApiError } from '@/utils/apiError';
import {
  useCancelOrganizationSubscription,
  useOverrideOrganizationEntitlement,
  usePlatformOrganizationDetail,
  usePlatformOrganizationSubscriptions,
  useResetOrganizationEntitlement,
  useRestoreOrganizationSubscription,
  useScheduleCancelOrganizationSubscription,
  useSuspendOrganizationSubscription,
  useUpdatePlatformOrganizationStatus,
} from '../hooks/usePlatformAdmin';
import {
  AdminOrgEntitlementDto,
  PlatformOrganizationStatus,
} from '../types/platformAdmin.types';
import {
  formatEntitlementBaselineLabel,
  formatEntitlementMutationOutcome,
  getEntitlementInactiveAccessWarning,
} from '../utils/entitlementAdminHelpers';
import {
  formatDateTimeOrDash,
  formatRestoreOutcomeMessage,
} from '../utils/subscriptionLifecycleHelpers';
import {
  OrganizationSubscriptionOverviewCard,
  SubscriptionModalAction,
} from '../components/admin/OrganizationSubscriptionOverviewCard';
import { OrganizationEntitlementsCard } from '../components/admin/OrganizationEntitlementsCard';
import { OrganizationSubscriptionHistoryCard } from '../components/admin/OrganizationSubscriptionHistoryCard';
import { OrganizationMembersSummaryCard } from '../components/admin/OrganizationMembersSummaryCard';
import { OrganizationRecentAuditCard } from '../components/admin/OrganizationRecentAuditCard';
import { AssignPlanModal } from '../components/admin/AssignPlanModal';
import { RenewSubscriptionModal } from '../components/admin/RenewSubscriptionModal';

type ReasonLifecycleAction = Exclude<SubscriptionModalAction, 'assign-plan' | 'renew'>;

type PendingEntitlementAction =
  | {
      mode: 'override';
      entitlement: AdminOrgEntitlementDto;
      targetEnabled: boolean;
    }
  | {
      mode: 'reset';
      entitlement: AdminOrgEntitlementDto;
    };

export const PlatformAdminOrganizationDetailPage: React.FC = () => {
  const { organizationId } = useParams<{ organizationId: string }>();

  const [historyPage, setHistoryPage] = useState(1);
  const [historyLimit] = useState(10);

  const [pendingOrgStatus, setPendingOrgStatus] = useState<PlatformOrganizationStatus | null>(null);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [isRenewOpen, setIsRenewOpen] = useState(false);
  const [pendingSubReasonAction, setPendingSubReasonAction] =
    useState<ReasonLifecycleAction | null>(null);
  const [pendingEntitlementAction, setPendingEntitlementAction] =
    useState<PendingEntitlementAction | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [entitlementAccessNotice, setEntitlementAccessNotice] = useState<string | null>(null);

  const detailQuery = usePlatformOrganizationDetail(organizationId);
  const subscriptionsQuery = usePlatformOrganizationSubscriptions(organizationId, {
    page: historyPage,
    limit: historyLimit,
  });

  const updateOrgStatusMutation = useUpdatePlatformOrganizationStatus();
  const cancelSubMutation = useCancelOrganizationSubscription();
  const scheduleCancelSubMutation = useScheduleCancelOrganizationSubscription();
  const suspendSubMutation = useSuspendOrganizationSubscription();
  const restoreSubMutation = useRestoreOrganizationSubscription();
  const overrideEntitlementMutation = useOverrideOrganizationEntitlement();
  const resetEntitlementMutation = useResetOrganizationEntitlement();

  const isAnyMutationPending =
    updateOrgStatusMutation.isPending ||
    cancelSubMutation.isPending ||
    scheduleCancelSubMutation.isPending ||
    suspendSubMutation.isPending ||
    restoreSubMutation.isPending ||
    overrideEntitlementMutation.isPending ||
    resetEntitlementMutation.isPending;

  const org = detailQuery.data?.organization;
  const memberships = detailQuery.data?.membershipSummary;
  const detailIntegrity = detailQuery.data?.subscriptionIntegrity;
  const subsData = subscriptionsQuery.data?.data;
  const subsMeta = subscriptionsQuery.data?.meta;
  const entitlementIntegrityStatus = detailIntegrity?.status || subsData?.integrity.status;
  const effectiveSubscriptionStatus =
    detailQuery.data?.currentSubscription?.effectiveStatus || subsData?.effectiveStatus;
  const entitlementInactiveAccessWarning = getEntitlementInactiveAccessWarning(
    org?.status,
    effectiveSubscriptionStatus
  );
  const activeEntitlementMutationError =
    pendingEntitlementAction?.mode === 'override'
      ? overrideEntitlementMutation.error
      : pendingEntitlementAction?.mode === 'reset'
      ? resetEntitlementMutation.error
      : undefined;

  const hasSubscriptionHistory =
    Math.max(
      subsMeta?.total ?? 0,
      detailQuery.data?.subscriptionHistory?.length ?? 0
    ) > 0;

  const handleConfirmOrgStatus = async (reason: string) => {
    if (!organizationId || !pendingOrgStatus) return;

    const updated = await updateOrgStatusMutation.mutateAsync({
      organizationId,
      status: pendingOrgStatus,
      reason,
    });

    setPendingOrgStatus(null);
    setSuccessMessage(
      `Organization "${updated.name}" operational status updated to ${updated.status}. Subscription status remains independent.`
    );
  };

  const handleTriggerSubscriptionAction = (action: SubscriptionModalAction) => {
    setSuccessMessage(null);
    setEntitlementAccessNotice(null);
    if (action === 'assign-plan') {
      setIsAssignOpen(true);
    } else if (action === 'renew') {
      setIsRenewOpen(true);
    } else {
      setPendingSubReasonAction(action);
    }
  };

  const handleOpenEntitlementOverride = (
    entitlement: AdminOrgEntitlementDto,
    targetEnabled: boolean
  ) => {
    if (isAnyMutationPending) return;
    overrideEntitlementMutation.reset();
    resetEntitlementMutation.reset();
    setSuccessMessage(null);
    setEntitlementAccessNotice(null);
    setPendingEntitlementAction({
      mode: 'override',
      entitlement,
      targetEnabled,
    });
  };

  const handleOpenEntitlementReset = (entitlement: AdminOrgEntitlementDto) => {
    if (isAnyMutationPending) return;
    overrideEntitlementMutation.reset();
    resetEntitlementMutation.reset();
    setSuccessMessage(null);
    setEntitlementAccessNotice(null);
    setPendingEntitlementAction({
      mode: 'reset',
      entitlement,
    });
  };

  const handleCloseEntitlementModal = () => {
    if (isAnyMutationPending) return;
    if (pendingEntitlementAction?.mode === 'override') {
      overrideEntitlementMutation.reset();
    } else if (pendingEntitlementAction?.mode === 'reset') {
      resetEntitlementMutation.reset();
    }
    setPendingEntitlementAction(null);
  };

  const handleConfirmEntitlementAction = async (reason: string) => {
    if (!organizationId || !pendingEntitlementAction) return;

    const { entitlement } = pendingEntitlementAction;

    if (pendingEntitlementAction.mode === 'override') {
      const res = await overrideEntitlementMutation.mutateAsync({
        organizationId,
        productKey: entitlement.productKey,
        moduleKey: entitlement.moduleKey,
        isEnabled: pendingEntitlementAction.targetEnabled,
        reason,
      });
      setPendingEntitlementAction(null);
      const outcome = formatEntitlementMutationOutcome('override', res);
      setSuccessMessage(outcome.successMessage);
      setEntitlementAccessNotice(outcome.accessWarning);
      return;
    }

    const res = await resetEntitlementMutation.mutateAsync({
      organizationId,
      productKey: entitlement.productKey,
      moduleKey: entitlement.moduleKey,
      reason,
    });
    setPendingEntitlementAction(null);
    const outcome = formatEntitlementMutationOutcome('reset', res);
    setSuccessMessage(outcome.successMessage);
    setEntitlementAccessNotice(outcome.accessWarning);
  };

  const handleConfirmSubscriptionReasonAction = async (reason: string) => {
    if (!organizationId || !pendingSubReasonAction) return;

    if (pendingSubReasonAction === 'schedule-cancel') {
      const res = await scheduleCancelSubMutation.mutateAsync({ organizationId, reason });
      setPendingSubReasonAction(null);
      setSuccessMessage(
        `End-of-period cancellation scheduled for ${formatDateTimeOrDash(
          res.subscription.cancellationEffectiveAt
        )}. Subscription remains ${res.subscription.effectiveStatus} until that boundary.`
      );
      return;
    }

    if (pendingSubReasonAction === 'cancel') {
      const res = await cancelSubMutation.mutateAsync({ organizationId, reason });
      setPendingSubReasonAction(null);
      setSuccessMessage(
        `Subscription cancelled immediately. Persisted status: ${res.subscription.status} (effective status: ${res.subscription.effectiveStatus}).`
      );
      return;
    }

    if (pendingSubReasonAction === 'suspend') {
      const res = await suspendSubMutation.mutateAsync({ organizationId, reason });
      setPendingSubReasonAction(null);
      setSuccessMessage(
        `Subscription suspended cleanly (pre-suspension status: ${
          res.subscription.preSuspensionStatus || 'UNKNOWN'
        }). Organization operational status (${res.organization.status}) was not changed.`
      );
      return;
    }

    if (pendingSubReasonAction === 'restore') {
      const res = await restoreSubMutation.mutateAsync({ organizationId, reason });
      setPendingSubReasonAction(null);
      setSuccessMessage(formatRestoreOutcomeMessage(res));
    }
  };

  const reasonModalConfig: Record<
    ReasonLifecycleAction,
    {
      title: string;
      description: string;
      confirmLabel: string;
      confirmVariant: 'primary' | 'danger' | 'secondary';
      placeholder: string;
    }
  > = {
    'schedule-cancel': {
      title: 'Schedule End-of-Period Cancellation',
      description:
        'Schedules cancellation at the end of the current trial or billing period. Workspace access continues until the scheduled effective date.',
      confirmLabel: 'Schedule Cancellation',
      confirmVariant: 'secondary',
      placeholder: 'e.g., Customer requested non-renewal at end of current period...',
    },
    cancel: {
      title: 'Cancel Subscription Immediately',
      description:
        'Immediately terminates the current subscription with status CANCELLED (this is immediate, not scheduled cancellation).',
      confirmLabel: 'Cancel Subscription Immediately',
      confirmVariant: 'danger',
      placeholder: 'e.g., Immediate contract termination per billing escalation...',
    },
    suspend: {
      title: 'Suspend Subscription',
      description:
        'Suspends the organization subscription while preserving pre-suspension status and period bounds. Does not modify organization operational status.',
      confirmLabel: 'Suspend Subscription',
      confirmVariant: 'danger',
      placeholder: 'e.g., Overdue invoice hold or subscription compliance review...',
    },
    restore: {
      title: 'Restore Subscription',
      description:
        'Restores a SUSPENDED subscription according to backend lifecycle boundaries. Depending on expiration or scheduled cancellation timestamps, restoration may resolve to ACTIVE, TRIALING, EXPIRED, or CANCELLED.',
      confirmLabel: 'Restore Subscription',
      confirmVariant: 'primary',
      placeholder: 'e.g., Payment hold cleared or review completed...',
    },
  };

  if (!organizationId) {
    return (
      <Card style={{ padding: '2rem' }}>
        <FeedbackAlert variant="error" message="Organization ID parameter is missing." />
      </Card>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      {/* Top Navigation & Identity */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <Link to={ROUTES.PLATFORM_ADMIN}>
          <Button size="sm" variant="secondary" type="button">
            <ArrowLeft size={14} /> Back to Organizations Directory
          </Button>
        </Link>
      </div>

      {detailQuery.isLoading ? (
        <Card style={{ padding: '1.5rem', color: 'var(--text-muted)' }}>
          Loading organization details...
        </Card>
      ) : detailQuery.isError ? (
        <Card style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <FeedbackAlert
            variant="error"
            message={
              extractApiError(detailQuery.error, 'Failed to load organization details.').message
            }
          />
          <div>
            <Button
              size="sm"
              variant="secondary"
              type="button"
              onClick={() => detailQuery.refetch()}
            >
              <RefreshCw size={14} /> Retry
            </Button>
          </div>
        </Card>
      ) : org ? (
        <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--primary-light)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Building2 size={20} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <h1 style={{ fontSize: '1.45rem', fontWeight: 700 }}>{org.name}</h1>
                  <Badge variant={org.status === 'ACTIVE' ? 'success' : 'danger'}>
                    Org Status: {org.status}
                  </Badge>
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                  Slug: <span style={{ fontFamily: 'monospace' }}>{org.slug}</span> • ID:{' '}
                  <span style={{ fontFamily: 'monospace' }}>{org.id}</span>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                  Currency: <strong>{org.currency}</strong> • Timezone:{' '}
                  <strong>{org.timezone}</strong> • Created: {formatDateTimeOrDash(org.createdAt)}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <Button
                size="sm"
                type="button"
                variant={org.status === 'ACTIVE' ? 'danger' : 'primary'}
                disabled={isAnyMutationPending}
                onClick={() => {
                  setSuccessMessage(null);
                  setEntitlementAccessNotice(null);
                  setPendingOrgStatus(org.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE');
                }}
              >
                {org.status === 'ACTIVE' ? 'Suspend Organization' : 'Activate Organization'}
              </Button>
            </div>
          </div>
        </Card>
      ) : null}

      {successMessage && (
        <FeedbackAlert
          variant="success"
          message={successMessage}
          onDismiss={() => setSuccessMessage(null)}
        />
      )}

      {entitlementAccessNotice && (
        <FeedbackAlert
          variant="warning"
          title="Workspace Access Remains Blocked"
          message={entitlementAccessNotice}
          onDismiss={() => setEntitlementAccessNotice(null)}
        />
      )}

      {/* Subscription Overview & Lifecycle Actions */}
      <OrganizationSubscriptionOverviewCard
        subscriptionsData={subsData}
        integrity={detailIntegrity}
        isLoading={subscriptionsQuery.isLoading}
        isError={subscriptionsQuery.isError}
        errorMessage={
          subscriptionsQuery.isError
            ? extractApiError(
                subscriptionsQuery.error,
                'Failed to load organization subscription summary.'
              ).message
            : undefined
        }
        onRetry={() => subscriptionsQuery.refetch()}
        onTriggerAction={handleTriggerSubscriptionAction}
        isAnyMutationPending={isAnyMutationPending}
      />

      {/* Seven Entitlements */}
      <OrganizationEntitlementsCard
        entitlements={detailQuery.data?.entitlements || []}
        integrityStatus={entitlementIntegrityStatus}
        organizationStatus={org?.status}
        effectiveSubscriptionStatus={effectiveSubscriptionStatus}
        isLoading={detailQuery.isLoading}
        isMutating={isAnyMutationPending}
        onRequestOverride={handleOpenEntitlementOverride}
        onRequestReset={handleOpenEntitlementReset}
      />

      {/* Paginated Subscription History */}
      <OrganizationSubscriptionHistoryCard
        history={subsData?.history || []}
        meta={subsMeta}
        page={historyPage}
        onPageChange={setHistoryPage}
        isLoading={subscriptionsQuery.isLoading}
        isFetching={subscriptionsQuery.isFetching}
        isError={subscriptionsQuery.isError}
        errorMessage={
          subscriptionsQuery.isError
            ? extractApiError(
                subscriptionsQuery.error,
                'Failed to load organization subscription history.'
              ).message
            : undefined
        }
        onRetry={() => subscriptionsQuery.refetch()}
      />

      {/* Membership Summary */}
      <OrganizationMembersSummaryCard
        totalMembers={memberships?.totalMembers ?? 0}
        activeMembers={memberships?.activeMembers ?? 0}
        owners={memberships?.owners || []}
        members={memberships?.members || []}
        isLoading={detailQuery.isLoading}
      />

      {/* Recent Global Audit Activity */}
      <OrganizationRecentAuditCard
        logs={detailQuery.data?.recentAuditLogs || []}
        isLoading={detailQuery.isLoading}
      />

      {/* Organization Operational Status Reason Modal */}
      <ReasonConfirmModal
        isOpen={Boolean(pendingOrgStatus)}
        onClose={() => {
          if (!updateOrgStatusMutation.isPending) {
            setPendingOrgStatus(null);
          }
        }}
        onConfirm={handleConfirmOrgStatus}
        title={
          pendingOrgStatus === 'SUSPENDED'
            ? `Suspend Organization "${org?.name || ''}"`
            : `Activate Organization "${org?.name || ''}"`
        }
        description={
          pendingOrgStatus === 'SUSPENDED'
            ? 'Operational organization suspension blocks tenant workspace access globally without altering subscription records.'
            : 'Operational organization activation restores organization operational access without altering subscription records.'
        }
        confirmLabel={
          pendingOrgStatus === 'SUSPENDED' ? 'Suspend Organization' : 'Activate Organization'
        }
        confirmVariant={pendingOrgStatus === 'SUSPENDED' ? 'danger' : 'primary'}
        isSubmitting={updateOrgStatusMutation.isPending}
      />

      {/* Assign Plan Modal */}
      {org && (
        <AssignPlanModal
          isOpen={isAssignOpen}
          onClose={() => setIsAssignOpen(false)}
          organizationId={org.id}
          organizationName={org.name}
          hasSubscriptionHistory={hasSubscriptionHistory}
          onSuccess={(res) => {
            setIsAssignOpen(false);
            setHistoryPage(1);
            setSuccessMessage(
              `Assigned ${res.subscription.planName} (${res.subscription.billingCycle}) cleanly. Status: ${res.subscription.status} (effective: ${res.subscription.effectiveStatus}).`
            );
          }}
        />
      )}

      {/* Renew Subscription Modal */}
      {org && (
        <RenewSubscriptionModal
          isOpen={isRenewOpen}
          onClose={() => setIsRenewOpen(false)}
          organizationId={org.id}
          organizationName={org.name}
          currentSubscription={subsData?.currentSubscription || null}
          onSuccess={(res) => {
            setIsRenewOpen(false);
            setHistoryPage(1);
            setSuccessMessage(
              `Renewed subscription onto ${res.subscription.planName} (${res.subscription.billingCycle}). Status: ${res.subscription.status}.`
            );
          }}
        />
      )}

      {/* Reason-Only Subscription Lifecycle Modals */}
      {pendingSubReasonAction && (
        <ReasonConfirmModal
          isOpen={Boolean(pendingSubReasonAction)}
          onClose={() => {
            if (!isAnyMutationPending) {
              setPendingSubReasonAction(null);
            }
          }}
          onConfirm={handleConfirmSubscriptionReasonAction}
          title={reasonModalConfig[pendingSubReasonAction].title}
          description={reasonModalConfig[pendingSubReasonAction].description}
          confirmLabel={reasonModalConfig[pendingSubReasonAction].confirmLabel}
          confirmVariant={reasonModalConfig[pendingSubReasonAction].confirmVariant}
          reasonPlaceholder={reasonModalConfig[pendingSubReasonAction].placeholder}
          isSubmitting={isAnyMutationPending}
        />
      )}

      {/* Entitlement Override / Reset Confirmation Modal */}
      <ReasonConfirmModal
        isOpen={Boolean(pendingEntitlementAction)}
        onClose={handleCloseEntitlementModal}
        onConfirm={handleConfirmEntitlementAction}
        title={
          pendingEntitlementAction?.mode === 'override'
            ? `${pendingEntitlementAction.targetEnabled ? 'Set Enabled' : 'Set Disabled'} Override: ${pendingEntitlementAction.entitlement.productKey}:${pendingEntitlementAction.entitlement.moduleKey}`
            : pendingEntitlementAction?.mode === 'reset'
            ? `Reset to Plan Baseline: ${pendingEntitlementAction.entitlement.productKey}:${pendingEntitlementAction.entitlement.moduleKey}`
            : 'Confirm Entitlement Change'
        }
        description={
          pendingEntitlementAction
            ? pendingEntitlementAction.mode === 'override'
              ? `Organization: ${org?.name || organizationId} (${org?.slug || organizationId}). Pair: ${pendingEntitlementAction.entitlement.productKey}:${pendingEntitlementAction.entitlement.moduleKey}. Current state: ${pendingEntitlementAction.entitlement.isEnabled ? 'Enabled' : 'Disabled'} (source: ${pendingEntitlementAction.entitlement.source}). Target state: ${pendingEntitlementAction.targetEnabled ? 'Enabled' : 'Disabled'} (source: MANUAL_OVERRIDE). ${formatEntitlementBaselineLabel(pendingEntitlementAction.entitlement.planDefaultEnabled)}.${
                  entitlementInactiveAccessWarning ? ` Warning: ${entitlementInactiveAccessWarning}` : ''
                }`
              : `Organization: ${org?.name || organizationId} (${org?.slug || organizationId}). Pair: ${pendingEntitlementAction.entitlement.productKey}:${pendingEntitlementAction.entitlement.moduleKey}. Current state: ${pendingEntitlementAction.entitlement.isEnabled ? 'Enabled' : 'Disabled'} (source: ${pendingEntitlementAction.entitlement.source}). Target: Restores the persisted subscription snapshot baseline (${formatEntitlementBaselineLabel(pendingEntitlementAction.entitlement.planDefaultEnabled)}) and clears the override reason.${
                  entitlementInactiveAccessWarning ? ` Warning: ${entitlementInactiveAccessWarning}` : ''
                }`
            : undefined
        }
        confirmLabel={
          pendingEntitlementAction?.mode === 'override'
            ? pendingEntitlementAction.targetEnabled
              ? 'Save Enabled Override'
              : 'Save Disabled Override'
            : 'Reset to Plan Baseline'
        }
        confirmVariant={
          pendingEntitlementAction?.mode === 'override' && !pendingEntitlementAction.targetEnabled
            ? 'danger'
            : 'primary'
        }
        reasonPlaceholder={
          pendingEntitlementAction?.mode === 'reset'
            ? 'e.g., Reverting temporary manual override back to plan baseline...'
            : 'e.g., Enabling module temporarily per approved enterprise support request...'
        }
        isSubmitting={isAnyMutationPending}
        error={activeEntitlementMutationError}
      />
    </div>
  );
};
