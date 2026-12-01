import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { HrExpense, CreateHrExpenseInput, Employee } from '../types/hr.types';
import { hrExpenseFormSchema } from '../schemas/hr.schema';
import { toDateInputValue } from '../utils/formatters';

interface ExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateHrExpenseInput) => Promise<void>;
  expense?: HrExpense | null;
  employees?: Employee[];
  isLoading?: boolean;
}

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  expense,
  employees = [],
  isLoading = false,
}) => {
  const [formData, setFormData] = useState({
    employeeId: '',
    title: '',
    category: '',
    amount: '',
    currency: 'USD',
    expenseDate: '',
    description: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (expense) {
      setFormData({
        employeeId: expense.employeeId || '',
        title: expense.title || '',
        category: expense.category || '',
        amount: String(expense.amount ?? ''),
        currency: expense.currency || 'USD',
        expenseDate: toDateInputValue(expense.expenseDate),
        description: expense.description || '',
      });
    } else {
      setFormData({
        employeeId: '',
        title: '',
        category: '',
        amount: '',
        currency: 'USD',
        expenseDate: new Date().toISOString().slice(0, 10),
        description: '',
      });
    }
    setErrors({});
  }, [expense, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = hrExpenseFormSchema.safeParse({
      ...formData,
      amount: Number(formData.amount),
    });

    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    const payload: CreateHrExpenseInput = {
      employeeId: result.data.employeeId,
      title: result.data.title,
      category: result.data.category,
      amount: result.data.amount,
      currency: result.data.currency,
      expenseDate: new Date(result.data.expenseDate).toISOString(),
      description: result.data.description || null,
    };

    try {
      await onSubmit(payload);
      onClose();
    } catch (err: any) {
      setErrors({
        form: err.response?.data?.message || err.message || 'Failed to save expense claim',
      });
    }
  };

  const selectStyle: React.CSSProperties = {
    padding: '0.65rem 0.9rem',
    backgroundColor: 'var(--bg-secondary)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.95rem',
    outline: 'none',
    width: '100%',
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={expense ? 'Edit Expense Claim' : 'Submit Expense Claim'}
      maxWidth="560px"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {errors.form && (
          <div
            style={{
              padding: '0.75rem',
              backgroundColor: 'var(--danger-light)',
              color: 'var(--danger)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.85rem',
            }}
          >
            {errors.form}
          </div>
        )}

        <div>
          <label
            style={{
              display: 'block',
              fontSize: '0.85rem',
              fontWeight: 500,
              color: 'var(--text-secondary)',
              marginBottom: '0.4rem',
            }}
          >
            Employee *
          </label>
          <select
            style={selectStyle}
            value={formData.employeeId}
            disabled={!!expense}
            onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
            required
          >
            <option value="">Select Employee</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.fullName} ({emp.employeeCode})
              </option>
            ))}
          </select>
          {errors.employeeId && (
            <span style={{ color: 'var(--danger)', fontSize: '0.8rem' }}>{errors.employeeId}</span>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem' }}>
          <Input
            label="Title *"
            placeholder="Client Travel Flight"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            error={errors.title}
            required
          />
          <Input
            label="Category *"
            placeholder="Travel"
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            error={errors.category}
            required
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
          <Input
            label="Amount *"
            type="number"
            min="0.01"
            step="0.01"
            placeholder="250.00"
            value={formData.amount}
            onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
            error={errors.amount}
            required
          />
          <Input
            label="Currency *"
            placeholder="USD"
            value={formData.currency}
            onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
            error={errors.currency}
            required
          />
          <Input
            label="Expense Date *"
            type="date"
            value={formData.expenseDate}
            onChange={(e) => setFormData({ ...formData, expenseDate: e.target.value })}
            error={errors.expenseDate}
            required
          />
        </div>

        <div>
          <label
            style={{
              display: 'block',
              fontSize: '0.85rem',
              fontWeight: 500,
              color: 'var(--text-secondary)',
              marginBottom: '0.4rem',
            }}
          >
            Description
          </label>
          <textarea
            rows={3}
            placeholder="Expense details or receipt reference..."
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            style={{
              ...selectStyle,
              resize: 'vertical',
              fontFamily: 'inherit',
            }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading}>
            {expense ? 'Save Changes' : 'Submit Expense'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
