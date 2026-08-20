import { AuthRepository } from '../repositories/auth.repository';
import { RegisterDto, LoginDto, AuthResponseDto, UserResponseDto } from '../dto/auth.dto';
import { AuthMapper } from '../mappers/auth.mapper';
import { hashPassword, comparePassword, generateToken } from '../../../common/auth';
import { ConflictError, UnauthorizedError, NotFoundError } from '../../../common/errors/HttpErrors';

export class AuthService {
  constructor(private authRepo: AuthRepository = new AuthRepository()) {}

  async register(data: RegisterDto): Promise<AuthResponseDto> {
    const existing = await this.authRepo.findByEmail(data.email);
    if (existing) {
      throw new ConflictError('A user with this email address already exists');
    }

    const hashedPassword = await hashPassword(data.password);
    const newUser = await this.authRepo.create({
      name: data.name,
      email: data.email,
      password: hashedPassword,
      role: data.role || 'USER',
    });

    const userDto = AuthMapper.toUserResponseDto(newUser);
    const token = generateToken({
      userId: newUser.id,
      email: newUser.email,
      role: newUser.role as 'ADMIN' | 'MANAGER' | 'USER',
    });

    return { user: userDto, token };
  }

  async login(data: LoginDto): Promise<AuthResponseDto> {
    const user = await this.authRepo.findByEmail(data.email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isMatch = await comparePassword(data.password, user.password);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const userDto = AuthMapper.toUserResponseDto(user);
    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role as 'ADMIN' | 'MANAGER' | 'USER',
    });

    return { user: userDto, token };
  }

  async getMe(userId: string): Promise<UserResponseDto> {
    const user = await this.authRepo.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }
    return AuthMapper.toUserResponseDto(user);
  }
}
