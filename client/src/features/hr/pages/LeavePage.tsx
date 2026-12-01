import React, { useState } from 'react';
import { Plus, Check, X, Edit2, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { useLeave } from '../hooks/useLeave';
import { useEmployees } from '../hooks/useEmployees';
import {
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  CreateLeaveInput,
} from '../types/hr.types';
import { LeaveStatusBadge, LeaveTypeBadge } from '../components/HrBadges';
import { LeaveModal } from '../components/LeaveModal';
import { leaveStatusList, leaveTypeList } from '../schemas/hr.schema';
import { formatHrDate } from '../utils/formatters';

export const LeavePage: React.FC = () => {
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<LeaveStatus | ''>('');
  const [leaveTypeFilter, setLeaveTypeFilter] = useState<LeaveType | ''>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const { hasPermission } = usePermissions();
  const canViewEmployees = hasPermission('hr.employee.view');

  const {
    data: leaveData,
    isLoading,
    isError,
    error,
    createLeave,
    isCreating,
    updateLeave,
    isUpdating,
    updateLeaveStatus,
    isUpdatingStatus,
    deleteLeave,
    isDeleting,
  } = useLeave({
    employeeId: employeeFilter || undefined,
    status: statusFilter || undefined,
    leaveType: leaveTypeFilter || undefined,
    page,
    limit,
  });

  const { data: employeesData } = useEmployees(
    { page: 1, limit: 100 },
    { enabled: canViewEmployees }
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLeave, setEditingLeave] = useState<LeaveRequest | null>(null);
  const [deletingLeave, setDeletingLeave] = useState<LeaveRequest | null>(null);

  const handleSave = async (data: CreateLeaveInput) => {
    if (editingLeave) {
      const { employeeId: _e, ...updatePayload } = data;
      await updateLeave({ id: editingLeave.id, ...updatePayload });
    } else {
      await createLeave(data);
    }
  };

  const handleStatusChange = async (id: string, status: LeaveStatus) => {
    await updateLeaveStatus({ id, status });
  };

  const handleDelete = async () => {
    if (!deletingLeave) return;
    await deleteLeave(deletingLeave.id);
    setDeletingLeave(null);
  };

  const columns: Column<LeaveRequest>[] = [
    {
      header: 'Employee',
      render: (l) =>
        l.employee ? (
          <div>
            <div style={{ fontWeight: 600 }}>
              {l.employee.firstName} {l.employee.lastName}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {l.employee.employeeCode}
            </div>
          </div>
        ) : (
          l.employeeId
        ),
    },
    {
      header: 'Type',
      render: (l) => <LeaveTypeBadge type={l.leaveType} />,
      width: '120px',
    },
    {
      header: 'Period',
      render: (l) => `${formatHrDate(l.startDate)} – ${formatHrDate(l.endDate)}`,
    },
    {
      header: 'Days',
      render: (l) => <span style={{ fontWeight: 600 }}>{l.totalDays}</span>,
      width: '80px',
    },
    {
      header: 'Reason',
      render: (l) => l.reason || '—',
    },
    {
      header: 'Status',
      render: (l) => <LeaveStatusBadge status={l.status} />,
      width: '120px',
    },
    {
      header: 'Actions',
      render: (l) => (
        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
          {l.status === 'PENDING' && (
            <RequirePermission permission="hr.leave.approve">
              <Button
                variant="ghost"
                size="sm"
                title="Approve Leave"
                disabled={isUpdatingStatus}
                style={{ color: 'var(--success)' }}
                onClick={() => handleStatusChange(l.id, 'APPROVED')}
              >
                <Check size={14} />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                title="Reject Leave"
                disabled={isUpdatingStatus}
                style={{ color: 'var(--danger)' }}
                onClick={() => handleStatusChange(l.id, 'REJECTED')}
              >
                <X size={14} />
              </Button>
            </RequirePermission>
          )}
          <RequirePermission permission="hr.leave.create">
            <Button
              variant="ghost"
              size="sm"
              title="Edit Leave Request"
              onClick={() => {
                setEditingLeave(l);
                setIsModalOpen(true);
              }}
            >
              <Edit2 size={14} />
            </Button>
          </RequirePermission>
          <RequirePermission permission="hr.leave.delete">
            <Button
              variant="ghost"
              size="sm"
              title="Delete Leave Request"
              style={{ color: 'var(--danger)' }}
              onClick={() => setDeletingLeave(l)}
            >
              <Trash2 size={14} />
            </Button>
          </RequirePermission>
        </div>
      ),
      width: '160px',
    },
  ];

  const leaveRequests = leaveData?.data || [];
  const total = leaveData?.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const employees = employeesData?.data || [];

  const selectStyle: React.CSSProperties = {
    padding: '0.55rem 0.85rem',
    backgroundColor: 'var(--bg-secondary)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.88rem',
    outline: 'none',
  };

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
          <h1 style={{ fontSize: '1.65rem', fontWeight: 700 }}>Leave Management</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Submit leave applications and review pending approvals.
          </p>
        </div>
        <RequirePermission permission="hr.leave.create">
          <Button
            onClick={() => {
              setEditingLeave(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} />
            Apply Leave
          </Button>
        </RequirePermission>
      </div>

      {/* Filters */}
      <Card style={{ padding: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {canViewEmployees && (
            <select
              style={selectStyle}
              value={employeeFilter}
              onChange={(e) => {
                setEmployeeFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Employees</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.employeeCode})
                </option>
              ))}
            </select>
          )}

          <select
            style={selectStyle}
            value={leaveTypeFilter}
            onChange={(e) => {
              setLeaveTypeFilter(e.target.value as LeaveType | '');
              setPage(1);
            }}
          >
            <option value="">All Leave Types</option>
            {leaveTypeList.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            style={selectStyle}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as LeaveStatus | '');
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {leaveStatusList.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {isError && (
        <Card style={{ padding: '1rem', borderColor: 'var(--danger)' }}>
          <div style={{ color: 'var(--danger)', fontSize: '0.9rem' }}>
            {(error as any)?.response?.data?.message || (error as any)?.message || 'Failed to load leave requests'}
          </div>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={leaveRequests}
        isLoading={isLoading}
        emptyMessage="No leave requests found."
      />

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
            Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total} requests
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

      <LeaveModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingLeave(null);
        }}
        onSubmit={handleSave}
        leaveRequest={editingLeave}
        employees={employees}
        isLoading={isCreating || isUpdating}
      />

      <Modal
        isOpen={!!deletingLeave}
        onClose={() => setDeletingLeave(null)}
        title="Delete Leave Request"
        maxWidth="420px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Are you sure you want to delete this leave request?
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setDeletingLeave(null)}>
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
