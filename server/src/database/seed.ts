import { db, pool } from './db';
import { users, organizations } from './schema';
import { eq } from 'drizzle-orm';
import { hashPassword } from '../common/auth/password';
import { logger } from '../common/utils/logger';
import { PermissionRegistry } from '../platform/rbac/permissionRegistry';
import '../modules/CRM/permissions/crm.permissions';
import '../modules/sales/permissions/sales.permissions';
import '../modules/hr/permissions/hr.permissions';
import '../modules/purchase/permissions/purchase.permissions';
import { OrganizationRepository } from '../modules/organization/repositories/organization.repository';

async function seed() {
  logger.info('🌱 Starting database seeding...');
  try {
    // 1. Sync all platform & module permissions into PostgreSQL
    await PermissionRegistry.syncToDatabase();
    logger.info(`✅ Synced ${PermissionRegistry.getRegistered().length} permissions.`);

    // 2. Seed Owner User (admin.demo@tarunaerp.com / Admin@123456)
    const email = 'admin.demo@tarunaerp.com';
    let [ownerUser] = await db.select().from(users).where(eq(users.email, email)).limit(1);

    if (!ownerUser) {
      const hashedPassword = await hashPassword('Admin@123456');
      [ownerUser] = await db
        .insert(users)
        .values({
          email,
          passwordHash: hashedPassword,
          firstName: 'Demo',
          lastName: 'Admin',
          status: 'ACTIVE',
        })
        .returning();
      logger.info(`✅ Seeded owner user: ${ownerUser.email}`);
    } else {
      logger.info(`ℹ️ Owner user already exists: ${ownerUser.email}`);
    }

    // 3. Seed Default Organization with System Roles (Owner, Admin, Member)
    const slug = 'taruna-enterprise-hq';
    const [existingOrg] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.slug, slug))
      .limit(1);

    if (!existingOrg) {
      const orgRepo = new OrganizationRepository();
      const { organization } = await orgRepo.createWithMembership(
        {
          name: 'Taruna Enterprise HQ',
          slug,
          currency: 'USD',
          timezone: 'UTC',
          status: 'ACTIVE',
        },
        ownerUser.id
      );
      logger.info(`✅ Seeded organization "${organization.name}" with Owner role assigned to ${ownerUser.email}.`);
    } else {
      logger.info(`ℹ️ Organization "${existingOrg.name}" already exists.`);
    }

    logger.info('🎉 Database seeding completed successfully.');
  } catch (error) {
    logger.error('❌ Seeding failed:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

seed();
