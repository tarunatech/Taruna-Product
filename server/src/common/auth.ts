export * from './auth/password';
export * from './auth/tokens';
export * from './auth/cookie';

// Aliases for backwards compatibility
import { hashPassword, verifyPassword } from './auth/password';
import { generateAccessToken, verifyAccessToken } from './auth/tokens';

export const comparePassword = verifyPassword;
export const generateToken = (payload: { userId: string; email: string; role?: string }): string => {
  return generateAccessToken({ id: payload.userId, email: payload.email });
};
export const verifyToken = (token: string): { userId: string; email: string; role?: string } => {
  const payload = verifyAccessToken(token);
  return { userId: payload.sub, email: payload.email };
};
