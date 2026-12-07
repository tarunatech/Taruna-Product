import { rawEnv } from './env';

export interface AppConfig {
  name: string;
  version: string;
  env: 'development' | 'production' | 'test';
  port: number;
  apiPrefix: string;
  isProduction: boolean;
  isDevelopment: boolean;
  isTest: boolean;
}

export interface DatabaseConfig {
  url: string;
  maxConnections: number;
  idleTimeoutMillis: number;
  connectionTimeoutMillis: number;
}

export interface CorsConfig {
  origin: string | string[];
  credentials: boolean;
  methods: string[];
  allowedHeaders: string[];
}

export interface LoggingConfig {
  level: 'debug' | 'info' | 'warn' | 'error';
  format: 'json' | 'pretty';
}

export interface SecurityConfig {
  bodyLimit: string;
  urlencodedLimit: string;
}

export interface AuthConfig {
  jwtAccessSecret: string;
  jwtAccessExpiresIn: string;
  jwtRefreshSecret: string;
  jwtRefreshExpiresIn: string;
  refreshCookieName: string;
  refreshCookieMaxAgeMs: number;
}

export interface SubscriptionRawConfig {
  enforcementEnabled: boolean;
  trialDays?: string;
  currency?: string;
  supportedCurrencies?: string;
  trialModules?: string;
}

export interface Config {
  app: AppConfig;
  database: DatabaseConfig;
  cors: CorsConfig;
  logging: LoggingConfig;
  security: SecurityConfig;
  auth: AuthConfig;
  subscription: SubscriptionRawConfig;
}

export const config: Config = {
  app: {
    name: 'TarunaERP Platform Server',
    version: '1.0.0',
    env: rawEnv.NODE_ENV,
    port: rawEnv.PORT,
    apiPrefix: rawEnv.API_PREFIX,
    isProduction: rawEnv.NODE_ENV === 'production',
    isDevelopment: rawEnv.NODE_ENV === 'development',
    isTest: rawEnv.NODE_ENV === 'test',
  },
  database: {
    url: rawEnv.DATABASE_URL,
    maxConnections: rawEnv.DATABASE_MAX_CONNECTIONS,
    idleTimeoutMillis: rawEnv.DATABASE_IDLE_TIMEOUT_MS,
    connectionTimeoutMillis: rawEnv.DATABASE_CONN_TIMEOUT_MS,
  },
  cors: {
    origin: rawEnv.CORS_ORIGIN.includes(',')
      ? rawEnv.CORS_ORIGIN.split(',').map((s) => s.trim())
      : rawEnv.CORS_ORIGIN,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Request-ID',
      'x-request-id',
      'x-organization-id',
      'Idempotency-Key',
    ],
  },
  logging: {
    level: rawEnv.LOG_LEVEL,
    format: rawEnv.NODE_ENV === 'production' ? 'json' : 'pretty',
  },
  security: {
    bodyLimit: rawEnv.BODY_LIMIT,
    urlencodedLimit: rawEnv.BODY_LIMIT,
  },
  auth: {
    jwtAccessSecret: rawEnv.JWT_ACCESS_SECRET || rawEnv.JWT_SECRET,
    jwtAccessExpiresIn: rawEnv.JWT_ACCESS_EXPIRES_IN || rawEnv.JWT_EXPIRES_IN,
    jwtRefreshSecret: rawEnv.JWT_REFRESH_SECRET || rawEnv.JWT_SECRET + '-refresh',
    jwtRefreshExpiresIn: rawEnv.JWT_REFRESH_EXPIRES_IN || '7d',
    refreshCookieName: rawEnv.REFRESH_COOKIE_NAME || 'refreshToken',
    refreshCookieMaxAgeMs: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
  },
  subscription: {
    enforcementEnabled: rawEnv.SUBSCRIPTION_ENFORCEMENT_ENABLED === 'true',
    trialDays: rawEnv.SUBSCRIPTION_TRIAL_DAYS,
    currency: rawEnv.SUBSCRIPTION_CURRENCY,
    supportedCurrencies: rawEnv.SUBSCRIPTION_SUPPORTED_CURRENCIES,
    trialModules: rawEnv.SUBSCRIPTION_TRIAL_MODULES,
  },
};

// Backwards compatibility export
export const env = {
  ...rawEnv,
};

export default config;
