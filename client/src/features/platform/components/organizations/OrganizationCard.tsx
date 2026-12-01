import React from 'react';
import { Building2, Check, Globe, Coins } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { UserOrganization } from '../../types/platform.types';

interface OrganizationCardProps {
  organization: UserOrganization;
  isActive: boolean;
  onSelect: (orgId: string) => void;
}

export const OrganizationCard: React.FC<OrganizationCardProps> = ({
  organization,
  isActive,
  onSelect,
}) => {
  return (
    <Card
      style={{
        padding: '1.15rem 1.25rem',
        border: isActive ? '1.5px solid var(--primary)' : '1px solid var(--border-color)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '0.9rem',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              backgroundColor: isActive ? 'var(--primary-light)' : 'var(--bg-card)',
              color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Building2 size={18} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.98rem', color: 'var(--text-primary)' }}>
              {organization.name}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              /{organization.slug}
            </div>
          </div>
        </div>

        <Badge variant={organization.status === 'ACTIVE' ? 'success' : 'danger'}>
          {organization.status}
        </Badge>
      </div>

      <div style={{ display: 'flex', gap: '1.25rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <Coins size={13} color="var(--text-muted)" /> {organization.currency}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <Globe size={13} color="var(--text-muted)" /> {organization.timezone}
        </span>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem' }}>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          Membership: <strong>{organization.membershipStatus}</strong>
        </span>

        {isActive ? (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.8rem',
              fontWeight: 600,
              color: 'var(--primary)',
            }}
          >
            <Check size={14} /> Active Workspace
          </span>
        ) : (
          <Button size="sm" variant="outline" onClick={() => onSelect(organization.id)}>
            Switch Workspace
          </Button>
        )}
      </div>
    </Card>
  );
};
