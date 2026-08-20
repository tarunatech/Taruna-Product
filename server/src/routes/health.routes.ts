import { Router, Request, Response } from 'express';
import { ApiResponse } from '../common/responses/apiResponse';
import { checkDatabaseConnection } from '../database/db';
import { config } from '../config';
import { StandardErrorCode } from '../platform/contracts/api/api.types';

const router = Router();

/**
 * GET /health
 * General system status and metadata
 */
router.get('/', (req: Request, res: Response) => {
  return ApiResponse.success(res, {
    status: 'UP',
    name: config.app.name,
    version: config.app.version,
    environment: config.app.env,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  }, 'System is operational');
});

/**
 * GET /health/live
 * Kubernetes / process liveness probe
 */
router.get('/live', (req: Request, res: Response) => {
  return ApiResponse.success(res, {
    status: 'alive',
    timestamp: new Date().toISOString(),
  }, 'Process is alive');
});

/**
 * GET /health/ready
 * Readiness probe verifying downstream database connectivity
 */
router.get('/ready', async (req: Request, res: Response) => {
  const dbHealth = await checkDatabaseConnection();

  if (!dbHealth.ok) {
    return ApiResponse.error(
      res,
      'Service is not ready: database is unreachable',
      503,
      StandardErrorCode.SERVICE_UNAVAILABLE,
      [{ field: 'database', message: dbHealth.error || 'Connection failed' }]
    );
  }

  return ApiResponse.success(res, {
    status: 'ready',
    database: {
      status: 'connected',
      latencyMs: dbHealth.latencyMs,
    },
    timestamp: new Date().toISOString(),
  }, 'Service is ready to accept traffic');
});

export { router as healthRoutes };
