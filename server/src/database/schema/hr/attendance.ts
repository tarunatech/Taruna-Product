import { pgTable, text, timestamp, uuid, index } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { employees } from './employees';

export const attendanceStatusEnum = ['PRESENT', 'ABSENT', 'HALF_DAY', 'LATE'] as const;

export const attendance = pgTable(
  'attendance',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    employeeId: uuid('employee_id')
      .references(() => employees.id, { onDelete: 'cascade' })
      .notNull(),
    date: timestamp('date').notNull(),
    checkIn: timestamp('check_in'),
    checkOut: timestamp('check_out'),
    status: text('status', { enum: attendanceStatusEnum }).default('PRESENT').notNull(),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('attendance_org_id_idx').on(table.organizationId),
    empIdIdx: index('attendance_emp_id_idx').on(table.employeeId),
  })
);

export type AttendanceEntity = typeof attendance.$inferSelect;
export type NewAttendanceEntity = typeof attendance.$inferInsert;
