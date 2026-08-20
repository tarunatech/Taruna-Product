import React from 'react';
import { Card } from '../ui/Card';

interface StatsCardProps {
  title: string;
  value: string | number;
  change?: string;
  isPositive?: boolean;
  icon?: React.ReactNode;
}

export const StatsCard: React.FC<StatsCardProps> = ({
  title,
  value,
  change,
  isPositive,
  icon,
}) => {
  return (
    <Card style={{ position: 'relative', overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
            {title}
          </p>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 700, margin: '0.5rem 0' }}>
            {value}
          </h2>
          {change && (
            <p
              style={{
                fontSize: '0.8rem',
                fontWeight: 600,
                color: isPositive ? 'var(--success)' : 'var(--danger)',
              }}
            >
              {isPositive ? '↑' : '↓'} {change} vs last month
            </p>
          )}
        </div>
        {icon && (
          <div
            style={{
              padding: '0.75rem',
              backgroundColor: 'var(--primary-light)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--primary)',
            }}
          >
            {icon}
          </div>
        )}
      </div>
    </Card>
  );
};
