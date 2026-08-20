import React from 'react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDate } from '@/utils/formatters';
import { FeatureItem } from '../types/featureTypes';

interface FeatureCardProps {
  item: FeatureItem;
  onEdit?: (item: FeatureItem) => void;
  onDelete?: (id: string) => void;
}

export const FeatureCard: React.FC<FeatureCardProps> = ({ item, onEdit, onDelete }) => {
  const getBadgeVariant = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return 'success';
      case 'PENDING':
        return 'warning';
      case 'ARCHIVED':
        return 'danger';
      default:
        return 'neutral';
    }
  };

  return (
    <Card
      title={item.title}
      action={<Badge variant={getBadgeVariant(item.status)}>{item.status}</Badge>}
    >
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1rem' }}>
        {item.description}
      </p>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderTop: '1px solid var(--border-color)',
          paddingTop: '0.75rem',
          marginTop: '0.75rem',
        }}
      >
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          Created: {formatDate(item.createdAt)}
        </span>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {onEdit && (
            <Button variant="secondary" size="sm" onClick={() => onEdit(item)}>
              Edit
            </Button>
          )}
          {onDelete && (
            <Button variant="danger" size="sm" onClick={() => onDelete(item.id)}>
              Delete
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
};
