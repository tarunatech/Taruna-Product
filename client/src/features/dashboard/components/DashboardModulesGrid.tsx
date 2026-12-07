import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  TrendingUp,
  ShoppingBag,
  UserCheck,
  Package,
  ShoppingCart,
  Globe,
  ArrowRight,
  Lock,
  type LucideIcon,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import type { ResolvedModuleCard } from '../utils/tenantDashboardHelpers';

interface DashboardModulesGridProps {
  cards: ResolvedModuleCard[];
  isLoading: boolean;
}

const MODULE_ICONS: Record<string, LucideIcon> = {
  crm: Briefcase,
  sales: TrendingUp,
  purchase: ShoppingBag,
  hr: UserCheck,
  inventory: Package,
  ecommerce: ShoppingCart,
  website: Globe,
};

function getBadgeVariant(
  status: ResolvedModuleCard['status']
): 'success' | 'warning' | 'danger' | 'neutral' | 'primary' {
  switch (status) {
    case 'operational':
      return 'success';
    case 'workspace_restricted':
      return 'danger';
    case 'preview':
      return 'warning';
    case 'module_disabled':
    case 'permission_denied':
    default:
      return 'neutral';
  }
}

export const DashboardModulesGrid: React.FC<DashboardModulesGridProps> = ({
  cards,
  isLoading,
}) => {
  const navigate = useNavigate();

  const liveCards = cards.filter((c) => !['inventory', 'ecommerce', 'website'].includes(c.id));
  const previewCards = cards.filter((c) => ['inventory', 'ecommerce', 'website'].includes(c.id));

  return (
    <Card style={{ padding: '1.35rem' }}>
      <div style={{ marginBottom: '1rem' }}>
        <h2 style={{ fontSize: '1.08rem', fontWeight: 600 }}>Workspace Applications</h2>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
          Modules filtered by active subscription entitlements and your assigned organization permissions.
        </p>
      </div>

      {isLoading ? (
        <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          Loading application access...
        </div>
      ) : cards.length === 0 ? (
        <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          No modules available for the current organization context.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 245px), 1fr))',
              gap: '0.9rem',
            }}
          >
            {liveCards.map((card) => {
              const Icon = MODULE_ICONS[card.id] || Package;
              const clickable = card.navigable && Boolean(card.targetPath);

              const content = (
                <>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                      <Icon size={18} color={clickable ? '#0F766E' : 'var(--text-muted)'} />
                      <span style={{ fontWeight: 600, fontSize: '0.94rem', color: 'var(--text-primary)' }}>
                        {card.name}
                      </span>
                    </div>
                    <Badge variant={getBadgeVariant(card.status)}>{card.statusLabel}</Badge>
                  </div>

                  <p
                    style={{
                      fontSize: '0.78rem',
                      color: 'var(--text-secondary)',
                      lineHeight: 1.45,
                      margin: 0,
                      textAlign: 'left',
                    }}
                  >
                    {card.description}
                  </p>

                  <div
                    style={{
                      marginTop: 'auto',
                      paddingTop: '0.35rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      color: clickable ? '#0F766E' : 'var(--text-muted)',
                    }}
                  >
                    {clickable ? (
                      <>
                        <span>Open workspace</span>
                        <ArrowRight size={14} />
                      </>
                    ) : (
                      <>
                        <span>
                          {card.status === 'permission_denied'
                            ? 'View permission required'
                            : card.status === 'workspace_restricted'
                              ? 'Locked by subscription'
                              : 'Not enabled in plan'}
                        </span>
                        <Lock size={13} />
                      </>
                    )}
                  </div>
                </>
              );

              if (clickable && card.targetPath) {
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => navigate(card.targetPath!)}
                    style={{
                      padding: '1rem',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid rgba(15, 118, 110, 0.28)',
                      backgroundColor: 'var(--bg-card)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.55rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    {content}
                  </button>
                );
              }

              return (
                <div
                  key={card.id}
                  aria-disabled="true"
                  style={{
                    padding: '1rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-primary)',
                    opacity: 0.78,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.55rem',
                  }}
                >
                  {content}
                </div>
              );
            })}
          </div>

          {previewCards.length > 0 && (
            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
              <div
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  marginBottom: '0.65rem',
                }}
              >
                Preview & Storefront Capabilities
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                  gap: '0.75rem',
                }}
              >
                {previewCards.map((card) => {
                  const Icon = MODULE_ICONS[card.id] || Package;
                  const canVisitSite = card.navigable && card.targetPath;

                  return (
                    <div
                      key={card.id}
                      style={{
                        padding: '0.85rem',
                        borderRadius: 'var(--radius-md)',
                        border: '1px dashed var(--border-light)',
                        backgroundColor: 'var(--bg-card)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.4rem',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.45rem',
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600, fontSize: '0.86rem' }}>
                          <Icon size={15} color="#C2410C" />
                          {card.name}
                        </span>
                        <Badge variant={getBadgeVariant(card.status)}>{card.statusLabel}</Badge>
                      </div>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                        {card.description}
                      </span>
                      {canVisitSite && (
                        <button
                          type="button"
                          onClick={() => navigate(card.targetPath!)}
                          style={{
                            marginTop: '0.2rem',
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            color: '#0F766E',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                          }}
                        >
                          Open public website <ArrowRight size={12} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
};
