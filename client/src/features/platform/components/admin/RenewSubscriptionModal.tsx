import React, { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { extractApiError } from '@/utils/apiError';
import { MAX_REASON_LENGTH, validateReasonInput } from '@/utils/reasonValidation';
import { usePlatformPlans, useRenewOrganizationSubscription } from '../../hooks/usePlatformAdmin';
import {
  AdminSubscriptionDetailDto,
  AdminSubscriptionMutationResultDto,
} from '../../types/platformAdmin.types';
import { formatPriceFromCents, isPlanRenewable } from '../../utils/subscriptionLifecycleHelpers';

interface RenewSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  organizationId: string;
  organizationName: string;
  currentSubscription: AdminSubscriptionDetailDto | null;
  onSuccess: (result: AdminSubscriptionMutationResultDto) => void;
}

export const RenewSubscriptionModal: React.FC<RenewSubscriptionModalProps> = ({
  isOpen,
  onClose,
  organizationId,
  organizationName,
  currentSubscription,
  onSuccess,
}) => {
  const plansQuery = usePlatformPlans({ page: 1, limit: 100, isActive: true }, { enabled: isOpen });
  const renewMutation = useRenewOrganizationSubscription();

  const renewablePlans = (plansQuery.data?.items || []).filter((p) => isPlanRenewable(p));

  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [startAt, setStartAt] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<unknown>(null);

  useEffect(() => {
    if (isOpen) {
      const currentCycle = currentSubscription?.billingCycle === 'YEARLY' ? 'YEARLY' : 'MONTHLY';
      setBillingCycle(currentCycle);
      setStartAt('');
      setPeriodEnd('');
      setReason('');
      setLocalError(null);
      setSubmitError(null);

      if (
        currentSubscription &&
        currentSubscription.planCode !== 'FREE_TRIAL' &&
        currentSubscription.planCode !== 'LEGACY_ACTIVE'
      ) {
        setSelectedPlanId(currentSubscription.planId);
      } else {
        setSelectedPlanId('');
      }
    }
  }, [isOpen, currentSubscription]);

  useEffect(() => {
    if (isOpen && !selectedPlanId && renewablePlans.length > 0) {
      setSelectedPlanId(renewablePlans[0].id);
    }
  }, [isOpen, selectedPlanId, renewablePlans]);

  const handleClose = () => {
    if (renewMutation.isPending) return;
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (renewMutation.isPending) return;

    const reasonCheck = validateReasonInput(reason, MAX_REASON_LENGTH);
    if (!reasonCheck.valid) {
      setLocalError(reasonCheck.error || 'Reason is required.');
      return;
    }

    if (startAt && periodEnd && new Date(periodEnd) <= new Date(startAt)) {
      setLocalError('Period end must be strictly later than start date.');
      return;
    }

    setLocalError(null);
    setSubmitError(null);

    try {
      const result = await renewMutation.mutateAsync({
        organizationId,
        planId: selectedPlanId || undefined,
        billingCycle,
        startAt: startAt || undefined,
        periodEnd: periodEnd || undefined,
        reason: reasonCheck.trimmed,
      });
      onSuccess(result);
    } catch (err) {
      setSubmitError(err);
    }
  };

  const parsedError = submitError ? extractApiError(submitError) : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={`Renew Subscription — ${organizationName}`}
      maxWidth="560px"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          Renewal creates a new current paid subscription period and supersedes the existing record without altering historical snapshots.
        </p>

        {plansQuery.isError && (
          <FeedbackAlert
            variant="error"
            message={extractApiError(plansQuery.error, 'Failed to load commercial plans.').message}
          />
        )}

        {parsedError && (
          <FeedbackAlert
            variant="error"
            message={parsedError.message}
            details={parsedError.details}
          />
        )}

        {localError && <FeedbackAlert variant="error" message={localError} />}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <label
            htmlFor="renew-plan-select"
            style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}
          >
            Commercial Plan (Optional — defaults to current plan)
          </label>
          <select
            id="renew-plan-select"
            value={selectedPlanId}
            disabled={renewMutation.isPending || plansQuery.isLoading}
            onChange={(e) => setSelectedPlanId(e.target.value)}
            style={{
              padding: '0.6rem 0.8rem',
              backgroundColor: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.9rem',
            }}
          >
            <option value="">Use existing plan (if active commercial)</option>
            {renewablePlans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name} ({plan.code}) —{' '}
                {formatPriceFromCents(plan.priceMonthlyCents, plan.currency)}/mo •{' '}
                {formatPriceFromCents(plan.priceYearlyCents, plan.currency)}/yr
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <label
            htmlFor="renew-billing-cycle"
            style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}
          >
            Renewal Billing Cycle <span style={{ color: 'var(--danger)' }}>*</span>
          </label>
          <select
            id="renew-billing-cycle"
            value={billingCycle}
            disabled={renewMutation.isPending}
            onChange={(e) => setBillingCycle(e.target.value as 'MONTHLY' | 'YEARLY')}
            style={{
              padding: '0.6rem 0.8rem',
              backgroundColor: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.9rem',
            }}
          >
            <option value="MONTHLY">MONTHLY</option>
            <option value="YEARLY">YEARLY</option>
          </select>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <Input
            label="Start Timestamp (Optional)"
            type="datetime-local"
            value={startAt}
            disabled={renewMutation.isPending}
            onChange={(e) => setStartAt(e.target.value)}
            helperText="Defaults seamlessly to current period end or now."
          />

          <Input
            label="Period End (Optional)"
            type="datetime-local"
            value={periodEnd}
            disabled={renewMutation.isPending}
            onChange={(e) => setPeriodEnd(e.target.value)}
            helperText="Defaults to +1 month / +12 months from start."
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label
              htmlFor="renew-sub-reason"
              style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}
            >
              Audit Reason <span style={{ color: 'var(--danger)' }}>*</span>
            </label>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {reason.length} / {MAX_REASON_LENGTH}
            </span>
          </div>
          <textarea
            id="renew-sub-reason"
            rows={3}
            maxLength={MAX_REASON_LENGTH}
            disabled={renewMutation.isPending}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (localError) setLocalError(null);
            }}
            placeholder="e.g., Manual invoice payment confirmed for next billing term..."
            style={{
              width: '100%',
              padding: '0.6rem 0.8rem',
              backgroundColor: 'var(--bg-primary)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.88rem',
              fontFamily: 'inherit',
            }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
          <Button type="button" variant="secondary" onClick={handleClose} disabled={renewMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={renewMutation.isPending} disabled={renewMutation.isPending}>
            Renew Subscription
          </Button>
        </div>
      </form>
    </Modal>
  );
};
