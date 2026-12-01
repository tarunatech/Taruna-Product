import React, { useState } from 'react';
import { Plus, Search, Eye, Edit2, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { useDepartments } from '../hooks/useDepartments';
import { useEmployees } from '../hooks/useEmployees';
import { Department, CreateDepartmentInput } from '../types/hr.types';
import { DepartmentModal } from '../components/DepartmentModal';
import { formatHrDate } from '../utils/formatters';

export const DepartmentsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const { hasPermission } = usePermissions();
  const canViewEmployees = hasPermission('hr.employee.view');

  const {
    data: departmentsData,
    isLoading,
    isError,
    error,
    createDepartment,
    isCreating,
    updateDepartment,
    isUpdating,
    deleteDepartment,
    isDeleting,
  } = useDepartments({
    search: search || undefined,
    page,
    limit,
  });

  const { data: allDepartmentsData } = useDepartments({ page: 1, limit: 100 });
  const { data: employeesData } = useEmployees(
    { page: 1, limit: 100 },
    { enabled: canViewEmployees }
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [viewingDepartment, setViewingDepartment] = useState<Department | null>(null);
  const [deletingDepartment, setDeletingDepartment] = useState<Department | null>(null);

  const handleSave = async (data: CreateDepartmentInput) => {
    if (editingDepartment) {
      await updateDepartment({ id: editingDepartment.id, ...data });
    } else {
      await createDepartment(data);
    }
  };

  const handleDelete = async () => {
    if (!deletingDepartment) return;
    await deleteDepartment(deletingDepartment.id);
    setDeletingDepartment(null);
  };

  const columns: Column<Department>[] = [
    {
      header: 'Code',
      render: (d) => (
        <span style={{ fontWeight: 600, color: 'var(--primary)' }}>{d.code || '—'}</span>
      ),
      width: '110px',
    },
    {
      header: 'Department Name',
      render: (d) => <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{d.name}</span>,
    },
    {
      header: 'Parent Department',
      render: (d) => d.parentName || '—',
    },
    {
      header: 'Manager',
      render: (d) => d.managerName || '—',
    },
    {
      header: 'Employees',
      render: (d) => (
        <span style={{ fontWeight: 600 }}>{d.employeeCount}</span>
      ),
      width: '110px',
    },
    {
      header: 'Actions',
      render: (d) => (
        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
          <Button
            variant="ghost"
            size="sm"
            title="View Department"
            onClick={() => setViewingDepartment(d)}
          >
            <Eye size={14} />
          </Button>
          <RequirePermission permission="hr.department.edit">
            <Button
              variant="ghost"
              size="sm"
              title="Edit Department"
              onClick={() => {
                setEditingDepartment(d);
                setIsModalOpen(true);
              }}
            >
              <Edit2 size={14} />
            </Button>
          </RequirePermission>
          <RequirePermission permission="hr.department.delete">
            <Button
              variant="ghost"
              size="sm"
              title="Delete Department"
              style={{ color: 'var(--danger)' }}
              onClick={() => setDeletingDepartment(d)}
            >
              <Trash2 size={14} />
            </Button>
          </RequirePermission>
        </div>
      ),
      width: '140px',
    },
  ];

  const departments = departmentsData?.data || [];
  const total = departmentsData?.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.65rem', fontWeight: 700 }}>Departments</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Organize company departments, reporting hierarchy, and managers.
          </p>
        </div>
        <RequirePermission permission="hr.department.create">
          <Button
            onClick={() => {
              setEditingDepartment(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} />
            New Department
          </Button>
        </RequirePermission>
      </div>

      {/* Filters */}
      <Card style={{ padding: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: '0.85rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              placeholder="Search departments by name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              style={{
                width: '100%',
                padding: '0.55rem 0.85rem 0.55rem 2.3rem',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.88rem',
                outline: 'none',
              }}
            />
          </div>
        </div>
      </Card>

      {isError && (
        <Card style={{ padding: '1rem', borderColor: 'var(--danger)' }}>
          <div style={{ color: 'var(--danger)', fontSize: '0.9rem' }}>
            {(error as any)?.response?.data?.message || (error as any)?.message || 'Failed to load departments'}
          </div>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={departments}
        isLoading={isLoading}
        emptyMessage="No departments found."
      />

      {/* Pagination */}
      {total > 0 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.85rem',
            color: 'var(--text-secondary)',
          }}
        >
          <span>
            Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total} departments
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <DepartmentModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingDepartment(null);
        }}
        onSubmit={handleSave}
        department={editingDepartment}
        departments={allDepartmentsData?.data || []}
        employees={employeesData?.data || []}
        isLoading={isCreating || isUpdating}
      />

      {/* View Detail Modal */}
      <Modal
        isOpen={!!viewingDepartment}
        onClose={() => setViewingDepartment(null)}
        title={viewingDepartment ? `${viewingDepartment.name}` : 'Department Details'}
        maxWidth="520px"
      >
        {viewingDepartment && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', fontSize: '0.9rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Code</div>
                <div style={{ fontWeight: 600 }}>{viewingDepartment.code || '—'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Employees</div>
                <div style={{ fontWeight: 600 }}>{viewingDepartment.employeeCount}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Parent Department</div>
                <div>{viewingDepartment.parentName || 'None'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Manager</div>
                <div>{viewingDepartment.managerName || 'Unassigned'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Created</div>
                <div>{formatHrDate(viewingDepartment.createdAt)}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Updated</div>
                <div>{formatHrDate(viewingDepartment.updatedAt)}</div>
              </div>
            </div>
            {viewingDepartment.description && (
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Description</div>
                <div style={{ marginTop: '0.2rem' }}>{viewingDepartment.description}</div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deletingDepartment}
        onClose={() => setDeletingDepartment(null)}
        title="Delete Department"
        maxWidth="420px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Are you sure you want to delete department{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{deletingDepartment?.name}</strong>?
            Assigned employees will have their department cleared.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setDeletingDepartment(null)}>
              Cancel
            </Button>
            <Button variant="danger" isLoading={isDeleting} onClick={handleDelete}>
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
