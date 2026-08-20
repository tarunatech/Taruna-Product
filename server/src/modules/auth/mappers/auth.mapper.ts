import { UserEntity } from '../../../database/schema/users';
import { UserResponseDto } from '../dto/auth.dto';

export class AuthMapper {
  static toUserResponseDto(user: UserEntity): UserResponseDto {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as 'ADMIN' | 'MANAGER' | 'USER',
      createdAt: user.createdAt,
    };
  }
}
