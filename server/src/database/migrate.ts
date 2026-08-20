import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from './db';
import { logger } from '../common/utils/logger';

async function runMigrations() {
  logger.info('Starting database migrations...');
  try {
    await migrate(db, { migrationsFolder: './drizzle' });
    logger.info('✅ Database migrations completed successfully.');
  } catch (error) {
    logger.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runMigrations();
