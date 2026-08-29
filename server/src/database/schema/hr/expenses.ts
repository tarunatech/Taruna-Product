import { pgTable, text, timestamp, numeric, uuid, index } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { employees } from './employees';

export const hrExpenseStatusEnum = ['SUBMITTED', 'APPROVED', 'REJECTED', 'PAID'] as const;

export const hrExpenses = pgTable(
  'hr_expenses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    employeeId: uuid('employee_id')
      .references(() => employees.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    category: text('category').notNull(),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    currency: text('currency').default('USD').notNull(),
    expenseDate: timestamp('expense_date').notNull(),
    description: text('description'),
    status: text('status', { enum: hrExpenseStatusEnum }).default('SUBMITTED').notNull(),
    approvedById: uuid('approved_by_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('hr_expenses_org_id_idx').on(table.organizationId),
    empIdIdx: index('hr_expenses_emp_id_idx').on(table.employeeId),
  })
);

export type HrExpenseEntity = typeof hrExpenses.$inferSelect;
export type NewHrExpenseEntity = typeof hrExpenses.$inferInsert;
