import React from 'react';
import { Lock, RefreshCw } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { extractApiError } from '@/utils/apiError';
import { usePlatformPlanDetail } from '../../hooks/usePlatformAdmin';
import { AdminPlanDto } from '../../types/platformAdmin.types';
import { formatPlanLimitsJson, getPlanEditability } from '../../utils/planAdminHelpers';
import { formatPriceFromCents } from '../../utils/subscriptionLifecycleHelpers';

interface PlanDetailModalProps {
  isOpen: boolean;
  planId: string | null;
  onClose: () => void;
  onEdit?: (plan: AdminPlanDto) => void;
  onToggleStatus?: (plan: AdminPlanDto) => void;
}

export const PlanDetailModal: React.FC<PlanDetailModalProps> = ({
  isOpen,
  planId,
  onClose,
  onEdit,
  onToggleStatus,
}) => {
  const detailQuery = usePlatformPlanDetail(planId, { enabled: isOpen && Boolean(planId) });
  const plan = detailQuery.data;
  const errorInfo = detailQuery.isError
    ? extractApiError(detailQuery.error, 'Failed to load subscription plan details.')
    : null;
  const editability = plan ? getPlanEditability(plan) : null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Subscription Plan Details" maxWidth="680px">
      {detailQuery.isLoading ? (
        <div
          style={{
            padding: '2rem 1rem',
            textAlign: 'center',
            color: 'var(--text-secondary)',
            fontSize: '0.9rem',
          }}
        >
          Loading plan details...
        </div>
      ) : errorInfo ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <FeedbackAlert
            variant="error"
            message={errorInfo.message}
            details={errorInfo.details}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => detailQuery.refetch()}
              disabled={detailQuery.isFetching}
            >
              <RefreshCw size={14} /> Retry
            </Button>
            <Button type="button" variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : plan && editability ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '0.75rem',
              flexWrap: 'wrap',
              paddingBottom: '0.75rem',
              borderBottom: '1px solid var(--border-color)',
            }}
          >
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                {plan.name}
              </h3>
              <div
                style={{
                  fontFamily: 'monospace',
                  fontSize: '0.84rem',
                  color: 'var(--text-secondary)',
                  marginTop: '0.2rem',
                }}
              >
                {plan.code}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <Badge variant={plan.isActive ? 'success' : 'danger'}>
                {plan.isActive ? 'ACTIVE' : 'INACTIVE'}
              </Badge>
              <Badge variant={editability.isSystemPlan ? 'warning' : 'neutral'}>
                {editability.isSystemPlan ? 'SYSTEM PLAN' : 'COMMERCIAL'}
              </Badge>
              {plan.isDefaultTrial && <Badge variant="primary">DEFAULT TRIAL</Badge>}
              <Badge variant={plan.isPublic ? 'primary' : 'neutral'}>
                {plan.isPublic ? 'PUBLIC' : 'PRIVATE'}
              </Badge>
            </div>
          </div>

          {editability.isSystemPlan && (
            <FeedbackAlert
              variant="warning"
              message={`System plan (${plan.code}) protection active`}
              details={[
                {
                  message:
                    'Code, currency, monthly/yearly pricing, trial days, and default entitlements are immutable.',
                },
                {
                  message:
                    plan.code === 'LEGACY_ACTIVE'
                      ? 'LEGACY_ACTIVE visibility must remain private and cannot be deactivated.'
                      : 'System plan cannot be deactivated.',
                },
              ]}
            />
          )}

          <div>
            <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Description
            </div>
            <p
              style={{
                marginTop: '0.25rem',
                fontSize: '0.88rem',
                color: plan.description ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
            >
              {plan.description || 'No description provided.'}
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
              gap: '0.75rem',
              padding: '0.85rem',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Currency</div>
              <div style={{ fontWeight: 600, marginTop: '0.15rem' }}>{plan.currency}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Monthly Price</div>
              <div style={{ fontWeight: 600, marginTop: '0.15rem' }}>
                {formatPriceFromCents(plan.priceMonthlyCents, plan.currency)}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                {plan.priceMonthlyCents} cents
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Yearly Price</div>
              <div style={{ fontWeight: 600, marginTop: '0.15rem' }}>
                {formatPriceFromCents(plan.priceYearlyCents, plan.currency)}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                {plan.priceYearlyCents} cents
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Trial Days</div>
              <div style={{ fontWeight: 600, marginTop: '0.15rem' }}>
                {plan.trialDays} day{plan.trialDays === 1 ? '' : 's'}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Current Subscribers
              </div>
              <div style={{ fontWeight: 600, marginTop: '0.15rem' }}>
                {plan.activeSubscriberCount}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                Active / Trialing
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Historical Subscribers
              </div>
              <div style={{ fontWeight: 600, marginTop: '0.15rem' }}>
                {plan.totalSubscriberCount}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Total records</div>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Default Entitlements ({plan.defaultEntitlements.length})
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.45rem' }}>
              {plan.defaultEntitlements.length > 0 ? (
                plan.defaultEntitlements.map((pair) => (
                  <Badge key={`${pair.productKey}:${pair.moduleKey}`} variant="primary">
                    {pair.productKey}:{pair.moduleKey}
                  </Badge>
                ))
              ) : (
                <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  None configured
                </span>
              )}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Plan Limits JSON
            </div>
            <pre
              style={{
                marginTop: '0.4rem',
                padding: '0.75rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                fontFamily: 'monospace',
                fontSize: '0.82rem',
                color: 'var(--text-primary)',
                overflowX: 'auto',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {formatPlanLimitsJson(plan.limits)}
            </pre>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '1rem',
              fontSize: '0.76rem',
              color: 'var(--text-muted)',
              paddingTop: '0.35rem',
              borderTop: '1px solid var(--border-color)',
            }}
          >
            <span>ID: {plan.id}</span>
            <span>Created: {new Date(plan.createdAt).toLocaleString()}</span>
            <span>Updated: {new Date(plan.updatedAt).toLocaleString()}</span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.5rem',
              flexWrap: 'wrap',
            }}
          >
            {onToggleStatus && (
              <Button
                type="button"
                variant={plan.isActive ? 'danger' : 'secondary'}
                disabled={plan.isActive ? !editability.canDeactivate : !editability.canActivate}
                title={
                  plan.isActive && !editability.canDeactivate
                    ? editability.deactivateDisabledReason || undefined
                    : undefined
                }
                onClick={() => onToggleStatus(plan)}
              >
                {plan.isActive && editability.isSystemPlan && <Lock size={13} />}
                {plan.isActive ? 'Deactivate Plan' : 'Activate Plan'}
              </Button>
            )}
            {onEdit && (
              <Button type="button" variant="secondary" onClick={() => onEdit(plan)}>
                Edit Plan
              </Button>
            )}
            <Button type="button" variant="primary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
};
