import { sql } from 'drizzle-orm';
import { pgTable, text, timestamp, uuid, check } from 'drizzle-orm/pg-core';

export const userStatusEnum = ['ACTIVE', 'INACTIVE', 'SUSPENDED'] as const;
export type UserStatus = (typeof userStatusEnum)[number];

export const platformRoleEnum = ['PLATFORM_OWNER', 'USER'] as const;
export type PlatformRole = (typeof platformRoleEnum)[number];

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    status: text('status', { enum: userStatusEnum }).default('ACTIVE').notNull(),
    platformRole: text('platform_role', { enum: platformRoleEnum }).default('USER').notNull(),
    emailVerifiedAt: timestamp('email_verified_at'),
    lastLoginAt: timestamp('last_login_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    platformRoleCheck: check(
      'users_platform_role_check',
      sql`${table.platformRole} IN ('PLATFORM_OWNER', 'USER')`
    ),
  })
);

export type UserEntity = typeof users.$inferSelect;
export type NewUserEntity = typeof users.$inferInsert;
