import { eq, and, or, exists, sql } from 'drizzle-orm';
import { db } from '../../../database/db';
import {
  organizations,
  OrganizationEntity,
  NewOrganizationEntity,
} from '../../../database/schema';
import {
  organizationMemberships,
  OrganizationMembershipEntity,
  NewOrganizationMembershipEntity,
} from '../../../database/schema';
import { organizationMembershipRoles, roles } from '../../../database/schema';
import {
  DiscoverableUserOrganizationDto,
  UserOrganizationDto,
} from '../dto/organization.dto';
import { PermissionRegistry } from '../../../platform/rbac/permissionRegistry';
import {
  ensureOrganizationSystemRoles,
  SYSTEM_ROLE_SLUGS,
} from '../../../platform/rbac/systemRoles';
import {
  provisionOrganizationTrialSubscription,
  ProvisionTrialOptions,
} from '../../../platform/subscriptions/subscriptionProvisioning.service';

export class OrganizationRepository {
  constructor(
    private provisionTrialSubscription: typeof provisionOrganizationTrialSubscription = provisionOrganizationTrialSubscription
  ) {}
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
    userId: string,
    provisionOptions?: ProvisionTrialOptions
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

      // 2. Provision System Roles (Owner, Admin, Member) & least-privilege default permissions
      const systemRoles = await ensureOrganizationSystemRoles(createdOrg.id, tx);
      const ownerRole = systemRoles[SYSTEM_ROLE_SLUGS.OWNER];

      // 3. Create Creator's Active Membership
      const [membership] = await tx
        .insert(organizationMemberships)
        .values({
          organizationId: createdOrg.id,
          userId,
          status: 'ACTIVE',
          joinedAt: new Date(),
        })
        .returning();

      // 4. Assign OWNER Role to the Creator
      await tx.insert(organizationMembershipRoles).values({
        membershipId: membership.id,
        roleId: ownerRole.id,
      });

      // 5. Provision FREE_TRIAL subscription, all 7 entitlement rows, and atomic audit logs
      await this.provisionTrialSubscription(createdOrg.id, userId, tx, provisionOptions);

      return {
        organization: createdOrg,
        membership,
      };
    });
  }

  async findUserOrganizations(userId: string): Promise<UserOrganizationDto[]>;
  async findUserOrganizations(
    userId: string,
    options: { includeSuspendedOwnerOrgs?: boolean }
  ): Promise<DiscoverableUserOrganizationDto[]>;
  async findUserOrganizations(
    userId: string,
    options: { includeSuspendedOwnerOrgs?: boolean } = {}
  ): Promise<DiscoverableUserOrganizationDto[]> {
    const includeSuspendedOwnerOrgs = options.includeSuspendedOwnerOrgs === true;

    const ownerRoleExists = exists(
      db
        .select({ one: sql`1` })
        .from(organizationMembershipRoles)
        .innerJoin(roles, eq(organizationMembershipRoles.roleId, roles.id))
        .where(
          and(
            eq(organizationMembershipRoles.membershipId, organizationMemberships.id),
            eq(roles.organizationId, organizations.id),
            eq(roles.slug, SYSTEM_ROLE_SLUGS.OWNER)
          )
        )
    );

    const statusCondition = includeSuspendedOwnerOrgs
      ? or(
          eq(organizations.status, 'ACTIVE'),
          and(eq(organizations.status, 'SUSPENDED'), ownerRoleExists)
        )
      : eq(organizations.status, 'ACTIVE');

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
          statusCondition
        )
      );

    if (!includeSuspendedOwnerOrgs) {
      return results;
    }

    return results.map((row) => {
      if (row.status === 'SUSPENDED') {
        return {
          id: row.id,
          name: row.name,
          slug: row.slug,
          status: row.status,
        };
      }
      return row;
    });
  }
}
