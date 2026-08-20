import { config } from '../../config';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const sanitizeMeta = (meta: any): any => {
  if (!meta || typeof meta !== 'object') {
    return meta;
  }

  const SENSITIVE_KEYS = ['password', 'token', 'authorization', 'secret', 'creditcard', 'cookie'];
  const sanitized: Record<string, any> = Array.isArray(meta) ? [] : {};

  for (const [key, value] of Object.entries(meta)) {
    if (SENSITIVE_KEYS.some((k) => key.toLowerCase().includes(k))) {
      sanitized[key] = '[REDACTED]';
    } else if (value && typeof value === 'object' && !(value instanceof Error)) {
      sanitized[key] = sanitizeMeta(value);
    } else if (value instanceof Error) {
      sanitized[key] = { message: value.message, stack: value.stack };
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized;
};

const shouldLog = (level: LogLevel): boolean => {
  const configuredLevel = config.logging.level;
  return LOG_LEVELS[level] >= LOG_LEVELS[configuredLevel];
};

const output = (level: LogLevel, message: string, meta?: any) => {
  if (!shouldLog(level)) return;

  const timestamp = new Date().toISOString();
  const sanitized = meta ? sanitizeMeta(meta) : undefined;

  if (config.logging.format === 'json') {
    const payload = {
      timestamp,
      level,
      message,
      ...(sanitized && typeof sanitized === 'object' ? sanitized : { meta: sanitized }),
    };
    console.log(JSON.stringify(payload));
  } else {
    const metaStr = sanitized && Object.keys(sanitized).length > 0
      ? ` ${JSON.stringify(sanitized)}`
      : '';
    const prefix = `[${level.toUpperCase()}] [${timestamp}]`;
    if (level === 'error') {
      console.error(`${prefix} ${message}${metaStr}`);
    } else if (level === 'warn') {
      console.warn(`${prefix} ${message}${metaStr}`);
    } else {
      console.log(`${prefix} ${message}${metaStr}`);
    }
  }
};

export const logger = {
  debug: (message: string, meta?: any) => output('debug', message, meta),
  info: (message: string, meta?: any) => output('info', message, meta),
  warn: (message: string, meta?: any) => output('warn', message, meta),
  error: (message: string, meta?: any) => output('error', message, meta),
};
