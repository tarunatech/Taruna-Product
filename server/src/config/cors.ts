import { CorsOptions } from 'cors';
import { config } from './index';

export const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    // In development or when no origin header (e.g. mobile app, curl, server-to-server), allow request
    if (!origin || config.app.isDevelopment || config.app.isTest) {
      return callback(null, true);
    }

    const allowed = Array.isArray(config.cors.origin)
      ? config.cors.origin.includes(origin)
      : config.cors.origin === origin;

    if (allowed) {
      callback(null, true);
    } else {
      callback(new Error(`Origin '${origin}' not allowed by CORS`));
    }
  },
  credentials: config.cors.credentials,
  methods: config.cors.methods,
  allowedHeaders: config.cors.allowedHeaders,
};
