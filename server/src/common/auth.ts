export * from './auth/password';
export * from './auth/tokens';
export * from './auth/cookie';

// Aliases for backwards compatibility
import { hashPassword, verifyPassword } from './auth/password';
import { generateAccessToken, verifyAccessToken, normalizePlatformRole } from './auth/tokens';

export const comparePassword = verifyPassword;
export const generateToken = (payload: {
  userId: string;
  email: string;
  platformRole?: 'PLATFORM_OWNER' | 'USER';
  role?: string;
}): string => {
  return generateAccessToken({
    id: payload.userId,
    email: payload.email,
    platformRole: normalizePlatformRole(payload.platformRole ?? payload.role),
  });
};
export const verifyToken = (
  token: string
): { userId: string; email: string; platformRole: 'PLATFORM_OWNER' | 'USER'; role?: string } => {
  const payload = verifyAccessToken(token);
  return {
    userId: payload.sub,
    email: payload.email,
    platformRole: payload.platformRole,
    role: payload.platformRole,
  };
};
