import React from 'react';
import { Users } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { AdminOrgMemberSummaryDto } from '../../types/platformAdmin.types';
import { formatDateTimeOrDash } from '../../utils/subscriptionLifecycleHelpers';

interface OrganizationMembersSummaryCardProps {
  totalMembers: number;
  activeMembers: number;
  owners: AdminOrgMemberSummaryDto[];
  members: AdminOrgMemberSummaryDto[];
  isLoading: boolean;
}

export const OrganizationMembersSummaryCard: React.FC<OrganizationMembersSummaryCardProps> = ({
  totalMembers,
  activeMembers,
  owners,
  members,
  isLoading,
}) => {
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
          <Users size={17} color="var(--primary)" />
          <h2 style={{ fontSize: '1.05rem', fontWeight: 600 }}>Membership Summary</h2>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Badge variant="neutral">Total: {totalMembers}</Badge>
          <Badge variant="success">Active: {activeMembers}</Badge>
          <Badge variant="primary">Owners: {owners.length}</Badge>
        </div>
      </div>

      {owners.length > 0 && (
        <div
          style={{
            padding: '0.75rem 0.9rem',
            backgroundColor: 'var(--bg-card)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-color)',
            fontSize: '0.83rem',
          }}
        >
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, marginBottom: '0.35rem' }}>
            Active Organization Owners
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
            {owners.map((owner) => (
              <div key={owner.userId}>
                <strong>
                  {owner.firstName} {owner.lastName}
                </strong>{' '}
                <span style={{ color: 'var(--text-secondary)' }}>({owner.email})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {isLoading ? (
        <div style={{ padding: '1rem', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Loading memberships...
        </div>
      ) : members.length === 0 ? (
        <div style={{ padding: '0.75rem', color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
          No members belong to this organization.
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-muted)' }}>
                <th style={{ padding: '0.55rem 0.7rem' }}>Member</th>
                <th style={{ padding: '0.55rem 0.7rem' }}>User Status</th>
                <th style={{ padding: '0.55rem 0.7rem' }}>Membership Status</th>
                <th style={{ padding: '0.55rem 0.7rem' }}>Roles</th>
                <th style={{ padding: '0.55rem 0.7rem' }}>Joined</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr
                  key={member.userId}
                  style={{ borderBottom: '1px solid var(--border-color)' }}
                >
                  <td style={{ padding: '0.6rem 0.7rem' }}>
                    <div style={{ fontWeight: 600 }}>
                      {member.firstName} {member.lastName}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {member.email}
                    </div>
                  </td>
                  <td style={{ padding: '0.6rem 0.7rem' }}>
                    <Badge variant={member.userStatus === 'ACTIVE' ? 'success' : 'danger'}>
                      {member.userStatus}
                    </Badge>
                  </td>
                  <td style={{ padding: '0.6rem 0.7rem' }}>
                    <Badge variant={member.membershipStatus === 'ACTIVE' ? 'success' : 'neutral'}>
                      {member.membershipStatus}
                    </Badge>
                  </td>
                  <td style={{ padding: '0.6rem 0.7rem' }}>
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      {member.roles.length === 0 ? (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.76rem' }}>None</span>
                      ) : (
                        member.roles.map((r) => (
                          <Badge key={r.id} variant={r.slug === 'owner' ? 'primary' : 'neutral'}>
                            {r.name}
                          </Badge>
                        ))
                      )}
                    </div>
                  </td>
                  <td style={{ padding: '0.6rem 0.7rem', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                    {formatDateTimeOrDash(member.joinedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
};
