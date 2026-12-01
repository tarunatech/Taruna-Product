import React from 'react';
import { Badge } from '@/components/ui/Badge';
import type {
  EmployeeStatus,
  EmploymentType,
  AttendanceStatus,
  LeaveStatus,
  LeaveType,
  HrExpenseStatus,
} from '../types/hr.types';

export const EmployeeStatusBadge: React.FC<{ status: EmployeeStatus }> = ({ status }) => {
  switch (status) {
    case 'ACTIVE':
      return <Badge variant="success">Active</Badge>;
    case 'ON_LEAVE':
      return <Badge variant="warning">On Leave</Badge>;
    case 'INACTIVE':
      return <Badge variant="neutral">Inactive</Badge>;
    case 'TERMINATED':
      return <Badge variant="danger">Terminated</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
};

export const EmploymentTypeBadge: React.FC<{ type: EmploymentType }> = ({ type }) => {
  const labels: Record<EmploymentType, string> = {
    FULL_TIME: 'Full Time',
    PART_TIME: 'Part Time',
    CONTRACT: 'Contract',
    INTERN: 'Intern',
  };
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '0.2rem 0.55rem',
        borderRadius: '6px',
        fontSize: '0.75rem',
        fontWeight: 500,
        backgroundColor: 'var(--bg-card)',
        color: 'var(--text-secondary)',
        border: '1px solid var(--border-color)',
      }}
    >
      {labels[type] || type}
    </span>
  );
};

export const AttendanceStatusBadge: React.FC<{ status: AttendanceStatus }> = ({ status }) => {
  switch (status) {
    case 'PRESENT':
      return <Badge variant="success">Present</Badge>;
    case 'HALF_DAY':
      return <Badge variant="primary">Half Day</Badge>;
    case 'LATE':
      return <Badge variant="warning">Late</Badge>;
    case 'ABSENT':
      return <Badge variant="danger">Absent</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
};

export const LeaveStatusBadge: React.FC<{ status: LeaveStatus }> = ({ status }) => {
  switch (status) {
    case 'APPROVED':
      return <Badge variant="success">Approved</Badge>;
    case 'PENDING':
      return <Badge variant="warning">Pending</Badge>;
    case 'REJECTED':
      return <Badge variant="danger">Rejected</Badge>;
    case 'CANCELLED':
      return <Badge variant="neutral">Cancelled</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
};

export const LeaveTypeBadge: React.FC<{ type: LeaveType }> = ({ type }) => {
  const labels: Record<LeaveType, string> = {
    CASUAL: 'Casual',
    SICK: 'Sick',
    ANNUAL: 'Annual',
    UNPAID: 'Unpaid',
    MATERNITY: 'Maternity',
    PATERNITY: 'Paternity',
  };
  return <Badge variant="primary">{labels[type] || type}</Badge>;
};

export const HrExpenseStatusBadge: React.FC<{ status: HrExpenseStatus }> = ({ status }) => {
  switch (status) {
    case 'PAID':
      return <Badge variant="success">Paid</Badge>;
    case 'APPROVED':
      return <Badge variant="primary">Approved</Badge>;
    case 'SUBMITTED':
      return <Badge variant="warning">Submitted</Badge>;
    case 'REJECTED':
      return <Badge variant="danger">Rejected</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
};
