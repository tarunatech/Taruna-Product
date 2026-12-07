import React from 'react';
import { RefreshCw } from 'lucide-react';
import { useMeEntitlements } from '@/features/platform/hooks/useTenantSubscription';
import { evaluateRequireModuleAccess } from '@/features/platform/utils/tenantSubscriptionHelpers';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { extractApiError } from '@/utils/apiError';
import { UnauthorizedPage } from './UnauthorizedPage';

export interface RequireModuleProps {
  productKey: 'ERP' | 'E-COMMERCE' | 'WEBSITE';
  moduleKey: string;
  children: React.ReactNode;
}

export const RequireModule: React.FC<RequireModuleProps> = ({
  productKey,
  moduleKey,
  children,
}) => {
  const { entitlements, viewState, error, refetch, isFetching } = useMeEntitlements();

  const decision = evaluateRequireModuleAccess({
    queryStatus: viewState,
    entitlements,
    productKey,
    moduleKey,
  });

  if (decision.status === 'loading') {
    return (
      <div
        style={{
          padding: '2.5rem',
          textAlign: 'center',
          color: 'var(--text-muted)',
          fontSize: '0.88rem',
        }}
      >
        Checking enabled workspace modules...
      </div>
    );
  }

  if (decision.status === 'error') {
    const parsed = extractApiError(error, 'Failed to verify module access for this workspace.');
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '45vh',
          padding: '1.5rem',
        }}
      >
        <Card style={{ maxWidth: '480px', width: '100%', padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <FeedbackAlert
            variant="error"
            title="Unable to verify module access"
            message={parsed.message}
            details={parsed.details}
          />
          <div>
            <Button
              type="button"
              variant="secondary"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              <RefreshCw size={14} /> {isFetching ? 'Retrying...' : 'Retry'}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (decision.status === 'blocked') {
    if (decision.reason === 'subscription_blocked') {
      return (
        <UnauthorizedPage
          title="Workspace Subscription Required"
          message={`Access to the ${moduleKey.toUpperCase()} module is currently blocked by your organization's subscription status.`}
        />
      );
    }

    return (
      <UnauthorizedPage
        title="Module Not Enabled"
        message={`The ${moduleKey.toUpperCase()} module is not enabled for this workspace.`}
      />
    );
  }

  return <>{children}</>;
};
