import { eq, and, inArray, count, sql } from 'drizzle-orm';
import { db } from '../../../database/db';
import { roles, RoleEntity, NewRoleEntity } from '../../../database/schema';
import {
  permissions,
  rolePermissions,
  organizationMembershipRoles,
  PermissionEntity,
} from '../../../database/schema';
import { organizationMemberships } from '../../../database/schema';
import { users } from '../../../database/schema';
import { MemberRoleSummaryDto } from '../dto/rbac.dto';

export class RbacRepository {
  // ----------------------------------------------------
  // ROLES
  // ----------------------------------------------------
  async createRole(data: NewRoleEntity, tx: any = db): Promise<RoleEntity> {
    const [createdRole] = await tx
      .insert(roles)
      .values({
        ...data,
        slug: data.slug.toLowerCase().trim(),
      })
      .returning();
    return createdRole;
  }

  async findRoleById(id: string, organizationId: string): Promise<RoleEntity | undefined> {
    const [role] = await db
      .select()
      .from(roles)
      .where(and(eq(roles.id, id), eq(roles.organizationId, organizationId)))
      .limit(1);
    return role;
  }

  async findRoleBySlug(slug: string, organizationId: string): Promise<RoleEntity | undefined> {
    const [role] = await db
      .select()
      .from(roles)
      .where(and(eq(roles.slug, slug.toLowerCase().trim()), eq(roles.organizationId, organizationId)))
      .limit(1);
    return role;
  }

  async listRolesByOrganization(organizationId: string): Promise<RoleEntity[]> {
    return db
      .select()
      .from(roles)
      .where(eq(roles.organizationId, organizationId))
      .orderBy(roles.isSystem, roles.name);
  }

  async updateRole(
    id: string,
    organizationId: string,
    data: Partial<NewRoleEntity>
  ): Promise<RoleEntity | undefined> {
    const [updated] = await db
      .update(roles)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(and(eq(roles.id, id), eq(roles.organizationId, organizationId)))
      .returning();
    return updated;
  }

  async deleteRole(id: string, organizationId: string): Promise<void> {
    await db
      .delete(roles)
      .where(and(eq(roles.id, id), eq(roles.organizationId, organizationId)));
  }

  async countAssignedMembers(roleId: string): Promise<number> {
    const [res] = await db
      .select({ count: count() })
      .from(organizationMembershipRoles)
      .where(eq(organizationMembershipRoles.roleId, roleId));
    return Number(res?.count || 0);
  }

  // ----------------------------------------------------
  // PERMISSIONS
  // ----------------------------------------------------
  async listAllPermissions(): Promise<PermissionEntity[]> {
    return db
      .select()
      .from(permissions)
      .orderBy(permissions.module, permissions.key);
  }

  async findPermissionsByKeys(keys: string[]): Promise<PermissionEntity[]> {
    if (!keys || keys.length === 0) return [];
    return db
      .select()
      .from(permissions)
      .where(inArray(permissions.key, keys));
  }

  async getRolePermissionKeys(roleId: string): Promise<string[]> {
    const rows = await db
      .select({ key: permissions.key })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(eq(rolePermissions.roleId, roleId));

    return rows.map((r) => r.key);
  }

  async setRolePermissions(
    roleId: string,
    permissionIds: string[],
    tx: any = db
  ): Promise<void> {
    // Atomically replace permissions for role
    await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));

    if (permissionIds.length > 0) {
      await tx.insert(rolePermissions).values(
        permissionIds.map((pId) => ({
          roleId,
          permissionId: pId,
        }))
      );
    }
  }

  // ----------------------------------------------------
  // MEMBERSHIP ROLES & ASSIGNMENTS
  // ----------------------------------------------------
  async findMembershipById(
    membershipId: string,
    organizationId: string
  ) {
    const [membership] = await db
      .select({
        id: organizationMemberships.id,
        organizationId: organizationMemberships.organizationId,
        userId: organizationMemberships.userId,
        status: organizationMemberships.status,
        joinedAt: organizationMemberships.joinedAt,
        userEmail: users.email,
        userFirstName: users.firstName,
        userLastName: users.lastName,
      })
      .from(organizationMemberships)
      .innerJoin(users, eq(organizationMemberships.userId, users.id))
      .where(
        and(
          eq(organizationMemberships.id, membershipId),
          eq(organizationMemberships.organizationId, organizationId)
        )
      )
      .limit(1);

    return membership;
  }

  async listOrganizationMembers(organizationId: string) {
    return db
      .select({
        id: organizationMemberships.id,
        organizationId: organizationMemberships.organizationId,
        userId: organizationMemberships.userId,
        status: organizationMemberships.status,
        joinedAt: organizationMemberships.joinedAt,
        userEmail: users.email,
        userFirstName: users.firstName,
        userLastName: users.lastName,
      })
      .from(organizationMemberships)
      .innerJoin(users, eq(organizationMemberships.userId, users.id))
      .where(eq(organizationMemberships.organizationId, organizationId))
      .orderBy(organizationMemberships.joinedAt);
  }

  async getMemberRoleSummaries(membershipId: string): Promise<MemberRoleSummaryDto[]> {
    const rows = await db
      .select({
        id: roles.id,
        name: roles.name,
        slug: roles.slug,
        isSystem: roles.isSystem,
      })
      .from(organizationMembershipRoles)
      .innerJoin(roles, eq(organizationMembershipRoles.roleId, roles.id))
      .where(eq(organizationMembershipRoles.membershipId, membershipId));

    return rows;
  }

  async assignRoleToMember(
    membershipId: string,
    roleId: string,
    tx: any = db
  ): Promise<void> {
    await tx
      .insert(organizationMembershipRoles)
      .values({
        membershipId,
        roleId,
      })
      .onConflictDoNothing();
  }

  async removeRoleFromMember(
    membershipId: string,
    roleId: string,
    tx: any = db
  ): Promise<void> {
    await tx
      .delete(organizationMembershipRoles)
      .where(
        and(
          eq(organizationMembershipRoles.membershipId, membershipId),
          eq(organizationMembershipRoles.roleId, roleId)
        )
      );
  }

  async countActiveOwners(organizationId: string): Promise<number> {
    const [res] = await db
      .select({ count: count() })
      .from(organizationMembershipRoles)
      .innerJoin(
        organizationMemberships,
        eq(organizationMembershipRoles.membershipId, organizationMemberships.id)
      )
      .innerJoin(roles, eq(organizationMembershipRoles.roleId, roles.id))
      .where(
        and(
          eq(organizationMemberships.organizationId, organizationId),
          eq(organizationMemberships.status, 'ACTIVE'),
          eq(roles.organizationId, organizationId),
          eq(roles.slug, 'owner')
        )
      );

    return Number(res?.count || 0);
  }

  async getEffectivePermissions(userId: string, organizationId: string): Promise<string[]> {
    const rows = await db
      .selectDistinct({ key: permissions.key })
      .from(organizationMemberships)
      .innerJoin(
        organizationMembershipRoles,
        eq(organizationMemberships.id, organizationMembershipRoles.membershipId)
      )
      .innerJoin(roles, eq(organizationMembershipRoles.roleId, roles.id))
      .innerJoin(rolePermissions, eq(roles.id, rolePermissions.roleId))
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(
        and(
          eq(organizationMemberships.userId, userId),
          eq(organizationMemberships.organizationId, organizationId),
          eq(organizationMemberships.status, 'ACTIVE'),
          eq(roles.organizationId, organizationId)
        )
      );

    return rows.map((r) => r.key);
  }

  async getUserRoles(
    userId: string,
    organizationId: string
  ): Promise<{ id: string; name: string; slug: string; isSystem: boolean }[]> {
    return db
      .select({
        id: roles.id,
        name: roles.name,
        slug: roles.slug,
        isSystem: roles.isSystem,
      })
      .from(organizationMemberships)
      .innerJoin(
        organizationMembershipRoles,
        eq(organizationMemberships.id, organizationMembershipRoles.membershipId)
      )
      .innerJoin(roles, eq(organizationMembershipRoles.roleId, roles.id))
      .where(
        and(
          eq(organizationMemberships.userId, userId),
          eq(organizationMemberships.organizationId, organizationId),
          eq(organizationMemberships.status, 'ACTIVE'),
          eq(roles.organizationId, organizationId)
        )
      );
  }

  async getUserRoleNames(userId: string, organizationId: string): Promise<string[]> {
    const rows = await this.getUserRoles(userId, organizationId);
    return rows.map((r) => r.name);
  }
}
