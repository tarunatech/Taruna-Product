import createApp from './app';
import { env } from './config/env';
import { logger } from './common/utils/logger';
import { pool } from './database/db';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(`🚀 Server running in ${env.NODE_ENV} mode on port ${env.PORT}`);
  logger.info(`📡 API Base URL: http://localhost:${env.PORT}/api/v1`);
  logger.info(`🏥 Health Check: http://localhost:${env.PORT}/health`);
});

// Graceful Shutdown
const gracefulShutdown = async (signal: string) => {
  logger.info(`🛑 Received ${signal}. Gracefully shutting down...`);
  server.close(async () => {
    logger.info('HTTP server closed.');
    try {
      await pool.end();
      logger.info('Database pool closed.');
      process.exit(0);
    } catch (err) {
      logger.error('Error closing database pool:', err);
      process.exit(1);
    }
  });

  // Force shutdown if taking too long
  setTimeout(() => {
    logger.error('Forced shutdown after timeout.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
