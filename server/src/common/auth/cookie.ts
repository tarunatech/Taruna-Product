import { Request, Response, CookieOptions } from 'express';
import { config } from '../../config';

export const getCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: config.app.isProduction,
  sameSite: config.app.isProduction ? 'strict' : 'lax',
  path: '/api/v1/auth',
  maxAge: config.auth.refreshCookieMaxAgeMs,
});

export const setRefreshTokenCookie = (res: Response, token: string): void => {
  res.cookie(config.auth.refreshCookieName, token, getCookieOptions());
};

export const clearRefreshTokenCookie = (res: Response): void => {
  res.clearCookie(config.auth.refreshCookieName, {
    httpOnly: true,
    secure: config.app.isProduction,
    sameSite: config.app.isProduction ? 'strict' : 'lax',
    path: '/api/v1/auth',
  });
};

export const getRefreshTokenFromRequest = (req: Request): string | undefined => {
  // 1. Check HttpOnly cookie
  if (req.cookies && req.cookies[config.auth.refreshCookieName]) {
    return req.cookies[config.auth.refreshCookieName];
  }
  // 2. Fallback to request body if sent by API client
  if (req.body && typeof req.body.refreshToken === 'string') {
    return req.body.refreshToken;
  }
  return undefined;
};
