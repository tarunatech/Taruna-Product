import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { RequirePermission } from '@/components/common/RequirePermission';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { useEmployeeDetail, useEmployees } from '../hooks/useEmployees';
import { useDepartments } from '../hooks/useDepartments';
import { useAttendance } from '../hooks/useAttendance';
import { useLeave } from '../hooks/useLeave';
import { useExpenses } from '../hooks/useExpenses';
import {
  EmployeeStatusBadge,
  EmploymentTypeBadge,
  AttendanceStatusBadge,
  LeaveStatusBadge,
  LeaveTypeBadge,
  HrExpenseStatusBadge,
} from '../components/HrBadges';
import { EmployeeModal } from '../components/EmployeeModal';
import { employeeStatusList } from '../schemas/hr.schema';
import {
  AttendanceRecord,
  LeaveRequest,
  HrExpense,
  EmployeeStatus,
  CreateEmployeeInput,
} from '../types/hr.types';
import { formatHrDate, formatHrTime, formatHrCurrency } from '../utils/formatters';

export const EmployeeDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();

  const canViewAttendance = hasPermission('hr.attendance.view');
  const canViewLeave = hasPermission('hr.leave.view');
  const canViewExpenses = hasPermission('hr.expense.view');
  const canViewDepartments = hasPermission('hr.department.view');

  const { data: employee, isLoading, isError, error } = useEmployeeDetail(id || '');
  const { updateEmployee, updateEmployeeStatus, deleteEmployee, isUpdating, isUpdatingStatus, isDeleting } =
    useEmployees({}, { enabled: false });
  const { data: departmentsData } = useDepartments(
    { page: 1, limit: 100 },
  );

  const { data: attendanceData, isLoading: attendanceLoading } = useAttendance(
    { employeeId: id, page: 1, limit: 10 },
    { enabled: !!id && canViewAttendance }
  );
  const { data: leaveData, isLoading: leaveLoading } = useLeave(
    { employeeId: id, page: 1, limit: 10 },
    { enabled: !!id && canViewLeave }
  );
  const { data: expensesData, isLoading: expensesLoading } = useExpenses(
    { employeeId: id, page: 1, limit: 10 },
    { enabled: !!id && canViewExpenses }
  );

  const [activeTab, setActiveTab] = useState<'profile' | 'attendance' | 'leave' | 'expenses'>('profile');
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  if (isLoading) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading employee profile...
      </div>
    );
  }

  if (isError || !employee) {
    return (
      <Card style={{ padding: '2rem', textAlign: 'center' }}>
        <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Employee Not Found</h3>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
          {(error as any)?.response?.data?.message ||
            (error as any)?.message ||
            'The requested employee does not exist or has been removed.'}
        </p>
        <Button variant="secondary" onClick={() => navigate('/hr/employees')}>
          ← Back to Employees
        </Button>
      </Card>
    );
  }

  const handleSave = async (data: CreateEmployeeInput) => {
    const { employeeCode: _c, joiningDate: _j, status: _s, ...updatePayload } = data;
    await updateEmployee({ id: employee.id, ...updatePayload });
  };

  const handleStatusChange = async (status: EmployeeStatus) => {
    await updateEmployeeStatus({ id: employee.id, status });
  };

  const handleDelete = async () => {
    await deleteEmployee(employee.id);
    navigate('/hr/employees', { replace: true });
  };

  const attendanceColumns: Column<AttendanceRecord>[] = [
    { header: 'Date', render: (a) => formatHrDate(a.date) },
    { header: 'Check In', render: (a) => formatHrTime(a.checkIn) },
    { header: 'Check Out', render: (a) => formatHrTime(a.checkOut) },
    { header: 'Status', render: (a) => <AttendanceStatusBadge status={a.status} /> },
    { header: 'Notes', render: (a) => a.notes || '—' },
  ];

  const leaveColumns: Column<LeaveRequest>[] = [
    { header: 'Type', render: (l) => <LeaveTypeBadge type={l.leaveType} /> },
    { header: 'Start', render: (l) => formatHrDate(l.startDate) },
    { header: 'End', render: (l) => formatHrDate(l.endDate) },
    { header: 'Days', render: (l) => l.totalDays },
    { header: 'Status', render: (l) => <LeaveStatusBadge status={l.status} /> },
  ];

  const expenseColumns: Column<HrExpense>[] = [
    { header: 'Title', render: (ex) => ex.title },
    { header: 'Category', render: (ex) => ex.category },
    { header: 'Date', render: (ex) => formatHrDate(ex.expenseDate) },
    { header: 'Amount', render: (ex) => formatHrCurrency(ex.amount, ex.currency) },
    { header: 'Status', render: (ex) => <HrExpenseStatusBadge status={ex.status} /> },
  ];

  const tabButtonStyle = (active: boolean): React.CSSProperties => ({
    padding: '0.55rem 1rem',
    borderRadius: 'var(--radius-md)',
    border: '1px solid',
    borderColor: active ? 'var(--primary)' : 'var(--border-color)',
    backgroundColor: active ? 'var(--primary)' : 'var(--bg-secondary)',
    color: active ? '#FFFFFF' : 'var(--text-secondary)',
    fontSize: '0.86rem',
    fontWeight: 500,
    cursor: 'pointer',
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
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
          <button
            onClick={() => navigate('/hr/employees')}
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
            ← Back to Employees
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>{employee.fullName}</h1>
            <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              ({employee.employeeCode})
            </span>
            <EmployeeStatusBadge status={employee.status} />
            <EmploymentTypeBadge type={employee.employmentType} />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <RequirePermission permission="hr.employee.edit">
            <select
              value={employee.status}
              disabled={isUpdatingStatus}
              onChange={(e) => handleStatusChange(e.target.value as EmployeeStatus)}
              style={{
                padding: '0.5rem 0.75rem',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.86rem',
              }}
            >
              {employeeStatusList.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </select>
            <Button variant="secondary" onClick={() => setIsEditOpen(true)}>
              Edit Profile
            </Button>
          </RequirePermission>
          <RequirePermission permission="hr.employee.delete">
            <Button variant="danger" onClick={() => setIsDeleteOpen(true)}>
              Delete
            </Button>
          </RequirePermission>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <button style={tabButtonStyle(activeTab === 'profile')} onClick={() => setActiveTab('profile')}>
          Profile & Employment
        </button>
        {canViewAttendance && (
          <button
            style={tabButtonStyle(activeTab === 'attendance')}
            onClick={() => setActiveTab('attendance')}
          >
            Attendance ({attendanceData?.total ?? 0})
          </button>
        )}
        {canViewLeave && (
          <button style={tabButtonStyle(activeTab === 'leave')} onClick={() => setActiveTab('leave')}>
            Leave Requests ({leaveData?.total ?? 0})
          </button>
        )}
        {canViewExpenses && (
          <button
            style={tabButtonStyle(activeTab === 'expenses')}
            onClick={() => setActiveTab('expenses')}
          >
            Expenses ({expensesData?.total ?? 0})
          </button>
        )}
      </div>

      {/* Tab Content */}
      {activeTab === 'profile' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
          <Card style={{ padding: '1.25rem' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '1rem' }}>
              Contact & Personal Info
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.9rem' }}>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Email</div>
                <div>{employee.email}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Phone</div>
                <div>{employee.phone || '—'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Address</div>
                <div>{employee.address || '—'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>City</div>
                <div>{employee.city || '—'}</div>
              </div>
            </div>
          </Card>

          <Card style={{ padding: '1.25rem' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '1rem' }}>
              Employment Details
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.9rem' }}>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Department</div>
                <div>{employee.department?.name || employee.departmentName || 'Unassigned'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Designation</div>
                <div>{employee.designation || '—'}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Joining Date</div>
                <div>{formatHrDate(employee.joiningDate)}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Salary</div>
                <div>{employee.salary != null ? formatHrCurrency(employee.salary) : '—'}</div>
              </div>
              {employee.notes && (
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Notes</div>
                  <div>{employee.notes}</div>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'attendance' && canViewAttendance && (
        <DataTable
          columns={attendanceColumns}
          data={attendanceData?.data || []}
          isLoading={attendanceLoading}
          emptyMessage="No attendance records for this employee."
        />
      )}

      {activeTab === 'leave' && canViewLeave && (
        <DataTable
          columns={leaveColumns}
          data={leaveData?.data || []}
          isLoading={leaveLoading}
          emptyMessage="No leave requests for this employee."
        />
      )}

      {activeTab === 'expenses' && canViewExpenses && (
        <DataTable
          columns={expenseColumns}
          data={expensesData?.data || []}
          isLoading={expensesLoading}
          emptyMessage="No expense claims for this employee."
        />
      )}

      <EmployeeModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        onSubmit={handleSave}
        employee={employee}
        departments={canViewDepartments ? departmentsData?.data || [] : []}
        isLoading={isUpdating}
      />

      <Modal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Delete Employee"
        maxWidth="420px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Are you sure you want to delete{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{employee.fullName}</strong>?
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setIsDeleteOpen(false)}>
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
