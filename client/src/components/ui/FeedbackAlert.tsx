import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X, type LucideIcon } from 'lucide-react';
import type { ApiFieldError } from '@/types/common';

export type FeedbackVariant = 'success' | 'error' | 'warning' | 'info';

interface FeedbackAlertProps {
  variant: FeedbackVariant;
  message: string;
  title?: string;
  details?: ApiFieldError[];
  onDismiss?: () => void;
  style?: React.CSSProperties;
}

export const FeedbackAlert: React.FC<FeedbackAlertProps> = ({
  variant,
  message,
  title,
  details,
  onDismiss,
  style,
}) => {
  const stylesByVariant: Record<
    FeedbackVariant,
    { bg: string; color: string; border: string; Icon: LucideIcon }
  > = {
    success: {
      bg: 'var(--success-light)',
      color: 'var(--success)',
      border: 'rgba(22, 163, 74, 0.35)',
      Icon: CheckCircle2,
    },
    error: {
      bg: 'var(--danger-light)',
      color: 'var(--danger)',
      border: 'rgba(220, 38, 38, 0.35)',
      Icon: AlertCircle,
    },
    warning: {
      bg: 'var(--warning-light)',
      color: 'var(--warning)',
      border: 'rgba(217, 119, 6, 0.35)',
      Icon: AlertTriangle,
    },
    info: {
      bg: 'var(--primary-light)',
      color: 'var(--primary)',
      border: 'rgba(116, 81, 166, 0.3)',
      Icon: Info,
    },
  };

  const theme = stylesByVariant[variant];
  const Icon = theme.Icon;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: '0.75rem',
        padding: '0.75rem 0.95rem',
        backgroundColor: theme.bg,
        color: theme.color,
        border: `1px solid ${theme.border}`,
        borderRadius: 'var(--radius-md)',
        fontSize: '0.85rem',
        lineHeight: 1.45,
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', flex: 1 }}>
        <span style={{ marginTop: '2px', flexShrink: 0 }}>
          <Icon size={16} />
        </span>
        <div style={{ flex: 1 }}>
          {title && <div style={{ fontWeight: 600, marginBottom: '0.15rem' }}>{title}</div>}
          <div>{message}</div>
          {details && details.length > 0 && (
            <ul style={{ margin: '0.4rem 0 0 1rem', padding: 0, fontSize: '0.8rem' }}>
              {details.map((d, idx) => (
                <li key={`${d.field || 'detail'}-${idx}`}>
                  {d.field ? <strong>{d.field}: </strong> : null}
                  {d.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          style={{
            background: 'none',
            border: 'none',
            color: theme.color,
            cursor: 'pointer',
            padding: '0.1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
};
