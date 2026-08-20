import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { corsOptions } from './config/cors';
import { errorHandler } from './common/middleware/error.middleware';
import { ApiResponse } from './common/responses/apiResponse';
import { authRoutes } from './modules/auth';
import { featureRoutes } from './modules/[feature-name]';

const createApp = (): Application => {
  const app = express();

  // Core Middleware
  app.use(cors(corsOptions));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(morgan('dev'));

  // Health Check Endpoint
  app.get('/health', (req: Request, res: Response) => {
    return ApiResponse.success(res, {
      status: 'UP',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    }, 'Server is healthy');
  });

  // API Route Mounting
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/features', featureRoutes);

  // 404 Route Handler
  app.use('*', (req: Request, res: Response) => {
    return ApiResponse.error(res, `Route ${req.originalUrl} not found`, 404);
  });

  // Global Error Handler
  app.use(errorHandler);

  return app;
};

export default createApp;
