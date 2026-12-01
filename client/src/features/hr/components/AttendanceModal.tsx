import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import {
  AttendanceRecord,
  AttendanceStatus,
  CreateAttendanceInput,
  Employee,
} from '../types/hr.types';
import { attendanceFormSchema, attendanceStatusList } from '../schemas/hr.schema';
import { toDateInputValue, toDateTimeLocalValue } from '../utils/formatters';

interface AttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateAttendanceInput) => Promise<void>;
  record?: AttendanceRecord | null;
  employees?: Employee[];
  isLoading?: boolean;
}

export const AttendanceModal: React.FC<AttendanceModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  record,
  employees = [],
  isLoading = false,
}) => {
  const [formData, setFormData] = useState({
    employeeId: '',
    date: '',
    checkIn: '',
    checkOut: '',
    status: 'PRESENT' as AttendanceStatus,
    notes: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (record) {
      setFormData({
        employeeId: record.employeeId || '',
        date: toDateInputValue(record.date),
        checkIn: toDateTimeLocalValue(record.checkIn),
        checkOut: toDateTimeLocalValue(record.checkOut),
        status: record.status || 'PRESENT',
        notes: record.notes || '',
      });
    } else {
      setFormData({
        employeeId: '',
        date: new Date().toISOString().slice(0, 10),
        checkIn: '',
        checkOut: '',
        status: 'PRESENT',
        notes: '',
      });
    }
    setErrors({});
  }, [record, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = attendanceFormSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    const payload: CreateAttendanceInput = {
      employeeId: result.data.employeeId,
      date: new Date(result.data.date).toISOString(),
      checkIn: result.data.checkIn ? new Date(result.data.checkIn).toISOString() : null,
      checkOut: result.data.checkOut ? new Date(result.data.checkOut).toISOString() : null,
      status: result.data.status,
      notes: result.data.notes || null,
    };

    try {
      await onSubmit(payload);
      onClose();
    } catch (err: any) {
      setErrors({
        form: err.response?.data?.message || err.message || 'Failed to save attendance record',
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
      title={record ? 'Edit Attendance Record' : 'Record Attendance'}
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

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <Input
            label="Date *"
            type="date"
            value={formData.date}
            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
            error={errors.date}
            required
          />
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
              Status *
            </label>
            <select
              style={selectStyle}
              value={formData.status}
              onChange={(e) =>
                setFormData({ ...formData, status: e.target.value as AttendanceStatus })
              }
            >
              {attendanceStatusList.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <Input
            label="Check In"
            type="datetime-local"
            value={formData.checkIn}
            onChange={(e) => setFormData({ ...formData, checkIn: e.target.value })}
            error={errors.checkIn}
          />
          <Input
            label="Check Out"
            type="datetime-local"
            value={formData.checkOut}
            onChange={(e) => setFormData({ ...formData, checkOut: e.target.value })}
            error={errors.checkOut}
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
            Notes
          </label>
          <textarea
            rows={2}
            placeholder="Optional attendance notes or correction reason..."
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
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
            {record ? 'Save Changes' : 'Record Attendance'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
