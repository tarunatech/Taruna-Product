import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { config } from '../../config';
import type { PlatformRole } from '../../database/schema';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  platformRole: PlatformRole;
  type: 'access';
  iat?: number;
  exp?: number;
}

export const normalizePlatformRole = (value: unknown): PlatformRole => {
  return value === 'PLATFORM_OWNER' ? 'PLATFORM_OWNER' : 'USER';
};

export const generateAccessToken = (user: {
  id: string;
  email: string;
  platformRole?: PlatformRole;
}): string => {
  const payload: AccessTokenPayload = {
    sub: user.id,
    email: user.email,
    platformRole: normalizePlatformRole(user.platformRole),
    type: 'access',
  };

  return jwt.sign(payload, config.auth.jwtAccessSecret, {
    expiresIn: config.auth.jwtAccessExpiresIn as any,
  });
};

export const verifyAccessToken = (token: string): AccessTokenPayload => {
  const decoded = jwt.verify(token, config.auth.jwtAccessSecret) as AccessTokenPayload;
  if (decoded.type !== 'access') {
    throw new Error('Invalid token type');
  }
  return {
    ...decoded,
    platformRole: normalizePlatformRole(decoded.platformRole),
  };
};

export const generateRefreshToken = (): string => {
  return crypto.randomBytes(40).toString('hex');
};

export const hashRefreshToken = (token: string): string => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

export const getRefreshTokenExpiryDate = (): Date => {
  return new Date(Date.now() + config.auth.refreshCookieMaxAgeMs);
};
