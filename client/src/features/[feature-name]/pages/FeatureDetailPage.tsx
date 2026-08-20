import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDate } from '@/utils/formatters';
import { useFeatureDetail } from '../hooks/useFeature';
import { ROUTES } from '@/constants/routes';

export const FeatureDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { data: item, isLoading } = useFeatureDetail(id || '');

  if (isLoading) {
    return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading details...</div>;
  }

  if (!item) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <h2>Item not found</h2>
        <Link to={ROUTES.FEATURES}>
          <Button style={{ marginTop: '1rem' }}>Back to List</Button>
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link to={ROUTES.FEATURES} style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          ← Back to Feature List
        </Link>
      </div>

      <Card
        title={item.title}
        action={<Badge variant="primary">{item.status}</Badge>}
      >
        <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', margin: '1rem 0' }}>
          {item.description}
        </p>

        <div style={{ marginTop: '2rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem', display: 'flex', gap: '2rem' }}>
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>ID:</span>
            <p style={{ fontSize: '0.9rem', fontWeight: 500 }}>{item.id}</p>
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Created At:</span>
            <p style={{ fontSize: '0.9rem', fontWeight: 500 }}>{formatDate(item.createdAt)}</p>
          </div>
        </div>
      </Card>
    </div>
  );
};
