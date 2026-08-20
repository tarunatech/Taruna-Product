import React, { HTMLAttributes } from 'react';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'primary' | 'success' | 'warning' | 'danger' | 'neutral';
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  style,
  ...props
}) => {
  const variantStyles: Record<string, React.CSSProperties> = {
    primary: {
      backgroundColor: 'var(--primary-light)',
      color: 'var(--primary)',
      border: '1px solid rgba(59, 130, 246, 0.3)',
    },
    success: {
      backgroundColor: 'var(--success-light)',
      color: 'var(--success)',
      border: '1px solid rgba(16, 185, 129, 0.3)',
    },
    warning: {
      backgroundColor: 'var(--warning-light)',
      color: 'var(--warning)',
      border: '1px solid rgba(245, 158, 11, 0.3)',
    },
    danger: {
      backgroundColor: 'var(--danger-light)',
      color: 'var(--danger)',
      border: '1px solid rgba(239, 68, 68, 0.3)',
    },
    neutral: {
      backgroundColor: 'var(--bg-hover)',
      color: 'var(--text-secondary)',
      border: '1px solid var(--border-color)',
    },
  };

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '0.25rem 0.6rem',
        borderRadius: '9999px',
        fontSize: '0.75rem',
        fontWeight: 600,
        textTransform: 'uppercase',
        letterSpacing: '0.025em',
        ...variantStyles[variant],
        ...style,
      }}
      {...props}
    >
      {children}
    </span>
  );
};
