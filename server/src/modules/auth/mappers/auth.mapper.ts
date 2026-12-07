import { UserEntity } from '../../../database/schema';
import { UserResponseDto } from '../dto/auth.dto';

export class AuthMapper {
  static toUserResponseDto(user: UserEntity): UserResponseDto {
    const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim();
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      status: user.status,
      platformRole: user.platformRole,
      emailVerifiedAt: user.emailVerifiedAt,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      // Backward compatibility aliases
      name: fullName || user.email,
      role: user.platformRole,
    };
  }
}
