import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Eye, Edit2, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { useEmployees } from '../hooks/useEmployees';
import { useDepartments } from '../hooks/useDepartments';
import { employeesApi } from '../api/employeesApi';
import {
  Employee,
  EmployeeStatus,
  EmploymentType,
  CreateEmployeeInput,
} from '../types/hr.types';
import { EmployeeStatusBadge, EmploymentTypeBadge } from '../components/HrBadges';
import { EmployeeModal } from '../components/EmployeeModal';
import { employeeStatusList, employmentTypeList } from '../schemas/hr.schema';
import { formatHrDate } from '../utils/formatters';

export const EmployeesPage: React.FC = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<EmployeeStatus | ''>('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [employmentTypeFilter, setEmploymentTypeFilter] = useState<EmploymentType | ''>('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const { hasPermission } = usePermissions();
  const canViewDepartments = hasPermission('hr.department.view');

  const {
    data: employeesData,
    isLoading,
    isError,
    error,
    createEmployee,
    isCreating,
    updateEmployee,
    isUpdating,
    deleteEmployee,
    isDeleting,
  } = useEmployees({
    search: search || undefined,
    status: statusFilter || undefined,
    departmentId: departmentFilter || undefined,
    employmentType: employmentTypeFilter || undefined,
    page,
    limit,
  });

  const { data: departmentsData } = useDepartments(
    { page: 1, limit: 100 },
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [deletingEmployee, setDeletingEmployee] = useState<Employee | null>(null);

  const handleOpenEdit = async (emp: Employee) => {
    try {
      const full = await employeesApi.getById(emp.id);
      setEditingEmployee(full);
    } catch {
      setEditingEmployee(emp);
    }
    setIsModalOpen(true);
  };

  const handleSave = async (data: CreateEmployeeInput) => {
    if (editingEmployee) {
      const { employeeCode: _c, joiningDate: _j, status: _s, ...updatePayload } = data;
      await updateEmployee({ id: editingEmployee.id, ...updatePayload });
    } else {
      await createEmployee(data);
    }
  };

  const handleDelete = async () => {
    if (!deletingEmployee) return;
    await deleteEmployee(deletingEmployee.id);
    setDeletingEmployee(null);
  };

  const columns: Column<Employee>[] = [
    {
      header: 'Code',
      render: (e) => (
        <span
          onClick={() => navigate(`/hr/employees/${e.id}`)}
          style={{ fontWeight: 600, color: 'var(--primary)', cursor: 'pointer' }}
        >
          {e.employeeCode}
        </span>
      ),
      width: '130px',
    },
    {
      header: 'Employee',
      render: (e) => (
        <div>
          <div
            onClick={() => navigate(`/hr/employees/${e.id}`)}
            style={{ fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer' }}
          >
            {e.fullName}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{e.email}</div>
        </div>
      ),
    },
    {
      header: 'Department',
      render: (e) => e.departmentName || e.department?.name || '—',
    },
    {
      header: 'Designation',
      render: (e) => e.designation || '—',
    },
    {
      header: 'Type',
      render: (e) => <EmploymentTypeBadge type={e.employmentType} />,
      width: '120px',
    },
    {
      header: 'Joined',
      render: (e) => formatHrDate(e.joiningDate),
      width: '120px',
    },
    {
      header: 'Status',
      render: (e) => <EmployeeStatusBadge status={e.status} />,
      width: '120px',
    },
    {
      header: 'Actions',
      render: (e) => (
        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
          <Button
            variant="ghost"
            size="sm"
            title="View Employee Profile"
            onClick={() => navigate(`/hr/employees/${e.id}`)}
          >
            <Eye size={14} />
          </Button>
          <RequirePermission permission="hr.employee.edit">
            <Button
              variant="ghost"
              size="sm"
              title="Edit Employee"
              onClick={() => handleOpenEdit(e)}
            >
              <Edit2 size={14} />
            </Button>
          </RequirePermission>
          <RequirePermission permission="hr.employee.delete">
            <Button
              variant="ghost"
              size="sm"
              title="Delete Employee"
              style={{ color: 'var(--danger)' }}
              onClick={() => setDeletingEmployee(e)}
            >
              <Trash2 size={14} />
            </Button>
          </RequirePermission>
        </div>
      ),
      width: '140px',
    },
  ];

  const employees = employeesData?.data || [];
  const total = employeesData?.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const departments = canViewDepartments ? departmentsData?.data || [] : [];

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
          <h1 style={{ fontSize: '1.65rem', fontWeight: 700 }}>Employees</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Manage employee directory, department assignments, and employment statuses.
          </p>
        </div>
        <RequirePermission permission="hr.employee.create">
          <Button
            onClick={() => {
              setEditingEmployee(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} />
            Add Employee
          </Button>
        </RequirePermission>
      </div>

      {/* Filters */}
      <Card style={{ padding: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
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
              placeholder="Search by name, email, or employee code..."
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

          <select
            style={selectStyle}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as EmployeeStatus | '');
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {employeeStatusList.map((s) => (
              <option key={s} value={s}>
                {s.replace('_', ' ')}
              </option>
            ))}
          </select>

          <select
            style={selectStyle}
            value={employmentTypeFilter}
            onChange={(e) => {
              setEmploymentTypeFilter(e.target.value as EmploymentType | '');
              setPage(1);
            }}
          >
            <option value="">All Types</option>
            {employmentTypeList.map((t) => (
              <option key={t} value={t}>
                {t.replace('_', ' ')}
              </option>
            ))}
          </select>

          {canViewDepartments && (
            <select
              style={selectStyle}
              value={departmentFilter}
              onChange={(e) => {
                setDepartmentFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </Card>

      {isError && (
        <Card style={{ padding: '1rem', borderColor: 'var(--danger)' }}>
          <div style={{ color: 'var(--danger)', fontSize: '0.9rem' }}>
            {(error as any)?.response?.data?.message || (error as any)?.message || 'Failed to load employees'}
          </div>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={employees}
        isLoading={isLoading}
        emptyMessage="No employees found."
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
            Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total} employees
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

      <EmployeeModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingEmployee(null);
        }}
        onSubmit={handleSave}
        employee={editingEmployee}
        departments={departments}
        isLoading={isCreating || isUpdating}
      />

      <Modal
        isOpen={!!deletingEmployee}
        onClose={() => setDeletingEmployee(null)}
        title="Delete Employee"
        maxWidth="420px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Are you sure you want to delete{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{deletingEmployee?.fullName}</strong>?
            Related attendance, leave, and expense records will also be removed.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setDeletingEmployee(null)}>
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
