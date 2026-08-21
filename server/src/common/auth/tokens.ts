import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { config } from '../../config';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  type: 'access';
  iat?: number;
  exp?: number;
}

export const generateAccessToken = (user: { id: string; email: string }): string => {
  const payload: AccessTokenPayload = {
    sub: user.id,
    email: user.email,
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
  return decoded;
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
