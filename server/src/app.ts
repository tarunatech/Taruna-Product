import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { config } from './config';
import { corsOptions } from './config/cors';
import { requestIdMiddleware } from './common/middleware/requestId.middleware';
import { securityMiddleware } from './common/middleware/security.middleware';
import { requestLogger } from './common/middleware/logging.middleware';
import { errorHandler } from './common/middleware/error.middleware';
import { ApiResponse } from './common/responses/apiResponse';
import { healthRoutes } from './routes/health.routes';
import { v1Router } from './routes/v1.routes';
import { StandardErrorCode } from './platform/contracts/api/api.types';

export const createApp = (): Application => {
  const app = express();

  // 1. Request ID (Must be first to trace entire pipeline)
  app.use(requestIdMiddleware);

  // 2. Security Headers & Request Hardening
  app.use(securityMiddleware);

  // 3. CORS Configuration
  app.use(cors(corsOptions));

  // 4. Body & Cookie Parsers with Configured Limits
  app.use(express.json({ limit: config.security.bodyLimit }));
  app.use(express.urlencoded({ extended: true, limit: config.security.urlencodedLimit }));
  app.use(cookieParser());

  // 5. Structured HTTP Request Logging
  app.use(requestLogger);

  // 6. Health & Readiness Endpoints
  app.use('/health', healthRoutes);

  // 7. Base API v1 Routing
  app.use(config.app.apiPrefix, v1Router);

  // 8. Standard 404 Route Handler
  app.use('*', (req: Request, res: Response) => {
    return ApiResponse.error(
      res,
      `Endpoint '${req.method} ${req.originalUrl}' does not exist on this server`,
      404,
      StandardErrorCode.RESOURCE_NOT_FOUND,
      null
    );
  });

  // 9. Global Centralized Error Handler
  app.use(errorHandler);

  return app;
};

export default createApp;
