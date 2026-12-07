import React, { useEffect, useId, useState } from 'react';
import { Lock } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { extractApiError } from '@/utils/apiError';
import { MAX_REASON_LENGTH } from '@/utils/reasonValidation';
import { useCreatePlatformPlan, useUpdatePlatformPlan } from '../../hooks/usePlatformAdmin';
import { AdminPlanDto, PlanEntitlementPair } from '../../types/platformAdmin.types';
import {
  buildCreatePlanPayload,
  buildUpdatePlanPayload,
  CANONICAL_ENTITLEMENT_CATALOG,
  formatPlanLimitsJson,
  getEntitlementKey,
  getPlanEditability,
  MAX_PLAN_DESCRIPTION_LENGTH,
  PlanFormDraftInput,
  SUPPORTED_DB_CURRENCIES,
} from '../../utils/planAdminHelpers';
import { formatPriceFromCents } from '../../utils/subscriptionLifecycleHelpers';

interface PlanFormModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  plan?: AdminPlanDto | null;
  onClose: () => void;
  onSuccess: (plan: AdminPlanDto, action: 'create' | 'edit') => void;
}

function createInitialDraft(mode: 'create' | 'edit', plan?: AdminPlanDto | null): PlanFormDraftInput {
  if (mode === 'edit' && plan) {
    return {
      code: plan.code,
      name: plan.name,
      description: plan.description ?? '',
      currency: plan.currency,
      priceMonthlyCents: String(plan.priceMonthlyCents),
      priceYearlyCents: String(plan.priceYearlyCents),
      trialDays: String(plan.trialDays),
      defaultEntitlements: (plan.defaultEntitlements || []).map((item) => ({ ...item })),
      limitsJson: formatPlanLimitsJson(plan.limits),
      isPublic: Boolean(plan.isPublic),
      reason: '',
    };
  }

  return {
    code: '',
    name: '',
    description: '',
    currency: 'USD',
    priceMonthlyCents: '0',
    priceYearlyCents: '0',
    trialDays: '0',
    defaultEntitlements: [],
    limitsJson: '{}',
    isPublic: true,
    reason: '',
  };
}

export const PlanFormModal: React.FC<PlanFormModalProps> = ({
  isOpen,
  mode,
  plan,
  onClose,
  onSuccess,
}) => {
  const createMutation = useCreatePlatformPlan();
  const updateMutation = useUpdatePlatformPlan();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const [draft, setDraft] = useState<PlanFormDraftInput>(() => createInitialDraft(mode, plan));
  const [clientError, setClientError] = useState<string | null>(null);
  const [clientFieldErrors, setClientFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<unknown>(null);

  const currencySelectId = useId();
  const descriptionId = useId();
  const limitsId = useId();
  const reasonId = useId();

  useEffect(() => {
    if (isOpen) {
      setDraft(createInitialDraft(mode, plan));
      setClientError(null);
      setClientFieldErrors({});
      setSubmitError(null);
    }
  }, [isOpen, mode, plan?.id]);

  const editability = mode === 'edit' && plan ? getPlanEditability(plan) : null;
  const apiError = submitError
    ? extractApiError(
        submitError,
        mode === 'create'
          ? 'Failed to create subscription plan.'
          : 'Failed to update subscription plan.'
      )
    : null;

  const mergedFieldErrors: Record<string, string> = {
    ...(apiError?.fieldErrors || {}),
    ...clientFieldErrors,
  };

  const handleClose = () => {
    if (isSubmitting) return;
    onClose();
  };

  const toggleEntitlement = (pair: PlanEntitlementPair) => {
    if (editability?.isEntitlementsLocked || isSubmitting) return;
    const key = getEntitlementKey(pair);
    const exists = draft.defaultEntitlements.some((item) => getEntitlementKey(item) === key);
    const nextEntitlements = exists
      ? draft.defaultEntitlements.filter((item) => getEntitlementKey(item) !== key)
      : [...draft.defaultEntitlements, { productKey: pair.productKey, moduleKey: pair.moduleKey }];

    setDraft((prev) => ({ ...prev, defaultEntitlements: nextEntitlements }));
    setClientFieldErrors((prev) => {
      if (!prev.defaultEntitlements) return prev;
      const copy = { ...prev };
      delete copy.defaultEntitlements;
      return copy;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setClientError(null);
    setClientFieldErrors({});
    setSubmitError(null);

    if (mode === 'create') {
      const built = buildCreatePlanPayload(draft);
      if (!built.ok) {
        setClientError(built.message);
        setClientFieldErrors(built.fieldErrors);
        return;
      }

      try {
        const created = await createMutation.mutateAsync(built.data);
        onSuccess(created, 'create');
        onClose();
      } catch (err) {
        setSubmitError(err);
      }
      return;
    }

    if (!plan) return;

    const built = buildUpdatePlanPayload(plan, draft);
    if (!built.ok) {
      setClientError(built.message);
      setClientFieldErrors(built.fieldErrors);
      return;
    }

    try {
      const updated = await updateMutation.mutateAsync({
        planId: plan.id,
        payload: built.data,
      });
      onSuccess(updated, 'edit');
      onClose();
    } catch (err) {
      setSubmitError(err);
    }
  };

  const monthlyNum = Number(draft.priceMonthlyCents);
  const yearlyNum = Number(draft.priceYearlyCents);
  const monthlyPreview =
    Number.isFinite(monthlyNum) && monthlyNum >= 0
      ? formatPriceFromCents(Math.trunc(monthlyNum), draft.currency || 'USD')
      : null;
  const yearlyPreview =
    Number.isFinite(yearlyNum) && yearlyNum >= 0
      ? formatPriceFromCents(Math.trunc(yearlyNum), draft.currency || 'USD')
      : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        mode === 'create'
          ? 'Create Subscription Plan'
          : `Edit Plan: ${plan?.name || plan?.code || ''}`
      }
      maxWidth="700px"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {editability?.isSystemPlan && (
          <FeedbackAlert
            variant="warning"
            message={`Editing protected system plan "${plan?.code}"`}
            details={[
              {
                message:
                  'System plans allow editing name, description, and limits JSON (plus FREE_TRIAL public visibility).',
              },
              {
                message:
                  'Code, currency, monthly/yearly price, trial days, and default entitlements remain locked.',
              },
            ]}
          />
        )}

        {clientError && <FeedbackAlert variant="error" message={clientError} />}
        {apiError && (
          <FeedbackAlert
            variant="error"
            message={apiError.message}
            details={apiError.details}
          />
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '0.85rem',
          }}
        >
          <Input
            label={mode === 'create' ? 'Plan Code *' : 'Plan Code (Immutable)'}
            value={draft.code || ''}
            onChange={(e) => {
              const nextVal = e.target.value.toUpperCase();
              setDraft((prev) => ({ ...prev, code: nextVal }));
            }}
            placeholder="e.g. PRO_GROWTH"
            disabled={mode === 'edit' || isSubmitting}
            error={mergedFieldErrors.code}
            helperText={
              mode === 'edit'
                ? 'Plan code cannot be changed after creation.'
                : '2–50 uppercase letters, digits, or underscores starting with a letter.'
            }
          />

          <Input
            label="Plan Name *"
            value={draft.name}
            onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="e.g. Growth"
            disabled={isSubmitting}
            error={mergedFieldErrors.name}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <label
            htmlFor={descriptionId}
            style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}
          >
            Description
          </label>
          <textarea
            id={descriptionId}
            value={draft.description}
            onChange={(e) => setDraft((prev) => ({ ...prev, description: e.target.value }))}
            rows={2}
            maxLength={MAX_PLAN_DESCRIPTION_LENGTH}
            disabled={isSubmitting}
            placeholder="Optional plan summary displayed in admin views..."
            style={{
              width: '100%',
              padding: '0.65rem 0.85rem',
              backgroundColor: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              border: mergedFieldErrors.description
                ? '1px solid var(--danger)'
                : '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.9rem',
              fontFamily: 'inherit',
              resize: 'vertical',
            }}
          />
          {mergedFieldErrors.description && (
            <span style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>
              {mergedFieldErrors.description}
            </span>
          )}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))',
            gap: '0.85rem',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label
              htmlFor={currencySelectId}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.875rem',
                fontWeight: 500,
                color: 'var(--text-secondary)',
              }}
            >
              <span>Currency *</span>
              {editability?.isCurrencyLocked && <Lock size={13} />}
            </label>
            <select
              id={currencySelectId}
              value={draft.currency}
              disabled={Boolean(editability?.isCurrencyLocked) || isSubmitting}
              onChange={(e) => setDraft((prev) => ({ ...prev, currency: e.target.value }))}
              style={{
                padding: '0.65rem 0.85rem',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                border: mergedFieldErrors.currency
                  ? '1px solid var(--danger)'
                  : '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.92rem',
              }}
            >
              {SUPPORTED_DB_CURRENCIES.map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>
            {mergedFieldErrors.currency ? (
              <span style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>
                {mergedFieldErrors.currency}
              </span>
            ) : editability?.currencyLockReason ? (
              <span style={{ fontSize: '0.78rem', color: 'var(--warning)' }}>
                {editability.currencyLockReason}
              </span>
            ) : (
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Must be enabled in runtime subscription config.
              </span>
            )}
          </div>

          <Input
            label="Monthly Price (cents) *"
            type="number"
            min={0}
            step={1}
            value={String(draft.priceMonthlyCents)}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, priceMonthlyCents: e.target.value }))
            }
            disabled={Boolean(editability?.isMonthlyPriceLocked) || isSubmitting}
            error={mergedFieldErrors.priceMonthlyCents}
            helperText={
              editability?.isMonthlyPriceLocked
                ? 'Locked on system plans.'
                : monthlyPreview
                  ? `Preview: ${monthlyPreview} / mo`
                  : undefined
            }
          />

          <Input
            label="Yearly Price (cents) *"
            type="number"
            min={0}
            step={1}
            value={String(draft.priceYearlyCents)}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, priceYearlyCents: e.target.value }))
            }
            disabled={Boolean(editability?.isYearlyPriceLocked) || isSubmitting}
            error={mergedFieldErrors.priceYearlyCents}
            helperText={
              editability?.isYearlyPriceLocked
                ? 'Locked on system plans.'
                : yearlyPreview
                  ? `Preview: ${yearlyPreview} / yr`
                  : undefined
            }
          />

          <Input
            label="Trial Days"
            type="number"
            min={0}
            max={365}
            step={1}
            value={String(draft.trialDays)}
            onChange={(e) => setDraft((prev) => ({ ...prev, trialDays: e.target.value }))}
            disabled={Boolean(editability?.isTrialDaysLocked) || isSubmitting}
            error={mergedFieldErrors.trialDays}
            helperText={editability?.isTrialDaysLocked ? 'Locked on system plans.' : '0 to 365 days'}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.875rem',
              fontWeight: 500,
              color: 'var(--text-secondary)',
            }}
          >
            <span>Default Entitlements *</span>
            {editability?.isEntitlementsLocked && <Lock size={13} />}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: '0.5rem',
              padding: '0.75rem',
              backgroundColor: 'var(--bg-card)',
              border: mergedFieldErrors.defaultEntitlements
                ? '1px solid var(--danger)'
                : '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            {CANONICAL_ENTITLEMENT_CATALOG.map((pair) => {
              const key = getEntitlementKey(pair);
              const checked = draft.defaultEntitlements.some(
                (item) => getEntitlementKey(item) === key
              );
              const disabled = Boolean(editability?.isEntitlementsLocked) || isSubmitting;

              return (
                <label
                  key={key}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    fontSize: '0.85rem',
                    color: disabled ? 'var(--text-muted)' : 'var(--text-primary)',
                    cursor: disabled ? 'not-allowed' : 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={disabled}
                    onChange={() => toggleEntitlement(pair)}
                  />
                  <span style={{ fontFamily: 'monospace' }}>{key}</span>
                </label>
              );
            })}
          </div>
          {mergedFieldErrors.defaultEntitlements && (
            <span style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>
              {mergedFieldErrors.defaultEntitlements}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <label
            htmlFor={limitsId}
            style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}
          >
            Plan Limits (JSON Object)
          </label>
          <textarea
            id={limitsId}
            value={draft.limitsJson}
            onChange={(e) => setDraft((prev) => ({ ...prev, limitsJson: e.target.value }))}
            rows={4}
            disabled={isSubmitting}
            placeholder='{"maxUsers": 25}'
            style={{
              width: '100%',
              padding: '0.65rem 0.85rem',
              backgroundColor: 'var(--bg-primary)',
              color: 'var(--text-primary)',
              border: mergedFieldErrors.limits
                ? '1px solid var(--danger)'
                : '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.84rem',
              fontFamily: 'monospace',
              resize: 'vertical',
            }}
          />
          {mergedFieldErrors.limits ? (
            <span style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>
              {mergedFieldErrors.limits}
            </span>
          ) : (
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              JSON object (max 50 keys; non-negative numbers, booleans, short strings, or null).
            </span>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.25rem',
            padding: '0.65rem 0.85rem',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.55rem',
              fontSize: '0.88rem',
              fontWeight: 500,
              color: editability?.isPublicLocked ? 'var(--text-muted)' : 'var(--text-primary)',
              cursor: editability?.isPublicLocked || isSubmitting ? 'not-allowed' : 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={draft.isPublic}
              disabled={Boolean(editability?.isPublicLocked) || isSubmitting}
              onChange={(e) => setDraft((prev) => ({ ...prev, isPublic: e.target.checked }))}
            />
            <span>Public Plan (visible in public plan catalog)</span>
          </label>
          {editability?.publicLockReason && (
            <span style={{ fontSize: '0.78rem', color: 'var(--warning)' }}>
              {editability.publicLockReason}
            </span>
          )}
          {mergedFieldErrors.isPublic && (
            <span style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>
              {mergedFieldErrors.isPublic}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <label
            htmlFor={reasonId}
            style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}
          >
            Audit Reason *
          </label>
          <textarea
            id={reasonId}
            value={draft.reason}
            onChange={(e) => setDraft((prev) => ({ ...prev, reason: e.target.value }))}
            rows={2}
            maxLength={MAX_REASON_LENGTH}
            disabled={isSubmitting}
            placeholder="Explain why this plan is being created or modified for the global audit log..."
            style={{
              width: '100%',
              padding: '0.65rem 0.85rem',
              backgroundColor: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              border: mergedFieldErrors.reason
                ? '1px solid var(--danger)'
                : '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.9rem',
              fontFamily: 'inherit',
              resize: 'vertical',
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem' }}>
            {mergedFieldErrors.reason ? (
              <span style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>
                {mergedFieldErrors.reason}
              </span>
            ) : (
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Required (1–{MAX_REASON_LENGTH} characters).
              </span>
            )}
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {draft.reason.trim().length}/{MAX_REASON_LENGTH}
            </span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.6rem',
            paddingTop: '0.35rem',
          }}
        >
          <Button type="button" variant="secondary" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting
              ? mode === 'create'
                ? 'Creating Plan...'
                : 'Saving Changes...'
              : mode === 'create'
                ? 'Create Plan'
                : 'Save Changes'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
