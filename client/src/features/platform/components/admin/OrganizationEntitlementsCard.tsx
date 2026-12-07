import React from 'react';
import { KeyRound } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import {
  AdminOrgEntitlementDto,
  EffectiveSubscriptionStatus,
  PlatformOrganizationStatus,
  SubscriptionIntegrityStatus,
} from '../../types/platformAdmin.types';
import {
  getEntitlementInactiveAccessWarning,
  getEntitlementRowActionAvailability,
  sortEntitlementsInCatalogOrder,
} from '../../utils/entitlementAdminHelpers';
import { formatDateTimeOrDash } from '../../utils/subscriptionLifecycleHelpers';

interface OrganizationEntitlementsCardProps {
  entitlements: AdminOrgEntitlementDto[];
  integrityStatus?: SubscriptionIntegrityStatus;
  organizationStatus?: PlatformOrganizationStatus;
  effectiveSubscriptionStatus?: EffectiveSubscriptionStatus | null;
  isLoading: boolean;
  isMutating?: boolean;
  onRequestOverride?: (entitlement: AdminOrgEntitlementDto, targetEnabled: boolean) => void;
  onRequestReset?: (entitlement: AdminOrgEntitlementDto) => void;
}

function getSourceVariant(
  source: string
): 'primary' | 'success' | 'warning' | 'danger' | 'neutral' {
  switch (source) {
    case 'MANUAL_OVERRIDE':
      return 'warning';
    case 'ADDON':
      return 'primary';
    case 'TRIAL':
      return 'neutral';
    case 'PLAN':
      return 'success';
    default:
      return 'neutral';
  }
}

export const OrganizationEntitlementsCard: React.FC<OrganizationEntitlementsCardProps> = ({
  entitlements,
  integrityStatus,
  organizationStatus,
  effectiveSubscriptionStatus,
  isLoading,
  isMutating = false,
  onRequestOverride,
  onRequestReset,
}) => {
  const orderedEntitlements = sortEntitlementsInCatalogOrder(entitlements);
  const inactiveAccessWarning =
    integrityStatus === 'VALID'
      ? getEntitlementInactiveAccessWarning(organizationStatus, effectiveSubscriptionStatus)
      : null;

  return (
    <Card style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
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
            Entitlements ({orderedEntitlements.length})
          </h2>
        </div>
        {integrityStatus && (
          <Badge
            variant={
              integrityStatus === 'VALID'
                ? 'success'
                : integrityStatus === 'CORRUPT'
                ? 'danger'
                : 'warning'
            }
          >
            Integrity: {integrityStatus}
          </Badge>
        )}
      </div>

      {!isLoading && integrityStatus === 'CORRUPT' && (
        <FeedbackAlert
          variant="error"
          title="Subscription Integrity Failure (Read-Only Diagnostics)"
          message="Subscription state failed integrity verification. Persisted entitlement rows are preserved below for diagnosis with plan baselines unavailable, and all entitlement mutations are disabled."
        />
      )}

      {!isLoading && integrityStatus === 'MISSING' && (
        <FeedbackAlert
          variant="warning"
          title="No Current Subscription Record"
          message="This organization has no current subscription record. Any persisted entitlement rows remain visible below for diagnosis with plan baselines unavailable, and all entitlement mutations are disabled until a plan is assigned."
        />
      )}

      {!isLoading && inactiveAccessWarning && (
        <FeedbackAlert
          variant="warning"
          title="Workspace Access Inactive"
          message={inactiveAccessWarning}
        />
      )}

      {isLoading ? (
        <div style={{ padding: '1rem', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Loading entitlements...
        </div>
      ) : orderedEntitlements.length === 0 ? (
        <div style={{ padding: '0.75rem', color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
          {integrityStatus === 'CORRUPT'
            ? 'No persisted entitlement rows were found for this CORRUPT subscription state.'
            : integrityStatus === 'MISSING'
            ? 'No entitlement rows exist yet (subscription MISSING).'
            : 'No entitlement records returned.'}
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
            <thead>
              <tr
                style={{
                  borderBottom: '1px solid var(--border-color)',
                  textAlign: 'left',
                  color: 'var(--text-muted)',
                }}
              >
                <th style={{ padding: '0.55rem 0.7rem' }}>Product & Module</th>
                <th style={{ padding: '0.55rem 0.7rem' }}>Current State</th>
                <th style={{ padding: '0.55rem 0.7rem' }}>Source</th>
                <th style={{ padding: '0.55rem 0.7rem' }}>Plan Baseline</th>
                <th style={{ padding: '0.55rem 0.7rem' }}>Override Reason</th>
                <th style={{ padding: '0.55rem 0.7rem' }}>Updated & Actor</th>
                <th style={{ padding: '0.55rem 0.7rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {orderedEntitlements.map((ent) => {
                const availability = getEntitlementRowActionAvailability(ent, integrityStatus);

                return (
                  <tr
                    key={ent.id || `${ent.productKey}:${ent.moduleKey}`}
                    style={{ borderBottom: '1px solid var(--border-color)' }}
                  >
                    <td style={{ padding: '0.65rem 0.7rem' }}>
                      <div style={{ fontWeight: 600 }}>{ent.productKey}</div>
                      <div
                        style={{
                          fontSize: '0.76rem',
                          fontFamily: 'monospace',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {ent.moduleKey}
                      </div>
                    </td>

                    <td style={{ padding: '0.65rem 0.7rem' }}>
                      <Badge variant={ent.isEnabled ? 'success' : 'neutral'}>
                        {ent.isEnabled ? 'Enabled' : 'Disabled'}
                      </Badge>
                    </td>

                    <td style={{ padding: '0.65rem 0.7rem' }}>
                      <Badge variant={getSourceVariant(ent.source)}>{ent.source}</Badge>
                    </td>

                    <td style={{ padding: '0.65rem 0.7rem' }}>
                      {ent.planDefaultEnabled === true ? (
                        <Badge variant="success">Enabled</Badge>
                      ) : ent.planDefaultEnabled === false ? (
                        <Badge variant="neutral">Disabled</Badge>
                      ) : (
                        <Badge variant="warning">Unavailable</Badge>
                      )}
                    </td>

                    <td
                      style={{
                        padding: '0.65rem 0.7rem',
                        maxWidth: '240px',
                        color: ent.overrideReason ? 'var(--text-primary)' : 'var(--text-muted)',
                        fontSize: '0.8rem',
                      }}
                    >
                      {ent.overrideReason || '—'}
                    </td>

                    <td
                      style={{
                        padding: '0.65rem 0.7rem',
                        color: 'var(--text-muted)',
                        fontSize: '0.76rem',
                      }}
                    >
                      <div>{formatDateTimeOrDash(ent.updatedAt)}</div>
                      {ent.updatedByUserId ? (
                        <div
                          title={ent.updatedByUserId}
                          style={{
                            fontFamily: 'monospace',
                            color: 'var(--text-secondary)',
                            marginTop: '0.15rem',
                            wordBreak: 'break-all',
                          }}
                        >
                          Actor: {ent.updatedByUserId}
                        </div>
                      ) : (
                        <div style={{ marginTop: '0.15rem' }}>Actor: —</div>
                      )}
                    </td>

                    <td style={{ padding: '0.65rem 0.7rem', textAlign: 'right' }}>
                      {availability.isIntegrityValid ? (
                        <div
                          style={{
                            display: 'inline-flex',
                            gap: '0.4rem',
                            flexWrap: 'wrap',
                            justifyContent: 'flex-end',
                          }}
                        >
                          {availability.canSetEnabled && (
                            <Button
                              size="sm"
                              variant={ent.isEnabled ? 'outline' : 'primary'}
                              type="button"
                              disabled={isMutating || !onRequestOverride}
                              onClick={() => onRequestOverride?.(ent, true)}
                            >
                              Set Enabled
                            </Button>
                          )}

                          {availability.canSetDisabled && (
                            <Button
                              size="sm"
                              variant="secondary"
                              type="button"
                              disabled={isMutating || !onRequestOverride}
                              onClick={() => onRequestOverride?.(ent, false)}
                            >
                              Set Disabled
                            </Button>
                          )}

                          {availability.canReset && (
                            <Button
                              size="sm"
                              variant="ghost"
                              type="button"
                              disabled={isMutating || !onRequestReset}
                              onClick={() => onRequestReset?.(ent)}
                            >
                              Reset to Baseline
                            </Button>
                          )}
                        </div>
                      ) : (
                        <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                          Mutations disabled
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
};
