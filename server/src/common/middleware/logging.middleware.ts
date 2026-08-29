import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

/**
 * Structured HTTP Request Logger Middleware
 */
export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();

  res.on('finish', () => {
    const durationMs = Date.now() - start;
    const statusCode = res.statusCode;

    // Do not spam logs for high-frequency internal health checks if OK
    const isHealthCheck = req.path.startsWith('/health');
    if (isHealthCheck && statusCode < 400) {
      return;
    }

    const logData = {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl || req.url,
      statusCode,
      durationMs,
      ip: req.ip || req.socket.remoteAddress,
      userAgent: req.get('user-agent'),
    };

    if (statusCode >= 500) {
      logger.error(`HTTP ${req.method} ${req.originalUrl} - ${statusCode} (${durationMs}ms)`, logData);
    } else if (statusCode >= 400) {
      logger.warn(`HTTP ${req.method} ${req.originalUrl} - ${statusCode} (${durationMs}ms)`, logData);
    } else {
      logger.info(`HTTP ${req.method} ${req.originalUrl} - ${statusCode} (${durationMs}ms)`, logData);
    }
  });

  next();
};
