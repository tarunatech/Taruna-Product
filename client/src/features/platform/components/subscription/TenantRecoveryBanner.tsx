import React from 'react';
import { LifeBuoy } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import type { TenantSubscriptionRecoveryDto } from '../../types/platform.types';
import { getTenantRecoveryPresentation } from '../../utils/tenantSubscriptionHelpers';

interface TenantRecoveryBannerProps {
  recovery: TenantSubscriptionRecoveryDto;
  enforcementEnabled: boolean;
}

export const TenantRecoveryBanner: React.FC<TenantRecoveryBannerProps> = ({
  recovery,
  enforcementEnabled,
}) => {
  const presentation = getTenantRecoveryPresentation(recovery, enforcementEnabled);

  const statusBadgeVariant =
    presentation.variant === 'success'
      ? 'success'
      : presentation.variant === 'warning'
        ? 'warning'
        : presentation.variant === 'error'
          ? 'danger'
          : 'primary';

  return (
    <Card style={{ padding: '1.2rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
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
          <LifeBuoy size={17} color="var(--primary)" />
          <h2 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Subscription & Access Status</h2>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <Badge variant={statusBadgeVariant}>{presentation.stateLabel}</Badge>
          {recovery.blockCode && <Badge variant="neutral">{recovery.blockCode}</Badge>}
        </div>
      </div>

      <FeedbackAlert
        variant={presentation.variant}
        title={presentation.workspaceAccessLabel}
        message={recovery.summaryMessage}
      />

      {recovery.reason && (
        <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
          <strong style={{ color: 'var(--text-primary)' }}>Status Details:</strong> {recovery.reason}
        </div>
      )}

      {recovery.nextSteps.length > 0 && (
        <div
          style={{
            padding: '0.8rem 0.95rem',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.84rem',
          }}
        >
          <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
            Recommended Next Steps
          </div>
          <ul style={{ margin: '0 0 0 1.15rem', padding: 0, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            {recovery.nextSteps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ul>
        </div>
      )}

      {presentation.supportInstruction && (
        <FeedbackAlert
          variant={recovery.requiresPlatformAdminSupport ? 'warning' : 'info'}
          title={
            recovery.requiresPlatformAdminSupport
              ? 'Platform Owner Support Required'
              : 'Billing Support Guidance'
          }
          message={presentation.supportInstruction}
        />
      )}

      {presentation.enforcementNote && (
        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
          {presentation.enforcementNote}
        </div>
      )}
    </Card>
  );
};
