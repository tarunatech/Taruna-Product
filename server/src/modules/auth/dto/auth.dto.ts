import { RegisterInput, LoginInput, ChangePasswordInput } from '../validators/auth.validator';

export type RegisterDto = RegisterInput;
export type LoginDto = LoginInput;
export type ChangePasswordDto = ChangePasswordInput;

export interface UserResponseDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: string;
  emailVerifiedAt?: Date | string | null;
  lastLoginAt?: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  // Backward compatibility alias
  name?: string;
  role?: string;
}

export interface AuthResponseDto {
  user: UserResponseDto;
  accessToken: string;
  // Backward compatibility alias
  token?: string;
}
