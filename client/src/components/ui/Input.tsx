import { InputHTMLAttributes, forwardRef } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, style, ...props }, ref) => {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', width: '100%' }}>
        {label && (
          <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
            {label}
          </label>
        )}
        <input
          ref={ref}
          style={{
            padding: '0.65rem 0.9rem',
            backgroundColor: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            border: error ? '1px solid var(--danger)' : '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.95rem',
            outline: 'none',
            transition: 'border-color 0.2s',
            ...style,
          }}
          {...props}
        />
        {error && (
          <span style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>
            {error}
          </span>
        )}
        {!error && helperText && (
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {helperText}
          </span>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
