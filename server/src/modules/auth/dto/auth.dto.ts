import { z } from 'zod';
import { registerSchema, loginSchema } from '../validators/auth.validator';

export type RegisterDto = z.infer<typeof registerSchema>;
export type LoginDto = z.infer<typeof loginSchema>;

export interface UserResponseDto {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'MANAGER' | 'USER';
  createdAt: Date;
}

export interface AuthResponseDto {
  user: UserResponseDto;
  token: string;
}
