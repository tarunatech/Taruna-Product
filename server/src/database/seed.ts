import { eq, and } from 'drizzle-orm';
import { db, pool } from './db';
import {
  users,
  organizations,
  organizationMemberships,
  organizationMembershipRoles,
  features,
  subscriptionPlans,
} from './schema';
import { hashPassword } from '../common/auth/password';
import { logger } from '../common/utils/logger';
import { PermissionRegistry } from '../platform/rbac/permissionRegistry';
import {
  ensureOrganizationSystemRoles,
  SYSTEM_ROLE_SLUGS,
} from '../platform/rbac/systemRoles';
import { seedSubscriptionPlans } from './seed-subscription-plans';
import { provisionOrganizationTrialSubscription } from '../platform/subscriptions/subscriptionProvisioning.service';
import type { SubscriptionConfigInput } from '../config/subscriptionConfig';

// Ensure all module permission definitions are registered before syncing
import '../modules/CRM/permissions/crm.permissions';
import '../modules/sales/permissions/sales.permissions';
import '../modules/purchase/permissions/purchase.permissions';
import '../modules/hr/permissions/hr.permissions';
import '../modules/inventory/permissions/inventory.permissions';

export async function seedDatabase(options?: {
  envSource?: SubscriptionConfigInput;
}): Promise<{
  adminUserId: string;
  organizationId: string;
  membershipId: string;
  ownerRoleId: string;
}> {
  logger.info('🌱 Starting database seeding...');

  // 1. Synchronize Permission Registry into PostgreSQL idempotently
  await PermissionRegistry.syncToDatabase();

  // 2. Ensure FREE_TRIAL / LEGACY_ACTIVE plans exist before organization trial provisioning
  const [existingTrialPlan] = await db
    .select({ id: subscriptionPlans.id })
    .from(subscriptionPlans)
    .where(eq(subscriptionPlans.code, 'FREE_TRIAL'))
    .limit(1);

  if (!existingTrialPlan) {
    await seedSubscriptionPlans(options?.envSource ?? process.env);
  }

  // 3. Ensure Admin User exists (real actor for organization ownership and audit attribution)
  const adminEmail = 'admin@tarunaerp.com';
  let [adminUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, adminEmail))
    .limit(1);

  if (!adminUser) {
    const hashedPassword = await hashPassword('Admin@123456');
    await db
      .insert(users)
      .values({
        email: adminEmail,
        passwordHash: hashedPassword,
        firstName: 'System',
        lastName: 'Admin',
        status: 'ACTIVE',
      })
      .onConflictDoNothing({ target: users.email });

    [adminUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, adminEmail))
      .limit(1);

    logger.info(`✅ Seeded admin user: ${adminUser.email}`);
  }

  // 4. Atomically ensure Default Organization, System Roles, Owner Membership, and Subscription
  const defaultOrgSlug = 'taruna-enterprise-hq';
  const { organization: defaultOrg, membership, ownerRole } = await db.transaction(async (tx) => {
    let [org] = await tx
      .select()
      .from(organizations)
      .where(eq(organizations.slug, defaultOrgSlug))
      .limit(1);

    if (!org) {
      await tx
        .insert(organizations)
        .values({
          name: 'Taruna Enterprise HQ',
          slug: defaultOrgSlug,
          currency: 'USD',
          timezone: 'UTC',
          status: 'ACTIVE',
        })
        .onConflictDoNothing({ target: organizations.slug });

      [org] = await tx
        .select()
        .from(organizations)
        .where(eq(organizations.slug, defaultOrgSlug))
        .limit(1);

      logger.info(`✅ Seeded default organization: ${org.name}`);
    }

    const systemRoles = await ensureOrganizationSystemRoles(org.id, tx);
    const owner = systemRoles[SYSTEM_ROLE_SLUGS.OWNER];

    let [existingMembership] = await tx
      .select()
      .from(organizationMemberships)
      .where(
        and(
          eq(organizationMemberships.organizationId, org.id),
          eq(organizationMemberships.userId, adminUser.id)
        )
      )
      .limit(1);

    if (!existingMembership) {
      await tx
        .insert(organizationMemberships)
        .values({
          organizationId: org.id,
          userId: adminUser.id,
          status: 'ACTIVE',
          joinedAt: new Date(),
        })
        .onConflictDoNothing();

      [existingMembership] = await tx
        .select()
        .from(organizationMemberships)
        .where(
          and(
            eq(organizationMemberships.organizationId, org.id),
            eq(organizationMemberships.userId, adminUser.id)
          )
        )
        .limit(1);
    }

    await tx
      .insert(organizationMembershipRoles)
      .values({
        membershipId: existingMembership.id,
        roleId: owner.id,
      })
      .onConflictDoNothing();

    // Idempotent provisioning: preserves existing LEGACY_ACTIVE/subscription history if already present,
    // or provisions FREE_TRIAL + 7 entitlements + atomic audit logs if org is newly created.
    await provisionOrganizationTrialSubscription(org.id, adminUser.id, tx, {
      envSource: options?.envSource,
    });

    return { organization: org, membership: existingMembership, ownerRole: owner };
  });

  logger.info('✅ Verified system roles and Owner role assignment for seeded organization.');

  // 5. Seed Initial Sample Features idempotently (avoid duplicates on repeated runs)
  const sampleFeatures = [
    {
      title: 'Inventory Management',
      description: 'Real-time stock tracking, warehouse transfers, and batch allocations.',
    },
    {
      title: 'Sales & Billing',
      description: 'Automated invoice generation, customer accounts, and payment tracking.',
    },
  ];

  for (const item of sampleFeatures) {
    const [existingFeature] = await db
      .select()
      .from(features)
      .where(eq(features.title, item.title))
      .limit(1);

    if (!existingFeature) {
      await db.insert(features).values({
        title: item.title,
        description: item.description,
        status: 'ACTIVE',
        createdById: adminUser.id,
      });
    }
  }

  logger.info('🎉 Database seeding completed successfully.');

  return {
    adminUserId: adminUser.id,
    organizationId: defaultOrg.id,
    membershipId: membership.id,
    ownerRoleId: ownerRole.id,
  };
}

if (require.main === module) {
  seedDatabase()
    .catch((error) => {
      logger.error('❌ Seeding failed:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await pool.end();
    });
}
