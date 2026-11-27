import { pgTable, text, timestamp, numeric, uuid, index } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { employees } from './employees';

export const leaveStatusEnum = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] as const;
export const leaveTypeEnum = ['CASUAL', 'SICK', 'ANNUAL', 'UNPAID', 'MATERNITY', 'PATERNITY'] as const;

export const leaveRequests = pgTable(
  'leave_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    employeeId: uuid('employee_id')
      .references(() => employees.id, { onDelete: 'cascade' })
      .notNull(),
    leaveType: text('leave_type', { enum: leaveTypeEnum }).notNull(),
    startDate: timestamp('start_date').notNull(),
    endDate: timestamp('end_date').notNull(),
    totalDays: numeric('total_days', { precision: 5, scale: 1 }).notNull(),
    reason: text('reason'),
    status: text('status', { enum: leaveStatusEnum }).default('PENDING').notNull(),
    approvedById: uuid('approved_by_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('leave_requests_org_id_idx').on(table.organizationId),
    empIdIdx: index('leave_requests_emp_id_idx').on(table.employeeId),
  })
);

export type LeaveRequestEntity = typeof leaveRequests.$inferSelect;
export type NewLeaveRequestEntity = typeof leaveRequests.$inferInsert;
