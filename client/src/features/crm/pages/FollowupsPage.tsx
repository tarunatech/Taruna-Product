import React, { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { useFollowups } from '../hooks/useCrm';
import { Followup } from '../types/crm.types';
import { FollowupPriorityBadge, FollowupStatusBadge } from '../components/CrmBadges';
import { FollowupModal } from '../components/FollowupModal';
import { RequirePermission } from '@/components/common/RequirePermission';

export const FollowupsPage: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState<string>('PENDING');
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const {
    data: followupsData,
    isLoading,
    isError,
    error,
    createFollowup,
    isCreating,
    updateFollowup,
    completeFollowup,
    deleteFollowup,
    isDeleting,
  } = useFollowups({
    status: statusFilter || undefined,
    priority: priorityFilter || undefined,
    page,
    limit,
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFollowup, setEditingFollowup] = useState<Followup | null>(null);
  const [deletingFollowup, setDeletingFollowup] = useState<Followup | null>(null);

  const handleOpenCreate = () => {
    setEditingFollowup(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (f: Followup) => {
    setEditingFollowup(f);
    setIsModalOpen(true);
  };

  const handleSaveFollowup = async (data: any) => {
    if (editingFollowup) {
      await updateFollowup({ id: editingFollowup.id, ...data });
    } else {
      await createFollowup(data);
    }
  };

  const handleDeleteFollowup = async () => {
    if (deletingFollowup) {
      await deleteFollowup(deletingFollowup.id);
      setDeletingFollowup(null);
    }
  };

  const columns: Column<Followup>[] = [
    {
      header: 'Task / Agenda',
      render: (f) => (
        <div>
          <div style={{ fontWeight: 600 }}>{f.title}</div>
          {f.notes && (
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
              {f.notes}
            </div>
          )}
        </div>
      ),
    },
    {
      header: 'Due Schedule',
      render: (f) => (
        <span style={{ fontSize: '0.85rem' }}>{new Date(f.scheduledAt).toLocaleString()}</span>
      ),
      width: '180px',
    },
    {
      header: 'Priority',
      render: (f) => <FollowupPriorityBadge priority={f.priority} />,
      width: '110px',
    },
    {
      header: 'Status',
      render: (f) => <FollowupStatusBadge status={f.status} />,
      width: '120px',
    },
    {
      header: 'Actions',
      render: (f) => (
        <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
          {f.status === 'PENDING' && (
            <RequirePermission permission="crm.followups.update">
              <Button variant="outline" size="sm" onClick={() => completeFollowup(f.id)}>
                ✓ Complete
              </Button>
            </RequirePermission>
          )}

          <RequirePermission permission="crm.followups.update">
            <Button variant="ghost" size="sm" onClick={() => handleOpenEdit(f)}>
              Edit
            </Button>
          </RequirePermission>

          <RequirePermission permission="crm.followups.delete">
            <Button
              variant="ghost"
              size="sm"
              style={{ color: 'var(--danger)' }}
              onClick={() => setDeletingFollowup(f)}
            >
              Delete
            </Button>
          </RequirePermission>
        </div>
      ),
      width: '210px',
    },
  ];

  const followups = followupsData?.items || [];
  const pagination = followupsData?.pagination;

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
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>Actionable Follow-ups</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
            Scheduled callbacks, review meetings, and critical deal milestones
          </p>
        </div>

        <RequirePermission permission="crm.followups.create">
          <Button variant="primary" onClick={handleOpenCreate}>
            + Schedule Follow-up
          </Button>
        </RequirePermission>
      </div>

      <Card>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <select
            style={selectStyle}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending Only</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            style={selectStyle}
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          {(statusFilter !== 'PENDING' || priorityFilter) && (
            <Button
              variant="secondary"
              onClick={() => {
                setStatusFilter('PENDING');
                setPriorityFilter('');
                setPage(1);
              }}
            >
              Reset Filters
            </Button>
          )}
        </div>
      </Card>

      {isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center' }}>
          <p style={{ color: 'var(--danger)' }}>
            {(error as any)?.message || 'Failed to load follow-up tasks from the server.'}
          </p>
        </Card>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={followups}
            isLoading={isLoading}
            emptyMessage="No follow-up tasks found."
          />

          {pagination && pagination.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total tasks)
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

      <FollowupModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSaveFollowup}
        followup={editingFollowup}
        isLoading={isCreating}
      />

      {deletingFollowup && (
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
            <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--danger)' }}>Delete Task</h3>
            <p style={{ marginTop: '0.75rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              Are you sure you want to permanently remove <strong>{deletingFollowup.title}</strong>?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
              <Button variant="ghost" onClick={() => setDeletingFollowup(null)} disabled={isDeleting}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleDeleteFollowup} isLoading={isDeleting}>
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
