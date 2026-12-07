import React, { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { extractApiError } from '@/utils/apiError';
import { MAX_REASON_LENGTH, validateReasonInput } from '@/utils/reasonValidation';
import { useAssignOrganizationPlan, usePlatformPlans } from '../../hooks/usePlatformAdmin';
import { AdminSubscriptionMutationResultDto } from '../../types/platformAdmin.types';
import {
  formatPriceFromCents,
  getAssignPlanAllowedCycles,
  isPlanAssignable,
} from '../../utils/subscriptionLifecycleHelpers';

interface AssignPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  organizationId: string;
  organizationName: string;
  hasSubscriptionHistory: boolean;
  onSuccess: (result: AdminSubscriptionMutationResultDto) => void;
}

export const AssignPlanModal: React.FC<AssignPlanModalProps> = ({
  isOpen,
  onClose,
  organizationId,
  organizationName,
  hasSubscriptionHistory,
  onSuccess,
}) => {
  const plansQuery = usePlatformPlans({ page: 1, limit: 100, isActive: true }, { enabled: isOpen });
  const assignMutation = useAssignOrganizationPlan();

  const assignablePlans = (plansQuery.data?.items || []).filter((p) =>
    isPlanAssignable(p, hasSubscriptionHistory)
  );

  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY' | 'TRIAL'>('MONTHLY');
  const [startAt, setStartAt] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<unknown>(null);

  const selectedPlan = assignablePlans.find((p) => p.id === selectedPlanId);
  const allowedCycles = getAssignPlanAllowedCycles(selectedPlan, hasSubscriptionHistory);

  useEffect(() => {
    if (isOpen) {
      setSelectedPlanId('');
      setBillingCycle('MONTHLY');
      setStartAt('');
      setPeriodEnd('');
      setReason('');
      setLocalError(null);
      setSubmitError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && !selectedPlanId && assignablePlans.length > 0) {
      const firstPlan = assignablePlans[0];
      setSelectedPlanId(firstPlan.id);
      const nextCycles = getAssignPlanAllowedCycles(firstPlan, hasSubscriptionHistory);
      if (nextCycles.length > 0) {
        setBillingCycle(nextCycles[0]);
      }
    }
  }, [isOpen, selectedPlanId, assignablePlans, hasSubscriptionHistory]);

  const handlePlanChange = (nextPlanId: string) => {
    setSelectedPlanId(nextPlanId);
    const plan = assignablePlans.find((p) => p.id === nextPlanId);
    const nextCycles = getAssignPlanAllowedCycles(plan, hasSubscriptionHistory);
    if (nextCycles.length > 0 && !nextCycles.includes(billingCycle)) {
      setBillingCycle(nextCycles[0]);
      if (nextCycles[0] === 'TRIAL') {
        setPeriodEnd('');
      }
    }
  };

  const handleClose = () => {
    if (assignMutation.isPending) return;
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (assignMutation.isPending) return;

    if (!selectedPlanId) {
      setLocalError('Please select an active plan to assign.');
      return;
    }

    const reasonCheck = validateReasonInput(reason, MAX_REASON_LENGTH);
    if (!reasonCheck.valid) {
      setLocalError(reasonCheck.error || 'Reason is required.');
      return;
    }

    if (billingCycle !== 'TRIAL' && startAt && periodEnd && new Date(periodEnd) <= new Date(startAt)) {
      setLocalError('Period end must be strictly later than start date.');
      return;
    }

    setLocalError(null);
    setSubmitError(null);

    try {
      const result = await assignMutation.mutateAsync({
        organizationId,
        planId: selectedPlanId,
        billingCycle,
        startAt: startAt || undefined,
        periodEnd: billingCycle === 'TRIAL' ? undefined : periodEnd || undefined,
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
      title={`Assign Subscription Plan — ${organizationName}`}
      maxWidth="560px"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          Creates a new current subscription record and syncs base plan entitlements while preserving manual overrides and addons.
          {hasSubscriptionHistory
            ? ' Because this organization has prior subscription history, TRIAL assignment is not available.'
            : ' TRIAL assignment is permitted only with the FREE_TRIAL plan using backend-configured duration.'}
        </p>

        {plansQuery.isError && (
          <FeedbackAlert
            variant="error"
            message={extractApiError(plansQuery.error, 'Failed to load active plans.').message}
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
            htmlFor="assign-plan-select"
            style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}
          >
            Subscription Plan <span style={{ color: 'var(--danger)' }}>*</span>
          </label>
          <select
            id="assign-plan-select"
            value={selectedPlanId}
            disabled={assignMutation.isPending || plansQuery.isLoading}
            onChange={(e) => handlePlanChange(e.target.value)}
            style={{
              padding: '0.6rem 0.8rem',
              backgroundColor: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.9rem',
            }}
          >
            {assignablePlans.length === 0 ? (
              <option value="">
                {plansQuery.isLoading ? 'Loading plans...' : 'No eligible active plans available'}
              </option>
            ) : (
              assignablePlans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name} ({plan.code}) —{' '}
                  {plan.code === 'FREE_TRIAL'
                    ? `${plan.trialDays}-day Trial (${plan.currency})`
                    : `${formatPriceFromCents(plan.priceMonthlyCents, plan.currency)}/mo • ${formatPriceFromCents(
                        plan.priceYearlyCents,
                        plan.currency
                      )}/yr`}
                </option>
              ))
            )}
          </select>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <label
            htmlFor="assign-billing-cycle"
            style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}
          >
            Billing Cycle <span style={{ color: 'var(--danger)' }}>*</span>
          </label>
          <select
            id="assign-billing-cycle"
            value={billingCycle}
            disabled={assignMutation.isPending || allowedCycles.length === 0}
            onChange={(e) => {
              const next = e.target.value as 'MONTHLY' | 'YEARLY' | 'TRIAL';
              setBillingCycle(next);
              if (next === 'TRIAL') {
                setPeriodEnd('');
              }
            }}
            style={{
              padding: '0.6rem 0.8rem',
              backgroundColor: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.9rem',
            }}
          >
            {allowedCycles.map((cycle) => (
              <option key={cycle} value={cycle}>
                {cycle}
              </option>
            ))}
          </select>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: billingCycle === 'TRIAL' ? '1fr' : '1fr 1fr',
            gap: '0.75rem',
          }}
        >
          <Input
            label="Start Timestamp (Optional)"
            type="datetime-local"
            value={startAt}
            disabled={assignMutation.isPending}
            onChange={(e) => setStartAt(e.target.value)}
            helperText="Leave blank to start immediately."
          />

          {billingCycle !== 'TRIAL' && (
            <Input
              label="Period End (Optional)"
              type="datetime-local"
              value={periodEnd}
              disabled={assignMutation.isPending}
              onChange={(e) => setPeriodEnd(e.target.value)}
              helperText="Leave blank for standard billing cycle length."
            />
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label
              htmlFor="assign-plan-reason"
              style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}
            >
              Audit Reason <span style={{ color: 'var(--danger)' }}>*</span>
            </label>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {reason.length} / {MAX_REASON_LENGTH}
            </span>
          </div>
          <textarea
            id="assign-plan-reason"
            rows={3}
            maxLength={MAX_REASON_LENGTH}
            disabled={assignMutation.isPending}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (localError) setLocalError(null);
            }}
            placeholder="e.g., Enterprise plan onboarding per signed agreement..."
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
          <Button type="button" variant="secondary" onClick={handleClose} disabled={assignMutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={assignMutation.isPending}
            disabled={assignMutation.isPending || assignablePlans.length === 0}
          >
            Assign Plan
          </Button>
        </div>
      </form>
    </Modal>
  );
};
