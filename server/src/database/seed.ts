import { db, pool } from './db';
import { users } from './schema/users';
import { features } from './schema/features';
import { hashPassword } from '../common/auth';
import { logger } from '../common/utils/logger';

async function seed() {
  logger.info('🌱 Starting database seeding...');
  try {
    const hashedPassword = await hashPassword('Admin@123456');

    // Create Admin User
    const [adminUser] = await db
      .insert(users)
      .values({
        name: 'System Admin',
        email: 'admin@tarunaerp.com',
        password: hashedPassword,
        role: 'ADMIN',
      })
      .onConflictDoNothing()
      .returning();

    if (adminUser) {
      logger.info(`✅ Seeded admin user: ${adminUser.email}`);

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
