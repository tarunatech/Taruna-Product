import { pgTable, text, timestamp, numeric, uuid, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { departments } from './departments';

export const employmentTypeEnum = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN'] as const;
export type EmploymentType = (typeof employmentTypeEnum)[number];

export const employeeStatusEnum = ['ACTIVE', 'INACTIVE', 'ON_LEAVE', 'TERMINATED'] as const;
export type EmployeeStatus = (typeof employeeStatusEnum)[number];

export const employees = pgTable(
  'employees',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    employeeCode: text('employee_code').notNull(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    email: text('email').notNull(),
    phone: text('phone'),
    departmentId: uuid('department_id').references(() => departments.id, { onDelete: 'set null' }),
    designation: text('designation'),
    employmentType: text('employment_type', { enum: employmentTypeEnum }).default('FULL_TIME').notNull(),
    joiningDate: timestamp('joining_date'),
    salary: numeric('salary', { precision: 12, scale: 2 }),
    status: text('status', { enum: employeeStatusEnum }).default('ACTIVE').notNull(),
    address: text('address'),
    city: text('city'),
    notes: text('notes'),
    createdById: uuid('created_by_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgIdIdx: index('employees_org_id_idx').on(table.organizationId),
    orgEmployeeCodeUniqueIdx: uniqueIndex('employees_org_employee_code_unique_idx').on(
      table.organizationId,
      table.employeeCode
    ),
    orgEmailUniqueIdx: uniqueIndex('employees_org_email_unique_idx').on(
      table.organizationId,
      table.email
    ),
  })
);

export type EmployeeEntity = typeof employees.$inferSelect;
export type NewEmployeeEntity = typeof employees.$inferInsert;
