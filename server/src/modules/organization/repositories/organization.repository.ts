import { eq, and } from 'drizzle-orm';
import { db } from '../../../database/db';
import {
  organizations,
  OrganizationEntity,
  NewOrganizationEntity,
} from '../../../database/schema/organizations';
import {
  organizationMemberships,
  OrganizationMembershipEntity,
  NewOrganizationMembershipEntity,
} from '../../../database/schema/memberships';
import { roles } from '../../../database/schema/roles';
import {
  permissions,
  rolePermissions,
  organizationMembershipRoles,
} from '../../../database/schema/permissions';
import { UserOrganizationDto } from '../dto/organization.dto';
import { PermissionRegistry } from '../../../platform/rbac/permissionRegistry';

export class OrganizationRepository {
  async findById(id: string): Promise<OrganizationEntity | undefined> {
    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, id))
      .limit(1);
    return org;
  }

  async findBySlug(slug: string): Promise<OrganizationEntity | undefined> {
    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.slug, slug.toLowerCase()))
      .limit(1);
    return org;
  }

  async findMembership(
    organizationId: string,
    userId: string
  ): Promise<OrganizationMembershipEntity | undefined> {
    const [membership] = await db
      .select()
      .from(organizationMemberships)
      .where(
        and(
          eq(organizationMemberships.organizationId, organizationId),
          eq(organizationMemberships.userId, userId)
        )
      )
      .limit(1);
    return membership;
  }

  async createWithMembership(
    orgData: NewOrganizationEntity,
    userId: string
  ): Promise<{ organization: OrganizationEntity; membership: OrganizationMembershipEntity }> {
    // Ensure standard permissions exist in DB
    await PermissionRegistry.syncToDatabase();

    return await db.transaction(async (tx) => {
      // 1. Create Organization
      const [createdOrg] = await tx
        .insert(organizations)
        .values({
          ...orgData,
          slug: orgData.slug.toLowerCase(),
        })
        .returning();

      // 2. Create System Roles for the Organization
      const [ownerRole] = await tx
        .insert(roles)
        .values({
          organizationId: createdOrg.id,
          name: 'Owner',
          slug: 'owner',
          description: 'Full administrative access and organization management',
          isSystem: true,
        })
        .returning();

      const [adminRole] = await tx
        .insert(roles)
        .values({
          organizationId: createdOrg.id,
          name: 'Admin',
          slug: 'admin',
          description: 'Broad operational access and member management',
          isSystem: true,
        })
        .returning();

      const [memberRole] = await tx
        .insert(roles)
        .values({
          organizationId: createdOrg.id,
          name: 'Member',
          slug: 'member',
          description: 'Standard member access',
          isSystem: true,
        })
        .returning();

      // 3. Attach all available permissions to the Owner role
      const allPerms = await tx.select().from(permissions);
      if (allPerms.length > 0) {
        await tx.insert(rolePermissions).values(
          allPerms.map((p) => ({
            roleId: ownerRole.id,
            permissionId: p.id,
          }))
        );

        // Attach operational permissions to Admin role
        const adminPerms = allPerms.filter((p) => !p.key.includes('.delete'));
        if (adminPerms.length > 0) {
          await tx.insert(rolePermissions).values(
            adminPerms.map((p) => ({
              roleId: adminRole.id,
              permissionId: p.id,
            }))
          );
        }

        // Attach view permissions to Member role
        const memberPerms = allPerms.filter((p) => p.key.endsWith('.view'));
        if (memberPerms.length > 0) {
          await tx.insert(rolePermissions).values(
            memberPerms.map((p) => ({
              roleId: memberRole.id,
              permissionId: p.id,
            }))
          );
        }
      }

      // 4. Create Creator's Active Membership
      const [membership] = await tx
        .insert(organizationMemberships)
        .values({
          organizationId: createdOrg.id,
          userId,
          status: 'ACTIVE',
          joinedAt: new Date(),
        })
        .returning();

      // 5. Assign OWNER Role to the Creator
      await tx.insert(organizationMembershipRoles).values({
        membershipId: membership.id,
        roleId: ownerRole.id,
      });

      return {
        organization: createdOrg,
        membership,
      };
    });
  }

  async findUserOrganizations(userId: string): Promise<UserOrganizationDto[]> {
    const results = await db
      .select({
        id: organizations.id,
        name: organizations.name,
        slug: organizations.slug,
        currency: organizations.currency,
        timezone: organizations.timezone,
        status: organizations.status,
        createdAt: organizations.createdAt,
        updatedAt: organizations.updatedAt,
        membershipStatus: organizationMemberships.status,
        joinedAt: organizationMemberships.joinedAt,
      })
      .from(organizationMemberships)
      .innerJoin(organizations, eq(organizationMemberships.organizationId, organizations.id))
      .where(
        and(
          eq(organizationMemberships.userId, userId),
          eq(organizationMemberships.status, 'ACTIVE'),
          eq(organizations.status, 'ACTIVE')
        )
      );

    return results;
  }
}
