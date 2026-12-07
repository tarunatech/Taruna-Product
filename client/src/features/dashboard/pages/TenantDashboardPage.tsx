import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, CreditCard, Shield } from 'lucide-react';
import { getAccessToken, useOrganizationId } from '@/app/api/apiClient';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { useCrmDashboard } from '@/features/crm/hooks/useCrm';
import { useActivities } from '@/features/platform/hooks/useActivities';
import { useNotifications } from '@/features/platform/hooks/useNotifications';
import { useOrganizations } from '@/features/platform/hooks/useOrganizations';
import { useMeEntitlements } from '@/features/platform/hooks/useTenantSubscription';
import { extractApiError } from '@/utils/apiError';
import { useTenantDashboardSummary } from '../hooks/useTenantDashboardSummary';
import {
  resolveDashboardDataGates,
  resolveDashboardModuleCards,
  resolveWorkspaceRestrictionNotice,
} from '../utils/tenantDashboardHelpers';
import { DashboardModulesGrid } from '../components/DashboardModulesGrid';
import { WorkspaceSummaryCards } from '../components/WorkspaceSummaryCards';
import { WorkspaceActivityNotifications } from '../components/WorkspaceActivityNotifications';

function getSubscriptionBadgeVariant(
  status?: string
): 'success' | 'primary' | 'warning' | 'danger' | 'neutral' {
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

export const TenantDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const token = getAccessToken();
  const orgId = useOrganizationId();
  const { isPlatformOwner, user } = useAuth();
  const {
    roles,
    isOwner,
    isLoading: isPermissionsLoading,
    hasPermission,
  } = usePermissions();
  const { currentOrg, isLoadingCurrent } = useOrganizations();

  const entitlementsQuery = useMeEntitlements({ enabled: !isPlatformOwner });
  const { entitlements, viewState, isInitialLoading, isError, error, refetch, isFetching } =
    entitlementsQuery;

  const gates = resolveDashboardDataGates({
    token,
    organizationId: orgId,
    isPlatformOwner,
    entitlements,
    isEntitlementsError: isError,
    isPermissionsLoading,
    isOwner,
    hasPermission,
  });

  const summaryQuery = useTenantDashboardSummary({ enabled: gates.canFetchSummary });
  const crmQuery = useCrmDashboard({ enabled: gates.canFetchCrmDashboard });
  const activitiesQuery = useActivities(
    { page: 1, limit: 6 },
    { enabled: gates.canFetchActivities }
  );
  const notificationsQuery = useNotifications(
    { page: 1, limit: 5 },
    { enabled: gates.canFetchNotifications }
  );

  const resolvedCards = resolveDashboardModuleCards({
    entitlements,
    isPermissionsLoading,
    isOwner,
    hasPermission,
  });

  const cardPathByKey = new Map(resolvedCards.map((c) => [c.moduleKey, c.targetPath]));

  const effectiveWorkspaceAccessible =
    summaryQuery.data?.workspaceAccessible ?? entitlements?.workspaceAccessible ?? true;
  const effectiveStatus =
    summaryQuery.data?.effectiveStatus ?? entitlements?.effectiveStatus;
  const enforcementEnabled =
    summaryQuery.data?.enforcementEnabled ?? entitlements?.enforcementEnabled ?? false;

  const restrictionNotice =
    !isInitialLoading && !isError && entitlements
      ? resolveWorkspaceRestrictionNotice({
          workspaceAccessible: effectiveWorkspaceAccessible,
          effectiveStatus: effectiveStatus || 'MISSING',
          isOwner,
        })
      : null;

  const roleLabel = roles.length > 0 ? roles.join(', ') : isOwner ? 'Owner' : 'Member';

  if (viewState === 'missing_context') {
    return (
      <Card style={{ padding: '2rem', textAlign: 'center' }}>
        <h2 style={{ fontSize: '1.15rem', fontWeight: 600, marginBottom: '0.45rem' }}>
          No Organization Context Selected
        </h2>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
          Select an active workspace organization to load your dashboard metrics and modules.
        </p>
        <Button onClick={() => navigate(ROUTES.PLATFORM_ORGANIZATIONS)}>
          Choose Workspace
        </Button>
      </Card>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      {/* Workspace Header */}
      <Card
        style={{
          padding: '1.35rem 1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <Building2 size={20} color="#0F766E" />
            <h1
              style={{
                fontSize: '1.45rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                overflowWrap: 'anywhere',
              }}
            >
              {isLoadingCurrent ? 'Loading workspace...' : currentOrg?.name || 'Workspace Overview'}
            </h1>
            {currentOrg?.status && (
              <Badge variant={currentOrg.status === 'ACTIVE' ? 'success' : 'danger'}>
                {currentOrg.status}
              </Badge>
            )}
            {effectiveStatus && (
              <Badge variant={getSubscriptionBadgeVariant(effectiveStatus)}>
                Plan: {effectiveStatus}
              </Badge>
            )}
            {!isInitialLoading && entitlements && !enforcementEnabled && (
              <Badge variant="neutral">Enforcement Off</Badge>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              flexWrap: 'wrap',
              fontSize: '0.84rem',
              color: 'var(--text-secondary)',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Shield size={14} color="#0F766E" />
              Role: <strong style={{ color: 'var(--text-primary)' }}>{roleLabel}</strong>
            </span>
            {currentOrg && (
              <span>
                • {currentOrg.currency} • {currentOrg.timezone}
              </span>
            )}
            {user?.firstName && <span>• Signed in as {user.firstName}</span>}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => navigate(ROUTES.PLATFORM_ORGANIZATIONS)}
          >
            Workspaces
          </Button>
          {isOwner && (
            <Button
              size="sm"
              style={{ backgroundColor: '#0F766E', color: '#FFFFFF' }}
              onClick={() => navigate(ROUTES.PLATFORM_SUBSCRIPTION)}
            >
              <CreditCard size={14} /> Subscription & Billing
            </Button>
          )}
        </div>
      </Card>

      {/* Entitlement Load Error State */}
      {isError && (
        <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <FeedbackAlert
            variant="error"
            title="Unable to verify workspace entitlements"
            message={extractApiError(error, 'Failed to fetch workspace entitlements.').message}
          />
          <div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={isFetching}
              onClick={() => {
                void refetch();
                void summaryQuery.refetch();
              }}
            >
              {isFetching ? 'Retrying...' : 'Retry'}
            </Button>
          </div>
        </Card>
      )}

      {/* Workspace Subscription Restriction Notice */}
      {restrictionNotice && (
        <Card
          style={{
            padding: '1.25rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem',
            border: '1px solid rgba(194, 65, 12, 0.35)',
          }}
        >
          <FeedbackAlert
            variant={restrictionNotice.variant}
            title={restrictionNotice.title}
            message={restrictionNotice.message}
          />
          {restrictionNotice.recoveryPath && restrictionNotice.recoveryLabel && (
            <div>
              <Button
                size="sm"
                style={{ backgroundColor: '#C2410C', color: '#FFFFFF' }}
                onClick={() => navigate(restrictionNotice.recoveryPath!)}
              >
                {restrictionNotice.recoveryLabel}
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* Role- & Entitlement-Gated Operational KPIs */}
      {!isError && (
        <WorkspaceSummaryCards
          summary={summaryQuery.data}
          isSummaryLoading={summaryQuery.isLoading || isInitialLoading}
          isSummaryError={summaryQuery.isError}
          summaryError={summaryQuery.error}
          onRetrySummary={() => void summaryQuery.refetch()}
          showCrmCard={gates.canFetchCrmDashboard}
          crmData={crmQuery.data}
          isCrmLoading={crmQuery.isLoading}
          isCrmError={crmQuery.isError}
          crmError={crmQuery.error}
          onRetryCrm={() => void crmQuery.refetch()}
          crmTargetPath={cardPathByKey.get('crm') ?? null}
          salesTargetPath={cardPathByKey.get('sales') ?? null}
          purchaseTargetPath={cardPathByKey.get('purchase') ?? null}
          hrTargetPath={cardPathByKey.get('hr') ?? null}
        />
      )}

      {/* Actionable Module Launcher Grid */}
      {!isError && (
        <DashboardModulesGrid
          cards={resolvedCards}
          isLoading={isInitialLoading || isPermissionsLoading}
        />
      )}

      {/* Permission-Gated Workspace Activity & Notifications */}
      {!isError && (
        <WorkspaceActivityNotifications
          canViewActivities={gates.canFetchActivities}
          activities={activitiesQuery.data?.items || []}
          isActivitiesLoading={activitiesQuery.isLoading}
          isActivitiesError={activitiesQuery.isError}
          activitiesError={activitiesQuery.error}
          onRetryActivities={() => void activitiesQuery.refetch()}
          canViewNotifications={gates.canFetchNotifications}
          notifications={notificationsQuery.notifications}
          unreadCount={notificationsQuery.unreadCount}
          isNotificationsLoading={notificationsQuery.isLoading}
          isNotificationsError={notificationsQuery.isError}
          notificationsError={notificationsQuery.error}
          onRetryNotifications={() => void notificationsQuery.refetch()}
          onMarkAsRead={notificationsQuery.markAsRead}
          canUpdateNotifications={isOwner || hasPermission('platform.notification.update')}
        />
      )}
    </div>
  );
};
