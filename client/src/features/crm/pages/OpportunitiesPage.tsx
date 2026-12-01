import React, { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { useOpportunities } from '../hooks/useCrm';
import { Opportunity } from '../types/crm.types';
import { OpportunityStageBadge } from '../components/CrmBadges';
import { OpportunityModal } from '../components/OpportunityModal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { opportunityStageList } from '../schemas/crm.schema';

export const OpportunitiesPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const {
    data: oppsData,
    isLoading,
    isError,
    error,
    createOpportunity,
    isCreating,
    updateOpportunity,
    isUpdating,
    deleteOpportunity,
    isDeleting,
  } = useOpportunities({
    search: search || undefined,
    stage: stageFilter || undefined,
    page,
    limit,
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOpp, setEditingOpp] = useState<Opportunity | null>(null);
  const [deletingOpp, setDeletingOpp] = useState<Opportunity | null>(null);

  const handleOpenCreate = () => {
    setEditingOpp(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (opp: Opportunity) => {
    setEditingOpp(opp);
    setIsModalOpen(true);
  };

  const handleSaveOpp = async (data: any) => {
    if (editingOpp) {
      await updateOpportunity({ id: editingOpp.id, ...data });
    } else {
      await createOpportunity(data);
    }
  };

  const handleDeleteOpp = async () => {
    if (deletingOpp) {
      await deleteOpportunity(deletingOpp.id);
      setDeletingOpp(null);
    }
  };

  const formatCurrency = (val: number, cur = 'USD') => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(
      val
    );
  };

  const columns: Column<Opportunity>[] = [
    {
      header: 'Deal #',
      accessor: 'opportunityNumber',
      width: '130px',
      render: (opp) => <span style={{ fontWeight: 600, color: 'var(--primary)' }}>{opp.opportunityNumber}</span>,
    },
    {
      header: 'Opportunity Name',
      render: (opp) => (
        <div>
          <div style={{ fontWeight: 600 }}>{opp.name}</div>
          {opp.description && (
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{opp.description}</div>
          )}
        </div>
      ),
    },
    {
      header: 'Pipeline Stage',
      render: (opp) => <OpportunityStageBadge stage={opp.stage} />,
      width: '140px',
    },
    {
      header: 'Deal Value',
      render: (opp) => (
        <span style={{ fontWeight: 600, color: 'var(--success)' }}>
          {formatCurrency(opp.expectedValue, opp.currency)}
        </span>
      ),
      width: '130px',
    },
    {
      header: 'Win Probability',
      render: (opp) => <span>{opp.probability}%</span>,
      width: '120px',
    },
    {
      header: 'Target Close',
      render: (opp) => (
        <span style={{ fontSize: '0.85rem' }}>
          {opp.expectedCloseDate ? new Date(opp.expectedCloseDate).toLocaleDateString() : '-'}
        </span>
      ),
      width: '120px',
    },
    {
      header: 'Actions',
      render: (opp) => (
        <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
          <RequirePermission permission="crm.opportunities.update">
            <Button variant="ghost" size="sm" onClick={() => handleOpenEdit(opp)}>
              Edit
            </Button>
          </RequirePermission>

          <RequirePermission permission="crm.opportunities.delete">
            <Button variant="ghost" size="sm" style={{ color: 'var(--danger)' }} onClick={() => setDeletingOpp(opp)}>
              Delete
            </Button>
          </RequirePermission>
        </div>
      ),
      width: '150px',
    },
  ];

  const opportunities = oppsData?.items || [];
  const pagination = oppsData?.pagination;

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
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>Sales Opportunities & Deals</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
            Track active revenue pipelines, stage progression, and weighted deal forecasts
          </p>
        </div>

        <RequirePermission permission="crm.opportunities.create">
          <Button variant="primary" onClick={handleOpenCreate}>
            + New Opportunity
          </Button>
        </RequirePermission>
      </div>

      {/* Filter Toolbar */}
      <Card>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
          <Input
            placeholder="Search deals by name..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <select
            style={selectStyle}
            value={stageFilter}
            onChange={(e) => {
              setStageFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Pipeline Stages</option>
            {opportunityStageList.map((st) => (
              <option key={st} value={st}>
                {st.replace('_', ' ')}
              </option>
            ))}
          </select>

          {(search || stageFilter) && (
            <Button
              variant="secondary"
              onClick={() => {
                setSearch('');
                setStageFilter('');
                setPage(1);
              }}
            >
              Reset Filters
            </Button>
          )}
        </div>
      </Card>

      {/* Deals Table & Pagination */}
      {isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center' }}>
          <p style={{ color: 'var(--danger)' }}>
            {(error as any)?.message || 'Failed to load opportunities from the server.'}
          </p>
        </Card>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={opportunities}
            isLoading={isLoading}
            emptyMessage="No deals found matching your criteria."
          />

          {pagination && pagination.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total deals)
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

      {/* Modal */}
      <OpportunityModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSaveOpp}
        opportunity={editingOpp}
        isLoading={isCreating || isUpdating}
      />

      {/* Delete Confirmation */}
      {deletingOpp && (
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
            <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--danger)' }}>Delete Deal</h3>
            <p style={{ marginTop: '0.75rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              Are you sure you want to permanently remove deal <strong>{deletingOpp.name}</strong> (
              {deletingOpp.opportunityNumber})?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
              <Button variant="ghost" onClick={() => setDeletingOpp(null)} disabled={isDeleting}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleDeleteOpp} isLoading={isDeleting}>
                Delete Permanently
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
