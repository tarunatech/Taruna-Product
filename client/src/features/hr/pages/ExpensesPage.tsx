import React, { useState } from 'react';
import { Plus, Check, X, DollarSign, Edit2, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { usePermissions } from '@/features/auth/hooks/usePermissions';
import { useExpenses } from '../hooks/useExpenses';
import { useEmployees } from '../hooks/useEmployees';
import {
  HrExpense,
  HrExpenseStatus,
  CreateHrExpenseInput,
} from '../types/hr.types';
import { HrExpenseStatusBadge } from '../components/HrBadges';
import { ExpenseModal } from '../components/ExpenseModal';
import { hrExpenseStatusList } from '../schemas/hr.schema';
import { formatHrDate, formatHrCurrency } from '../utils/formatters';

export const ExpensesPage: React.FC = () => {
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<HrExpenseStatus | ''>('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const { hasPermission } = usePermissions();
  const canViewEmployees = hasPermission('hr.employee.view');

  const {
    data: expensesData,
    isLoading,
    isError,
    error,
    createExpense,
    isCreating,
    updateExpense,
    isUpdating,
    updateExpenseStatus,
    isUpdatingStatus,
    deleteExpense,
    isDeleting,
  } = useExpenses({
    employeeId: employeeFilter || undefined,
    status: statusFilter || undefined,
    category: categoryFilter || undefined,
    page,
    limit,
  });

  const { data: employeesData } = useEmployees(
    { page: 1, limit: 100 },
    { enabled: canViewEmployees }
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<HrExpense | null>(null);
  const [deletingExpense, setDeletingExpense] = useState<HrExpense | null>(null);

  const handleSave = async (data: CreateHrExpenseInput) => {
    if (editingExpense) {
      const { employeeId: _e, ...updatePayload } = data;
      await updateExpense({ id: editingExpense.id, ...updatePayload });
    } else {
      await createExpense(data);
    }
  };

  const handleStatusChange = async (id: string, status: HrExpenseStatus) => {
    await updateExpenseStatus({ id, status });
  };

  const handleDelete = async () => {
    if (!deletingExpense) return;
    await deleteExpense(deletingExpense.id);
    setDeletingExpense(null);
  };

  const columns: Column<HrExpense>[] = [
    {
      header: 'Title',
      render: (ex) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{ex.title}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{ex.category}</div>
        </div>
      ),
    },
    {
      header: 'Employee',
      render: (ex) =>
        ex.employee ? (
          <div>
            <div style={{ fontWeight: 500 }}>
              {ex.employee.firstName} {ex.employee.lastName}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {ex.employee.employeeCode}
            </div>
          </div>
        ) : (
          ex.employeeId
        ),
    },
    {
      header: 'Date',
      render: (ex) => formatHrDate(ex.expenseDate),
      width: '125px',
    },
    {
      header: 'Amount',
      render: (ex) => (
        <span style={{ fontWeight: 600 }}>{formatHrCurrency(ex.amount, ex.currency)}</span>
      ),
      width: '130px',
    },
    {
      header: 'Status',
      render: (ex) => <HrExpenseStatusBadge status={ex.status} />,
      width: '120px',
    },
    {
      header: 'Actions',
      render: (ex) => (
        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
          {ex.status === 'SUBMITTED' && (
            <RequirePermission permission="hr.expense.approve">
              <Button
                variant="ghost"
                size="sm"
                title="Approve Expense"
                disabled={isUpdatingStatus}
                style={{ color: 'var(--success)' }}
                onClick={() => handleStatusChange(ex.id, 'APPROVED')}
              >
                <Check size={14} />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                title="Reject Expense"
                disabled={isUpdatingStatus}
                style={{ color: 'var(--danger)' }}
                onClick={() => handleStatusChange(ex.id, 'REJECTED')}
              >
                <X size={14} />
              </Button>
            </RequirePermission>
          )}
          {ex.status === 'APPROVED' && (
            <RequirePermission permission="hr.expense.approve">
              <Button
                variant="ghost"
                size="sm"
                title="Mark Paid"
                disabled={isUpdatingStatus}
                style={{ color: 'var(--primary)' }}
                onClick={() => handleStatusChange(ex.id, 'PAID')}
              >
                <DollarSign size={14} />
              </Button>
            </RequirePermission>
          )}
          <RequirePermission permission="hr.expense.create">
            <Button
              variant="ghost"
              size="sm"
              title="Edit Expense"
              onClick={() => {
                setEditingExpense(ex);
                setIsModalOpen(true);
              }}
            >
              <Edit2 size={14} />
            </Button>
          </RequirePermission>
          <RequirePermission permission="hr.expense.delete">
            <Button
              variant="ghost"
              size="sm"
              title="Delete Expense"
              style={{ color: 'var(--danger)' }}
              onClick={() => setDeletingExpense(ex)}
            >
              <Trash2 size={14} />
            </Button>
          </RequirePermission>
        </div>
      ),
      width: '170px',
    },
  ];

  const expenses = expensesData?.data || [];
  const total = expensesData?.total || 0;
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
          <h1 style={{ fontSize: '1.65rem', fontWeight: 700 }}>HR Expenses</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Manage employee expense claims, approvals, and reimbursements.
          </p>
        </div>
        <RequirePermission permission="hr.expense.create">
          <Button
            onClick={() => {
              setEditingExpense(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} />
            Submit Expense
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

          <input
            type="text"
            placeholder="Filter by category..."
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            style={inputStyle}
          />

          <select
            style={inputStyle}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as HrExpenseStatus | '');
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {hrExpenseStatusList.map((s) => (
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
            {(error as any)?.response?.data?.message || (error as any)?.message || 'Failed to load expenses'}
          </div>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={expenses}
        isLoading={isLoading}
        emptyMessage="No expense claims found."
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
            Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total} claims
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

      <ExpenseModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingExpense(null);
        }}
        onSubmit={handleSave}
        expense={editingExpense}
        employees={employees}
        isLoading={isCreating || isUpdating}
      />

      <Modal
        isOpen={!!deletingExpense}
        onClose={() => setDeletingExpense(null)}
        title="Delete Expense Claim"
        maxWidth="420px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Are you sure you want to delete{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{deletingExpense?.title}</strong>?
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button variant="secondary" onClick={() => setDeletingExpense(null)}>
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
