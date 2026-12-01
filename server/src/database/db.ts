import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { config } from '../config';
import { logger } from '../common/utils/logger';
import * as schema from './schema';
import * as relations from './relations';

// Centralized PostgreSQL Connection Pool
export const pool = new Pool({
  connectionString: config.database.url,
  max: config.database.maxConnections,
  idleTimeoutMillis: config.database.idleTimeoutMillis,
  connectionTimeoutMillis: config.database.connectionTimeoutMillis,
  ssl: config.database.url.includes('supabase.com')
    ? { rejectUnauthorized: false }
    : undefined,
});

pool.on('error', (err) => {
  logger.error('Unexpected error on idle PostgreSQL client pool', { error: err.message, stack: err.stack });
});

// Centralized Drizzle ORM Instance with Schema & Relations
export const db = drizzle(pool, {
  schema: { ...schema, ...relations },
});

export interface DatabaseHealthResult {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

/**
 * Executes a lightweight query to test PostgreSQL connectivity and measure latency
 */
export const checkDatabaseConnection = async (): Promise<DatabaseHealthResult> => {
  const start = Date.now();
  try {
    const client = await pool.connect();
    try {
      await client.query('SELECT 1 as health_check');
      const latencyMs = Date.now() - start;
      return { ok: true, latencyMs };
    } finally {
      client.release();
    }
  } catch (err: any) {
    const latencyMs = Date.now() - start;
    return {
      ok: false,
      latencyMs,
      error: err?.message || 'Database connection error',
    };
  }
};

/**
 * Gracefully closes the database connection pool
 */
export const closeDatabasePool = async (): Promise<void> => {
  try {
    await pool.end();
    logger.info('PostgreSQL connection pool closed successfully.');
  } catch (err: any) {
    logger.error('Error while closing PostgreSQL pool', { error: err.message });
    throw err;
  }
};
