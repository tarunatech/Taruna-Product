import { z } from 'zod';
import * as dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  PORT: z.string().default('5000').transform((val) => parseInt(val, 10)),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  API_PREFIX: z.string().default('/api/v1'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().default('postgres://postgres:postgres@localhost:5432/taruna_erp_dev'),
  DATABASE_MAX_CONNECTIONS: z.string().default('20').transform((val) => parseInt(val, 10)),
  DATABASE_IDLE_TIMEOUT_MS: z.string().default('30000').transform((val) => parseInt(val, 10)),
  DATABASE_CONN_TIMEOUT_MS: z.string().default('5000').transform((val) => parseInt(val, 10)),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  BODY_LIMIT: z.string().default('10mb'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters long').default('super-secret-jwt-key-replace-in-production-min-32-chars'),
  JWT_EXPIRES_IN: z.string().default('15m'),
  JWT_ACCESS_SECRET: z.string().min(16).default('super-secret-jwt-key-replace-in-production-min-32-chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_SECRET: z.string().min(16).default('super-secret-refresh-key-replace-in-production-min-32-chars'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  REFRESH_COOKIE_NAME: z.string().default('refreshToken'),
  SUBSCRIPTION_ENFORCEMENT_ENABLED: z.enum(['true', 'false']).default('false'),
  SUBSCRIPTION_TRIAL_DAYS: z.string().optional(),
  SUBSCRIPTION_CURRENCY: z.string().optional(),
  SUBSCRIPTION_SUPPORTED_CURRENCIES: z.string().optional(),
  SUBSCRIPTION_TRIAL_MODULES: z.string().optional(),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  // Format errors cleanly without dumping secret values
  const formattedErrors = parsedEnv.error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
  console.error('❌ Environment validation failed:');
  console.error(JSON.stringify(formattedErrors, null, 2));
  process.exit(1);
}

export const rawEnv = parsedEnv.data;
export const env = rawEnv;
