import React, { useState } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { useAttendance } from '../hooks/useAttendance';
import { useEmployees } from '../hooks/useEmployees';
import {
  AttendanceRecord,
  AttendanceStatus,
  CreateAttendanceInput,
} from '../types/hr.types';
import { AttendanceStatusBadge } from '../components/HrBadges';
import { AttendanceModal } from '../components/AttendanceModal';
import { attendanceStatusList } from '../schemas/hr.schema';
import { formatHrDate, formatHrTime } from '../utils/formatters';

export const AttendancePage: React.FC = () => {
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | ''>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const { hasPermission } = usePermissions();
  const canViewEmployees = hasPermission('hr.employee.view');

  const {
    data: attendanceData,
    isLoading,
    isError,
    error,
    createAttendance,
    isCreating,
    updateAttendance,
    isUpdating,
    deleteAttendance,
    isDeleting,
  } = useAttendance({
    employeeId: employeeFilter || undefined,
    status: statusFilter || undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    page,
    limit,
  });

  const { data: employeesData } = useEmployees(
    { page: 1, limit: 100 },
    { enabled: canViewEmployees }
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<AttendanceRecord | null>(null);

  const handleSave = async (data: CreateAttendanceInput) => {
    if (editingRecord) {
      await updateAttendance({ id: editingRecord.id, ...data });
    } else {
      await createAttendance(data);
    }
  };

  const handleDelete = async () => {
    if (!deletingRecord) return;
    await deleteAttendance(deletingRecord.id);
    setDeletingRecord(null);
  };

  const columns: Column<AttendanceRecord>[] = [
    {
      header: 'Employee',
      render: (a) =>
        a.employee ? (
          <div>
            <div style={{ fontWeight: 600 }}>
              {a.employee.firstName} {a.employee.lastName}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {a.employee.employeeCode}
            </div>
          </div>
        ) : (
          a.employeeId
        ),
    },
    {
      header: 'Date',
      render: (a) => formatHrDate(a.date),
      width: '130px',
    },
    {
      header: 'Check In',
      render: (a) => formatHrTime(a.checkIn),
      width: '110px',
    },
    {
      header: 'Check Out',
      render: (a) => formatHrTime(a.checkOut),
      width: '110px',
    },
    {
      header: 'Status',
      render: (a) => <AttendanceStatusBadge status={a.status} />,
      width: '120px',
    },
    {
      header: 'Notes',
      render: (a) => a.notes || '—',
    },
    {
      header: 'Actions',
      render: (a) => (
        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
          <RequirePermission permission="hr.attendance.edit">
            <Button
              variant="ghost"
              size="sm"
              title="Edit Attendance"
              onClick={() => {
                setEditingRecord(a);
                setIsModalOpen(true);
              }}
            >
              <Edit2 size={14} />
            </Button>
          </RequirePermission>
          <RequirePermission permission="hr.attendance.delete">
            <Button
              variant="ghost"
              size="sm"
              title="Delete Attendance"
              style={{ color: 'var(--danger)' }}
              onClick={() => setDeletingRecord(a)}
            >
              <Trash2 size={14} />
            </Button>
          </RequirePermission>
        </div>
      ),
      width: '100px',
    },
  ];

  const records = attendanceData?.data || [];
  const total = attendanceData?.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const employees = employeesData?.data || [];

  const inputStyle: React.CSSProperties = {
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
          <h1 style={{ fontSize: '1.65rem', fontWeight: 700 }}>Attendance</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Track employee check-in/check-out logs and attendance statuses.
          </p>
        </div>
        <RequirePermission permission="hr.attendance.create">
          <Button
            onClick={() => {
              setEditingRecord(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} />
            Record Attendance
          </Button>
        </RequirePermission>
      </div>

      {/* Filters */}
      <Card style={{ padding: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {canViewEmployees && (
            <select
              style={inputStyle}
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
            style={inputStyle}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as AttendanceStatus | '');
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {attendanceStatusList.map((s) => (
              <option key={s} value={s}>
                {s.replace('_', ' ')}
              </option>
            ))}
          </select>

          <input
            type="date"
            style={inputStyle}
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            title="Start Date"
          />
          <input
            type="date"
            style={inputStyle}
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            title="End Date"
          />
        </div>
      </Card>

      {isError && (
        <Card style={{ padding: '1rem', borderColor: 'var(--danger)' }}>
          <div style={{ color: 'var(--danger)', fontSize: '0.9rem' }}>
            {(error as any)?.response?.data?.message || (error as any)?.message || 'Failed to load attendance'}
          </div>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={records}
        isLoading={isLoading}
        emptyMessage="No attendance records found."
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
            Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total} records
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

      <AttendanceModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingRecord(null);
        }}
        onSubmit={handleSave}
        record={editingRecord}
        employees={employees}
        isLoading={isCreating || isUpdating}
      />

      <Modal
        isOpen={!!deletingRecord}
        onClose={() => setDeletingRecord(null)}
        title="Delete Attendance Record"
        maxWidth="420px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Are you sure you want to delete this attendance record?
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setDeletingRecord(null)}>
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
