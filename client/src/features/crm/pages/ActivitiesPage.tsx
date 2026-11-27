import React, { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { useActivities } from '../hooks/useCrm';
import { Activity } from '../types/crm.types';
import { ActivityTypeBadge } from '../components/CrmBadges';
import { ActivityModal } from '../components/ActivityModal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { activityTypeList } from '../schemas/crm.schema';

export const ActivitiesPage: React.FC = () => {
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const {
    data: activitiesData,
    isLoading,
    isError,
    error,
    createActivity,
    isCreating,
    deleteActivity,
    isDeleting,
  } = useActivities({
    type: typeFilter || undefined,
    page,
    limit,
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deletingActivity, setDeletingActivity] = useState<Activity | null>(null);

  const handleSaveActivity = async (data: any) => {
    await createActivity(data);
  };

  const handleDeleteActivity = async () => {
    if (deletingActivity) {
      await deleteActivity(deletingActivity.id);
      setDeletingActivity(null);
    }
  };

  const columns: Column<Activity>[] = [
    {
      header: 'Channel',
      render: (a) => <ActivityTypeBadge type={a.type} />,
      width: '130px',
    },
    {
      header: 'Subject / Notes',
      render: (a) => (
        <div>
          <div style={{ fontWeight: 600 }}>{a.subject}</div>
          {a.description && (
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
              {a.description}
            </div>
          )}
        </div>
      ),
    },
    {
      header: 'Logged Date',
      render: (a) => (
        <span style={{ fontSize: '0.85rem' }}>{new Date(a.activityDate).toLocaleString()}</span>
      ),
      width: '180px',
    },
    {
      header: 'Actions',
      render: (a) => (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <RequirePermission permission="crm.activities.delete">
            <Button
              variant="ghost"
              size="sm"
              style={{ color: 'var(--danger)' }}
              onClick={() => setDeletingActivity(a)}
            >
              Delete
            </Button>
          </RequirePermission>
        </div>
      ),
      width: '100px',
    },
  ];

  const activities = activitiesData?.items || [];
  const pagination = activitiesData?.pagination;

  const selectStyle: React.CSSProperties = {
    padding: '0.65rem 0.9rem',
    backgroundColor: 'var(--bg-secondary)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.95rem',
    outline: 'none',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>Activity & Interaction History</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
            Complete audit trail of calls, meetings, WhatsApp messages, emails, and notes
          </p>
        </div>

        <RequirePermission permission="crm.activities.create">
          <Button variant="primary" onClick={() => setIsModalOpen(true)}>
            + Log Interaction
          </Button>
        </RequirePermission>
      </div>

      <Card>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <select
            style={selectStyle}
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Channels</option>
            {activityTypeList.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          {typeFilter && (
            <Button
              variant="secondary"
              onClick={() => {
                setTypeFilter('');
                setPage(1);
              }}
            >
              Reset Filter
            </Button>
          )}
        </div>
      </Card>

      {isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center' }}>
          <p style={{ color: 'var(--danger)' }}>
            {(error as any)?.message || 'Failed to load activities from the server.'}
          </p>
        </Card>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={activities}
            isLoading={isLoading}
            emptyMessage="No activity logs found."
          />

          {pagination && pagination.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total logs)
              </span>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <ActivityModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSaveActivity}
        isLoading={isCreating}
      />

      {deletingActivity && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem',
          }}
        >
          <div
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderRadius: 'var(--radius-lg)',
              padding: '1.5rem',
              maxWidth: '450px',
              width: '100%',
              border: '1px solid var(--border-color)',
            }}
          >
            <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--danger)' }}>Delete Activity Log</h3>
            <p style={{ marginTop: '0.75rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              Are you sure you want to permanently remove this activity entry?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
              <Button variant="ghost" onClick={() => setDeletingActivity(null)} disabled={isDeleting}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleDeleteActivity} isLoading={isDeleting}>
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
