import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import {
  LeaveRequest,
  LeaveType,
  CreateLeaveInput,
  Employee,
} from '../types/hr.types';
import { leaveFormSchema, leaveTypeList } from '../schemas/hr.schema';
import { toDateInputValue } from '../utils/formatters';

interface LeaveModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateLeaveInput) => Promise<void>;
  leaveRequest?: LeaveRequest | null;
  employees?: Employee[];
  isLoading?: boolean;
}

export const LeaveModal: React.FC<LeaveModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  leaveRequest,
  employees = [],
  isLoading = false,
}) => {
  const [formData, setFormData] = useState({
    employeeId: '',
    leaveType: 'CASUAL' as LeaveType,
    startDate: '',
    endDate: '',
    totalDays: '1',
    reason: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (leaveRequest) {
      setFormData({
        employeeId: leaveRequest.employeeId || '',
        leaveType: leaveRequest.leaveType || 'CASUAL',
        startDate: toDateInputValue(leaveRequest.startDate),
        endDate: toDateInputValue(leaveRequest.endDate),
        totalDays: String(leaveRequest.totalDays ?? 1),
        reason: leaveRequest.reason || '',
      });
    } else {
      const today = new Date().toISOString().slice(0, 10);
      setFormData({
        employeeId: '',
        leaveType: 'CASUAL',
        startDate: today,
        endDate: today,
        totalDays: '1',
        reason: '',
      });
    }
    setErrors({});
  }, [leaveRequest, isOpen]);

  const handleDateChange = (field: 'startDate' | 'endDate', value: string) => {
    const next = { ...formData, [field]: value };
    if (next.startDate && next.endDate) {
      const s = new Date(next.startDate);
      const e = new Date(next.endDate);
      if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && e >= s) {
        const diffDays = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
        next.totalDays = String(diffDays);
      }
    }
    setFormData(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = leaveFormSchema.safeParse({
      ...formData,
      totalDays: Number(formData.totalDays),
    });

    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    const payload: CreateLeaveInput = {
      employeeId: result.data.employeeId,
      leaveType: result.data.leaveType,
      startDate: new Date(result.data.startDate).toISOString(),
      endDate: new Date(result.data.endDate).toISOString(),
      totalDays: result.data.totalDays,
      reason: result.data.reason || null,
    };

    try {
      await onSubmit(payload);
      onClose();
    } catch (err: any) {
      setErrors({
        form: err.response?.data?.message || err.message || 'Failed to save leave request',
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
      title={leaveRequest ? 'Edit Leave Request' : 'Apply for Leave'}
      maxWidth="540px"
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

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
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
              disabled={!!leaveRequest}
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
              Leave Type *
            </label>
            <select
              style={selectStyle}
              value={formData.leaveType}
              onChange={(e) =>
                setFormData({ ...formData, leaveType: e.target.value as LeaveType })
              }
            >
              {leaveTypeList.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
          <Input
            label="Start Date *"
            type="date"
            value={formData.startDate}
            onChange={(e) => handleDateChange('startDate', e.target.value)}
            error={errors.startDate}
            required
          />
          <Input
            label="End Date *"
            type="date"
            value={formData.endDate}
            onChange={(e) => handleDateChange('endDate', e.target.value)}
            error={errors.endDate}
            required
          />
          <Input
            label="Total Days *"
            type="number"
            min="0.5"
            step="0.5"
            value={formData.totalDays}
            onChange={(e) => setFormData({ ...formData, totalDays: e.target.value })}
            error={errors.totalDays}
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
            Reason
          </label>
          <textarea
            rows={3}
            placeholder="Reason for leave request..."
            value={formData.reason}
            onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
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
            {leaveRequest ? 'Save Changes' : 'Submit Leave Request'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
