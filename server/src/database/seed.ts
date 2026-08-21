import { db, pool } from './db';
import { users } from './schema/users';
import { organizations } from './schema/organizations';
import { organizationMemberships } from './schema/memberships';
import { features } from './schema/features';
import { hashPassword } from '../common/auth/password';
import { logger } from '../common/utils/logger';

async function seed() {
  logger.info('🌱 Starting database seeding...');
  try {
    const hashedPassword = await hashPassword('Admin@123456');

    // Create Admin User
    const [adminUser] = await db
      .insert(users)
      .values({
        email: 'admin@tarunaerp.com',
        passwordHash: hashedPassword,
        firstName: 'System',
        lastName: 'Admin',
        status: 'ACTIVE',
      })
      .onConflictDoNothing()
      .returning();

    if (adminUser) {
      logger.info(`✅ Seeded admin user: ${adminUser.email}`);

      // Seed Default Organization
      const [defaultOrg] = await db
        .insert(organizations)
        .values({
          name: 'Taruna Enterprise HQ',
          slug: 'taruna-enterprise-hq',
          currency: 'USD',
          timezone: 'UTC',
          status: 'ACTIVE',
        })
        .onConflictDoNothing()
        .returning();

      if (defaultOrg) {
        logger.info(`✅ Seeded default organization: ${defaultOrg.name}`);

        // Seed Organization Membership
        await db
          .insert(organizationMemberships)
          .values({
            organizationId: defaultOrg.id,
            userId: adminUser.id,
            status: 'ACTIVE',
            joinedAt: new Date(),
          })
          .onConflictDoNothing();

        logger.info('✅ Seeded organization membership for admin.');
      }

      // Seed Initial Sample Features
      await db
        .insert(features)
        .values([
          {
            title: 'Inventory Management',
            description: 'Real-time stock tracking, warehouse transfers, and batch allocations.',
            status: 'ACTIVE',
            createdById: adminUser.id,
          },
          {
            title: 'Sales & Billing',
            description: 'Automated invoice generation, customer accounts, and payment tracking.',
            status: 'ACTIVE',
            createdById: adminUser.id,
          },
        ])
        .onConflictDoNothing();

      logger.info('✅ Seeded initial ERP feature items.');
    }

    logger.info('🎉 Database seeding completed successfully.');
  } catch (error) {
    logger.error('❌ Seeding failed:', error);
  } finally {
    await pool.end();
  }
}

seed();
