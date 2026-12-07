import React, { useEffect, useId, useRef, useState } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { FeedbackAlert } from './FeedbackAlert';
import { extractApiError } from '@/utils/apiError';
import { MAX_REASON_LENGTH, validateReasonInput } from '@/utils/reasonValidation';

export interface ReasonConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<unknown> | unknown;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'danger' | 'secondary';
  reasonLabel?: string;
  reasonPlaceholder?: string;
  isSubmitting?: boolean;
  error?: unknown;
  maxLength?: number;
}

export const ReasonConfirmModal: React.FC<ReasonConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  reasonLabel = 'Audit Reason',
  reasonPlaceholder = 'Provide a clear operational or billing reason for the audit log...',
  isSubmitting = false,
  error,
  maxLength = MAX_REASON_LENGTH,
}) => {
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [localPending, setLocalPending] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const textareaId = useId();
  const errorId = useId();
  const helperId = useId();

  const busy = isSubmitting || localPending;

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setValidationError(null);
      setSubmitError(null);
      setLocalPending(false);
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 20);
    }
  }, [isOpen]);

  const handleClose = () => {
    if (busy) return;
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;

    const validation = validateReasonInput(reason, maxLength);
    if (!validation.valid) {
      setValidationError(validation.error || 'Reason is required.');
      return;
    }

    setValidationError(null);
    setSubmitError(null);
    setLocalPending(true);

    try {
      await onConfirm(validation.trimmed);
    } catch (err) {
      setSubmitError(err);
    } finally {
      setLocalPending(false);
    }
  };

  const activeError = submitError ?? error;
  const parsedBackendError = activeError ? extractApiError(activeError) : null;
  const trimmedCount = reason.trim().length;

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={title} maxWidth="520px">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {description && (
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {description}
          </p>
        )}

        {parsedBackendError && (
          <FeedbackAlert
            variant="error"
            message={parsedBackendError.message}
            details={parsedBackendError.details}
          />
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label
              htmlFor={textareaId}
              style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}
            >
              {reasonLabel} <span style={{ color: 'var(--danger)' }}>*</span>
            </label>
            <span
              id={helperId}
              style={{
                fontSize: '0.75rem',
                color: trimmedCount > maxLength ? 'var(--danger)' : 'var(--text-muted)',
              }}
            >
              {reason.length} / {maxLength}
            </span>
          </div>

          <textarea
            id={textareaId}
            ref={textareaRef}
            rows={4}
            maxLength={maxLength}
            disabled={busy}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (validationError) {
                const nextValidation = validateReasonInput(e.target.value, maxLength);
                if (nextValidation.valid) {
                  setValidationError(null);
                }
              }
            }}
            placeholder={reasonPlaceholder}
            aria-required="true"
            aria-invalid={Boolean(validationError)}
            aria-describedby={`${helperId}${validationError ? ` ${errorId}` : ''}`}
            style={{
              width: '100%',
              padding: '0.65rem 0.85rem',
              backgroundColor: 'var(--bg-primary)',
              color: 'var(--text-primary)',
              border: validationError ? '1px solid var(--danger)' : '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.9rem',
              fontFamily: 'inherit',
              resize: 'vertical',
              outline: 'none',
            }}
          />

          {validationError && (
            <span id={errorId} role="alert" style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>
              {validationError}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '0.25rem' }}>
          <Button type="button" variant="secondary" onClick={handleClose} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button
            type="submit"
            variant={confirmVariant}
            isLoading={busy}
            disabled={busy}
          >
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
