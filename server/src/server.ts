import { Server } from 'http';
import { createApp } from './app';
import { config } from './config';
import { logger } from './common/utils/logger';
import { checkDatabaseConnection, closeDatabasePool } from './database/db';
import {
  bootstrapPlatformModules,
  shutdownPlatformModules,
} from './platform/modules/bootstrap/moduleBootstrap';
import { PermissionRegistry } from './platform/rbac/permissionRegistry';

export const startServer = async (): Promise<Server> => {
  const app = createApp();

  // 1. Perform initial database connectivity check at startup
  const dbHealth = await checkDatabaseConnection();
  if (dbHealth.ok) {
    logger.info(`✅ PostgreSQL connected successfully (latency: ${dbHealth.latencyMs}ms)`);
  } else {
    const message = `PostgreSQL connection check failed on startup: ${dbHealth.error}`;
    logger.error(`❌ ${message}`);
    throw new Error(message);
  }

  // 2. Initialize Platform Modules in topological dependency order
  await bootstrapPlatformModules();

  // 3. Synchronize Permission Registry catalog to database before accepting traffic
  try {
    await PermissionRegistry.syncToDatabase();
    logger.info(
      `🔐 Permission Registry synchronized (${PermissionRegistry.getRegistered().length} permissions).`
    );
  } catch (syncErr: any) {
    logger.error('❌ Failed to synchronize Permission Registry on startup:', {
      error: syncErr?.message,
    });
    throw syncErr;
  }

  // 3. Start HTTP server
  const server = app.listen(config.app.port, () => {
    logger.info(`🚀 ${config.app.name} v${config.app.version} running in [${config.app.env}] on port ${config.app.port}`);
    logger.info(`📡 API Base URL: http://localhost:${config.app.port}${config.app.apiPrefix}`);
    logger.info(`🏥 Health Check: http://localhost:${config.app.port}/health`);
    logger.info(`⚡ Readiness Probe: http://localhost:${config.app.port}/health/ready`);
  });

  // Graceful Shutdown Handler
  let isShuttingDown = false;

  const gracefulShutdown = async (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    logger.info(`🛑 Received ${signal}. Initiating graceful shutdown...`);

    // Stop accepting new HTTP connections
    server.close(async (err) => {
      if (err) {
        logger.error('Error while closing HTTP listener:', { error: err.message });
      } else {
        logger.info('HTTP server closed.');
      }

      try {
        // Shutdown modules in reverse dependency order
        await shutdownPlatformModules();

        // Teardown database pool
        await closeDatabasePool();
        logger.info('Graceful shutdown completed successfully.');
        process.exit(0);
      } catch (shutdownErr: any) {
        logger.error('Error during platform shutdown teardown:', { error: shutdownErr?.message });
        process.exit(1);
      }
    });

    // Forced exit timeout if connections hang
    setTimeout(() => {
      logger.error('Forced shutdown timeout reached (10s). Terminating process.');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  return server;
};

// Start server if executed as main module
if (process.env.NODE_ENV !== 'test') {
  startServer().catch((err) => {
    logger.error('Failed to start server:', { error: err.message, stack: err.stack });
    process.exit(1);
  });
}
