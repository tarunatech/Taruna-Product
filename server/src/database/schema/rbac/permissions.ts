import { pgTable, text, timestamp, uuid, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { roles } from './roles';
import { organizationMemberships } from '../organization/memberships';

export const permissions = pgTable(
  'permissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    key: text('key').notNull().unique(),
    name: text('name').notNull(),
    description: text('description'),
    module: text('module').notNull(),
    resource: text('resource').notNull(),
    action: text('action').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    keyIdx: index('permissions_key_idx').on(table.key),
    moduleIdx: index('permissions_module_idx').on(table.module),
  })
);

export const rolePermissions = pgTable(
  'role_permissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    roleId: uuid('role_id')
      .references(() => roles.id, { onDelete: 'cascade' })
      .notNull(),
    permissionId: uuid('permission_id')
      .references(() => permissions.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    roleIdIdx: index('role_permissions_role_id_idx').on(table.roleId),
    permissionIdIdx: index('role_permissions_permission_id_idx').on(table.permissionId),
    rolePermUniqueIdx: uniqueIndex('role_permissions_role_perm_unique_idx').on(
      table.roleId,
      table.permissionId
    ),
  })
);

export const organizationMembershipRoles = pgTable(
  'organization_membership_roles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    membershipId: uuid('membership_id')
      .references(() => organizationMemberships.id, { onDelete: 'cascade' })
      .notNull(),
    roleId: uuid('role_id')
      .references(() => roles.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    membershipIdIdx: index('org_membership_roles_membership_id_idx').on(table.membershipId),
    roleIdIdx: index('org_membership_roles_role_id_idx').on(table.roleId),
    membershipRoleUniqueIdx: uniqueIndex('org_membership_roles_unique_idx').on(
      table.membershipId,
      table.roleId
    ),
  })
);

export type PermissionEntity = typeof permissions.$inferSelect;
export type NewPermissionEntity = typeof permissions.$inferInsert;

export type RolePermissionEntity = typeof rolePermissions.$inferSelect;
export type NewRolePermissionEntity = typeof rolePermissions.$inferInsert;

export type OrganizationMembershipRoleEntity = typeof organizationMembershipRoles.$inferSelect;
export type NewOrganizationMembershipRoleEntity = typeof organizationMembershipRoles.$inferInsert;
