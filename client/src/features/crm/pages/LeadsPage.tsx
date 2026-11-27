import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { useLeads } from '../hooks/useCrm';
import { Lead } from '../types/crm.types';
import { LeadStatusBadge } from '../components/CrmBadges';
import { LeadModal } from '../components/LeadModal';
import { LeadConvertModal } from '../components/LeadConvertModal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { leadSourceList, leadStatusList } from '../schemas/crm.schema';

export const LeadsPage: React.FC = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [sourceFilter, setSourceFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const {
    data: leadsData,
    isLoading,
    isError,
    error,
    createLead,
    isCreating,
    updateLead,
    isUpdating,
    convertLead,
    isConverting,
    deleteLead,
    isDeleting,
  } = useLeads({
    search: search || undefined,
    status: statusFilter || undefined,
    source: sourceFilter || undefined,
    page,
    limit,
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [convertTargetLead, setConvertTargetLead] = useState<Lead | null>(null);
  const [deletingLead, setDeletingLead] = useState<Lead | null>(null);

  const handleOpenCreate = () => {
    setEditingLead(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (lead: Lead) => {
    setEditingLead(lead);
    setIsModalOpen(true);
  };

  const handleSaveLead = async (data: any) => {
    if (editingLead) {
      await updateLead({ id: editingLead.id, ...data });
    } else {
      await createLead(data);
    }
  };

  const handleConvertLead = async (data: any) => {
    if (convertTargetLead) {
      await convertLead({ id: convertTargetLead.id, input: data });
    }
  };

  const handleDeleteLead = async () => {
    if (deletingLead) {
      await deleteLead(deletingLead.id);
      setDeletingLead(null);
    }
  };

  const formatCurrency = (val: number, cur = 'USD') => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(
      val
    );
  };

  const columns: Column<Lead>[] = [
    {
      header: 'Lead #',
      render: (lead) => (
        <span
          style={{ fontWeight: 600, color: 'var(--primary)', cursor: 'pointer' }}
          onClick={() => navigate(`/crm/leads/${lead.id}`)}
        >
          {lead.leadNumber}
        </span>
      ),
      width: '120px',
    },
    {
      header: 'Title / Company',
      render: (lead) => (
        <div>
          <div
            style={{ fontWeight: 600, cursor: 'pointer' }}
            onClick={() => navigate(`/crm/leads/${lead.id}`)}
          >
            {lead.title}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {lead.companyName || 'Individual Contact'}
          </div>
        </div>
      ),
    },
    {
      header: 'Contact Person',
      render: (lead) => (
        <div>
          <div>{`${lead.firstName} ${lead.lastName || ''}`}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{lead.email || lead.phone || '-'}</div>
        </div>
      ),
    },
    {
      header: 'Source',
      render: (lead) => (
        <span style={{ fontSize: '0.8rem', textTransform: 'capitalize' }}>
          {lead.source.toLowerCase().replace('_', ' ')}
        </span>
      ),
      width: '110px',
    },
    {
      header: 'Status',
      render: (lead) => <LeadStatusBadge status={lead.status} />,
      width: '120px',
    },
    {
      header: 'Est. Value',
      render: (lead) => formatCurrency(lead.estimatedValue, lead.currency),
      width: '120px',
    },
    {
      header: 'Actions',
      render: (lead) => (
        <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
          {lead.status !== 'WON' && lead.status !== 'LOST' && (
            <RequirePermission permission="crm.leads.convert">
              <Button
                variant="outline"
                size="sm"
                title="Convert Lead"
                onClick={() => setConvertTargetLead(lead)}
              >
                Convert
              </Button>
            </RequirePermission>
          )}

          <RequirePermission permission="crm.leads.update">
            <Button variant="ghost" size="sm" onClick={() => handleOpenEdit(lead)}>
              Edit
            </Button>
          </RequirePermission>

          <RequirePermission permission="crm.leads.delete">
            <Button variant="ghost" size="sm" style={{ color: 'var(--danger)' }} onClick={() => setDeletingLead(lead)}>
              Delete
            </Button>
          </RequirePermission>
        </div>
      ),
      width: '210px',
    },
  ];

  const leads = leadsData?.items || [];
  const pagination = leadsData?.pagination;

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
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>Sales Leads Directory</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
            Capture, qualify, and convert potential customers into sales pipeline opportunities
          </p>
        </div>

        <RequirePermission permission="crm.leads.create">
          <Button variant="primary" onClick={handleOpenCreate}>
            + Add New Lead
          </Button>
        </RequirePermission>
      </div>

      {/* Filters Bar */}
      <Card>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
          <Input
            placeholder="Search by title, name, company, email..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <select
            style={selectStyle}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {leadStatusList.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            style={selectStyle}
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Sources</option>
            {leadSourceList.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>

          {(search || statusFilter || sourceFilter) && (
            <Button
              variant="secondary"
              onClick={() => {
                setSearch('');
                setStatusFilter('');
                setSourceFilter('');
                setPage(1);
              }}
            >
              Reset Filters
            </Button>
          )}
        </div>
      </Card>

      {/* Table & Pagination */}
      {isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center' }}>
          <p style={{ color: 'var(--danger)' }}>
            {(error as any)?.message || 'Failed to load leads from the server.'}
          </p>
        </Card>
      ) : (
        <>
          <DataTable columns={columns} data={leads} isLoading={isLoading} emptyMessage="No leads found matching your criteria." />

          {pagination && pagination.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total leads)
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

      {/* Create / Edit Modal */}
      <LeadModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSaveLead}
        lead={editingLead}
        isLoading={isCreating || isUpdating}
      />

      {/* Convert Lead Modal */}
      <LeadConvertModal
        isOpen={!!convertTargetLead}
        onClose={() => setConvertTargetLead(null)}
        onConvert={handleConvertLead}
        lead={convertTargetLead}
        isLoading={isConverting}
      />

      {/* Delete Confirmation Dialog */}
      {deletingLead && (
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
            <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--danger)' }}>Delete Lead</h3>
            <p style={{ marginTop: '0.75rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              Are you sure you want to permanently delete lead <strong>{deletingLead.title}</strong> (
              {deletingLead.leadNumber})? This operation cannot be reversed.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
              <Button variant="ghost" onClick={() => setDeletingLead(null)} disabled={isDeleting}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleDeleteLead} isLoading={isDeleting}>
                Delete Permanently
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
