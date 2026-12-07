import React from 'react';
import { KeyRound } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import type { TenantEntitlementSummaryDto } from '../../types/platform.types';
import { getTenantEntitlementDisplay } from '../../utils/tenantSubscriptionHelpers';

interface TenantEntitlementsCardProps {
  entitlements: TenantEntitlementSummaryDto[];
}

function getSourceVariant(
  source: TenantEntitlementSummaryDto['source']
): 'primary' | 'success' | 'warning' | 'neutral' {
  switch (source) {
    case 'PLAN':
      return 'success';
    case 'TRIAL':
      return 'primary';
    case 'ADDON':
      return 'primary';
    case 'MANUAL_OVERRIDE':
      return 'warning';
    default:
      return 'neutral';
  }
}

export const TenantEntitlementsCard: React.FC<TenantEntitlementsCardProps> = ({
  entitlements,
}) => {
  const decorated = entitlements.map((item) => ({
    raw: item,
    display: getTenantEntitlementDisplay(item),
  }));

  const erpItems = decorated.filter((entry) => entry.display.groupLabel === 'ERP');
  const standaloneItems = decorated.filter(
    (entry) => entry.display.groupLabel === 'Standalone Products'
  );

  const renderGroup = (
    title: string,
    items: typeof decorated
  ) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <div
        style={{
          fontSize: '0.76rem',
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          color: 'var(--text-muted)',
        }}
      >
        {title}
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '0.75rem',
        }}
      >
        {items.map(({ raw, display }) => (
          <div
            key={`${raw.productKey}:${raw.moduleKey}`}
            style={{
              padding: '0.8rem 0.9rem',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.6rem',
            }}
          >
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                {display.moduleLabel}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                {display.productLabel} • Source:{' '}
                <Badge variant={getSourceVariant(raw.source)} style={{ marginLeft: '0.2rem' }}>
                  {raw.source ?? 'None'}
                </Badge>
              </div>
            </div>

            <Badge variant={raw.isEnabled ? 'success' : 'neutral'}>
              {raw.isEnabled ? 'Enabled' : 'Disabled'}
            </Badge>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <KeyRound size={17} color="var(--primary)" />
          <h2 style={{ fontSize: '1.05rem', fontWeight: 600 }}>
            Products & Module Access ({entitlements.length})
          </h2>
        </div>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Read-only summary of current entitlements
        </span>
      </div>

      {entitlements.length === 0 ? (
        <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
          No entitlement records were returned for this organization.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {erpItems.length > 0 && renderGroup('ERP Modules', erpItems)}
          {standaloneItems.length > 0 && renderGroup('Standalone Products', standaloneItems)}
        </div>
      )}
    </Card>
  );
};
