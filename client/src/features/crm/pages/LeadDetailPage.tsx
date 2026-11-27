import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useLeadDetail, useLeads, useActivities, useFollowups } from '../hooks/useCrm';
import { LeadStatusBadge, ActivityTypeBadge, FollowupPriorityBadge, FollowupStatusBadge } from '../components/CrmBadges';
import { LeadModal } from '../components/LeadModal';
import { LeadConvertModal } from '../components/LeadConvertModal';
import { ActivityModal } from '../components/ActivityModal';
import { FollowupModal } from '../components/FollowupModal';
import { RequirePermission } from '@/components/common/RequirePermission';

export const LeadDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: lead, isLoading, isError, error } = useLeadDetail(id || '');
  const { updateLead, convertLead, isUpdating, isConverting } = useLeads();
  const { data: activitiesData, createActivity, isCreating: isCreatingActivity } = useActivities({ leadId: id });
  const {
    data: followupsData,
    createFollowup,
    completeFollowup,
    isCreating: isCreatingFollowup,
  } = useFollowups({ leadId: id });

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isConvertModalOpen, setIsConvertModalOpen] = useState(false);
  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
  const [isFollowupModalOpen, setIsFollowupModalOpen] = useState(false);

  if (isLoading) {
    return <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading lead profile...</div>;
  }

  if (isError || !lead) {
    return (
      <Card style={{ padding: '2rem', textAlign: 'center' }}>
        <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Lead Not Found</h3>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
          {(error as any)?.message || 'The requested lead does not exist or has been removed.'}
        </p>
        <Button variant="secondary" onClick={() => navigate('/crm/leads')}>
          ← Back to Leads
        </Button>
      </Card>
    );
  }

  const formatCurrency = (val: number, cur = 'USD') => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(val);
  };

  const activities = activitiesData?.items || [];
  const followups = followupsData?.items || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Top Breadcrumb & Action Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <button
            onClick={() => navigate('/crm/leads')}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--primary)',
              cursor: 'pointer',
              fontSize: '0.875rem',
              fontWeight: 500,
              padding: 0,
              marginBottom: '0.25rem',
            }}
          >
            ← Back to All Leads
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>{lead.title}</h1>
            <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>({lead.leadNumber})</span>
            <LeadStatusBadge status={lead.status} />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <RequirePermission permission="crm.activities.create">
            <Button variant="secondary" onClick={() => setIsActivityModalOpen(true)}>
              + Log Activity
            </Button>
          </RequirePermission>

          <RequirePermission permission="crm.followups.create">
            <Button variant="secondary" onClick={() => setIsFollowupModalOpen(true)}>
              + Next Follow-up
            </Button>
          </RequirePermission>

          {lead.status !== 'WON' && lead.status !== 'LOST' && (
            <RequirePermission permission="crm.leads.convert">
              <Button variant="outline" onClick={() => setIsConvertModalOpen(true)}>
                Convert to Deal
              </Button>
            </RequirePermission>
          )}

          <RequirePermission permission="crm.leads.update">
            <Button variant="primary" onClick={() => setIsEditModalOpen(true)}>
              Edit Lead
            </Button>
          </RequirePermission>
        </div>
      </div>

      {/* Grid: Details & Side Information */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
        {/* Contact & Profile */}
        <Card title="Contact Information" subtitle="Prospect primary identity and communication">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginTop: '0.75rem' }}>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Full Name</span>
              <p style={{ fontWeight: 600 }}>{`${lead.firstName} ${lead.lastName || ''}`.trim()}</p>
            </div>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Company</span>
              <p style={{ fontWeight: 600 }}>{lead.companyName || 'Not specified'}</p>
            </div>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Email Address</span>
              <p style={{ fontWeight: 500, color: lead.email ? 'var(--primary)' : 'inherit' }}>
                {lead.email || 'None provided'}
              </p>
            </div>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Phone Number</span>
              <p style={{ fontWeight: 500 }}>{lead.phone || 'None provided'}</p>
            </div>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Acquisition Channel / Source</span>
              <p style={{ fontWeight: 600, textTransform: 'capitalize' }}>
                {lead.source.toLowerCase().replace('_', ' ')}
              </p>
            </div>
          </div>
        </Card>

        {/* Opportunity & Commercials */}
        <Card title="Commercial Profile" subtitle="Deal projection and closing estimates">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', marginTop: '0.75rem' }}>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Estimated Commercial Value</span>
              <p style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--success)' }}>
                {formatCurrency(lead.estimatedValue, lead.currency)}
              </p>
            </div>
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Target Close Date</span>
              <p style={{ fontWeight: 500 }}>
                {lead.expectedCloseDate ? new Date(lead.expectedCloseDate).toLocaleDateString() : 'Not scheduled'}
              </p>
            </div>
            {lead.convertedCustomerId && (
              <div style={{ padding: '0.75rem', backgroundColor: 'var(--success-light)', borderRadius: 'var(--radius-md)' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--success)', fontWeight: 600 }}>
                  Converted Account Linked
                </span>
                <p style={{ fontSize: '0.85rem' }}>ID: {lead.convertedCustomerId}</p>
              </div>
            )}
            <div>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Description / Overview</span>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                {lead.description || 'No descriptive notes added.'}
              </p>
            </div>
            {lead.requirementDetails && (
              <div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Requirement Details</span>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', whiteSpace: 'pre-line' }}>
                  {lead.requirementDetails}
                </p>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Activities & Followups Section */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem' }}>
        {/* Interaction Timeline */}
        <Card
          title="Interaction Timeline"
          subtitle="Calls, meetings, emails, and notes logged"
          action={
            <Button variant="ghost" size="sm" onClick={() => setIsActivityModalOpen(true)}>
              + Log Interaction
            </Button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.75rem' }}>
            {activities.length > 0 ? (
              activities.map((act) => (
                <div
                  key={act.id}
                  style={{
                    padding: '0.85rem',
                    backgroundColor: 'var(--bg-card)',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <ActivityTypeBadge type={act.type} />
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {new Date(act.activityDate).toLocaleString()}
                    </span>
                  </div>
                  <h4 style={{ fontSize: '0.95rem', fontWeight: 600, marginTop: '0.4rem' }}>{act.subject}</h4>
                  {act.description && (
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                      {act.description}
                    </p>
                  )}
                </div>
              ))
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No activities logged for this lead yet.</p>
            )}
          </div>
        </Card>

        {/* Actionable Followups */}
        <Card
          title="Scheduled Follow-ups"
          subtitle="Next action items"
          action={
            <Button variant="ghost" size="sm" onClick={() => setIsFollowupModalOpen(true)}>
              + Schedule Task
            </Button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.75rem' }}>
            {followups.length > 0 ? (
              followups.map((fol) => (
                <div
                  key={fol.id}
                  style={{
                    padding: '0.85rem',
                    backgroundColor: 'var(--bg-card)',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <FollowupStatusBadge status={fol.status} />
                      <FollowupPriorityBadge priority={fol.priority} />
                    </div>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 600, marginTop: '0.4rem' }}>{fol.title}</h4>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Due: {new Date(fol.scheduledAt).toLocaleString()}
                    </span>
                  </div>

                  {fol.status === 'PENDING' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => completeFollowup(fol.id)}
                    >
                      Complete
                    </Button>
                  )}
                </div>
              ))
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No pending follow-up tasks scheduled.</p>
            )}
          </div>
        </Card>
      </div>

      {/* Edit Modal */}
      <LeadModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSubmit={async (data) => {
          await updateLead({ id: lead.id, ...data });
        }}
        lead={lead}
        isLoading={isUpdating}
      />

      {/* Convert Modal */}
      <LeadConvertModal
        isOpen={isConvertModalOpen}
        onClose={() => setIsConvertModalOpen(false)}
        onConvert={async (data) => {
          await convertLead({ id: lead.id, input: data });
        }}
        lead={lead}
        isLoading={isConverting}
      />

      {/* Log Activity Modal */}
      <ActivityModal
        isOpen={isActivityModalOpen}
        onClose={() => setIsActivityModalOpen(false)}
        onSubmit={async (data) => {
          await createActivity(data);
        }}
        leadId={lead.id}
        isLoading={isCreatingActivity}
      />

      {/* Schedule Followup Modal */}
      <FollowupModal
        isOpen={isFollowupModalOpen}
        onClose={() => setIsFollowupModalOpen(false)}
        onSubmit={async (data) => {
          await createFollowup(data);
        }}
        leadId={lead.id}
        isLoading={isCreatingFollowup}
      />
    </div>
  );
};
