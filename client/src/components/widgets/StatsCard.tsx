import React from 'react';
import { Card } from '../ui/Card';

export interface StatsCardProps {
  title: string;
  value?: string | number | null;
  subtitle?: string;
  change?: string;
  changeSuffix?: string;
  isPositive?: boolean;
  isLoading?: boolean;
  isError?: boolean;
  errorText?: string;
  icon?: React.ReactNode;
}

export const StatsCard: React.FC<StatsCardProps> = ({
  title,
  value,
  subtitle,
  change,
  changeSuffix,
  isPositive,
  isLoading = false,
  isError = false,
  errorText = 'Unavailable',
  icon,
}) => {
  const displayValue = value === undefined || value === null ? '—' : value;

  return (
    <Card style={{ position: 'relative', overflow: 'hidden', minWidth: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
            {title}
          </p>

          {isLoading ? (
            <div
              aria-busy="true"
              aria-label={`Loading ${title}`}
              style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', margin: '0.65rem 0 0.25rem 0' }}
            >
              <div
                style={{
                  height: '1.65rem',
                  width: '48%',
                  borderRadius: '6px',
                  backgroundColor: 'var(--bg-card)',
                }}
              />
              {subtitle !== undefined && (
                <div
                  style={{
                    height: '0.75rem',
                    width: '72%',
                    borderRadius: '4px',
                    backgroundColor: 'var(--bg-card)',
                  }}
                />
              )}
            </div>
          ) : isError ? (
            <h2
              style={{
                fontSize: '1.25rem',
                fontWeight: 600,
                margin: '0.5rem 0',
                color: 'var(--danger)',
              }}
            >
              {errorText}
            </h2>
          ) : (
            <>
              <h2
                style={{
                  fontSize: '1.75rem',
                  fontWeight: 700,
                  margin: '0.5rem 0',
                  overflowWrap: 'anywhere',
                }}
              >
                {displayValue}
              </h2>
              {subtitle && (
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                  {subtitle}
                </p>
              )}
              {change && (
                <p
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    marginTop: '0.2rem',
                    color:
                      isPositive === undefined
                        ? 'var(--text-secondary)'
                        : isPositive
                          ? 'var(--success)'
                          : 'var(--danger)',
                  }}
                >
                  {isPositive === undefined ? '' : isPositive ? '↑ ' : '↓ '}
                  {change}
                  {changeSuffix ? ` ${changeSuffix}` : ''}
                </p>
              )}
            </>
          )}
        </div>
        {icon && (
          <div
            style={{
              padding: '0.75rem',
              backgroundColor: 'var(--primary-light)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--primary)',
              flexShrink: 0,
            }}
          >
            {icon}
          </div>
        )}
      </div>
    </Card>
  );
};
