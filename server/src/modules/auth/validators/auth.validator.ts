import { z } from 'zod';
import { passwordValidationSchema } from '../../../common/auth/password';

export const registerSchema = z.object({
  email: z.string().email('Invalid email address').max(255).transform((val) => val.toLowerCase().trim()),
  password: passwordValidationSchema,
  firstName: z.string().min(1, 'First name is required').max(100).trim().optional(),
  lastName: z.string().min(1, 'Last name is required').max(100).trim().optional(),
  name: z.string().min(1).max(200).trim().optional(), // For backward compatibility
}).refine((data) => (data.firstName && data.lastName) || data.name, {
  message: 'Either firstName and lastName, or name must be provided',
  path: ['firstName'],
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address').transform((val) => val.toLowerCase().trim()),
  password: z.string().min(1, 'Password is required'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordValidationSchema,
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
