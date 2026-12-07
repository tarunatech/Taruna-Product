import { AuthRepository } from '../repositories/auth.repository';
import { RegisterDto, LoginDto, ChangePasswordDto, UserResponseDto, AuthResponseDto } from '../dto/auth.dto';
import { AuthMapper } from '../mappers/auth.mapper';
import { hashPassword, verifyPassword } from '../../../common/auth/password';
import {
  generateAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  getRefreshTokenExpiryDate,
} from '../../../common/auth/tokens';
import { ConflictError, UnauthorizedError, NotFoundError, BadRequestError } from '../../../common/errors/HttpErrors';
import { logger } from '../../../common/utils/logger';
import type { PlatformRole } from '../../../database/schema';

export interface AuthSessionResult {
  user: UserResponseDto;
  accessToken: string;
  refreshToken: string;
}

export class AuthService {
  constructor(private authRepo: AuthRepository = new AuthRepository()) {}

  async register(data: RegisterDto): Promise<UserResponseDto> {
    const normalizedEmail = data.email.toLowerCase().trim();
    const existing = await this.authRepo.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError('A user with this email address already exists');
    }

    let firstName = data.firstName;
    let lastName = data.lastName;

    if (!firstName && data.name) {
      const parts = data.name.trim().split(' ');
      firstName = parts[0];
      lastName = parts.slice(1).join(' ') || 'User';
    }

    const hashedPassword = await hashPassword(data.password);
    const newUser = await this.authRepo.create({
      email: normalizedEmail,
      passwordHash: hashedPassword,
      firstName: firstName || 'User',
      lastName: lastName || '',
      status: 'ACTIVE',
      // Always enforce default global role regardless of request payload
      platformRole: 'USER',
    });

    return AuthMapper.toUserResponseDto(newUser);
  }

  async login(
    data: LoginDto,
    metadata?: { ipAddress?: string; userAgent?: string }
  ): Promise<AuthSessionResult> {
    const normalizedEmail = data.email.toLowerCase().trim();
    const user = await this.authRepo.findByEmail(normalizedEmail);

    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedError('Account is inactive or suspended');
    }

    const isMatch = await verifyPassword(data.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Update last login timestamp asynchronously
    await this.authRepo.updateLastLogin(user.id);

    // Create session with hashed refresh token
    const refreshToken = generateRefreshToken();
    const refreshTokenHash = hashRefreshToken(refreshToken);
    const expiresAt = getRefreshTokenExpiryDate();

    await this.authRepo.createSession({
      userId: user.id,
      refreshTokenHash,
      expiresAt,
      ipAddress: metadata?.ipAddress,
      userAgent: metadata?.userAgent,
    });

    const accessToken = generateAccessToken({
      id: user.id,
      email: user.email,
      platformRole: user.platformRole,
    });
    const userDto = AuthMapper.toUserResponseDto(user);

    return {
      user: userDto,
      accessToken,
      refreshToken,
    };
  }

  async refresh(
    refreshToken: string,
    metadata?: { ipAddress?: string; userAgent?: string }
  ): Promise<AuthSessionResult> {
    if (!refreshToken || typeof refreshToken !== 'string') {
      throw new UnauthorizedError('Refresh token required');
    }

    const tokenHash = hashRefreshToken(refreshToken);
    const session = await this.authRepo.findSessionByTokenHash(tokenHash);

    if (!session) {
      throw new UnauthorizedError('Invalid or expired refresh session');
    }

    // Reuse Detection: If session was already revoked, someone is trying to reuse a rotated token
    if (session.revokedAt !== null) {
      logger.warn('Refresh token reuse detected. Revoking all user sessions.', {
        userId: session.userId,
        sessionId: session.id,
      });
      await this.authRepo.revokeAllUserSessions(session.userId);
      throw new UnauthorizedError('Suspicious activity detected. Please authenticate again.');
    }

    // Check expiration
    if (new Date(session.expiresAt) <= new Date()) {
      await this.authRepo.revokeSession(session.id);
      throw new UnauthorizedError('Refresh session expired. Please authenticate again.');
    }

    const user = await this.authRepo.findById(session.userId);
    if (!user || user.status !== 'ACTIVE') {
      await this.authRepo.revokeSession(session.id);
      throw new UnauthorizedError('Account is inactive or suspended');
    }

    // Rotate Refresh Token
    const newRefreshToken = generateRefreshToken();
    const newRefreshTokenHash = hashRefreshToken(newRefreshToken);
    const newExpiresAt = getRefreshTokenExpiryDate();

    await this.authRepo.updateSessionToken(session.id, newRefreshTokenHash, newExpiresAt);

    const accessToken = generateAccessToken({
      id: user.id,
      email: user.email,
      platformRole: user.platformRole,
    });
    const userDto = AuthMapper.toUserResponseDto(user);

    return {
      user: userDto,
      accessToken,
      refreshToken: newRefreshToken,
    };
  }

  async getMe(userId: string): Promise<UserResponseDto> {
    const user = await this.authRepo.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }
    return AuthMapper.toUserResponseDto(user);
  }

  async logout(refreshToken?: string): Promise<void> {
    if (refreshToken) {
      const tokenHash = hashRefreshToken(refreshToken);
      const session = await this.authRepo.findSessionByTokenHash(tokenHash);
      if (session) {
        await this.authRepo.revokeSession(session.id);
      }
    }
  }

  async logoutAll(userId: string): Promise<void> {
    await this.authRepo.revokeAllUserSessions(userId);
  }

  async changePassword(userId: string, data: ChangePasswordDto): Promise<void> {
    const user = await this.authRepo.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    const isCurrentValid = await verifyPassword(data.currentPassword, user.passwordHash);
    if (!isCurrentValid) {
      throw new BadRequestError('Current password is incorrect');
    }

    const newHash = await hashPassword(data.newPassword);
    await this.authRepo.updatePassword(userId, newHash);

    // Atomically revoke all active sessions after password change
    await this.authRepo.revokeAllUserSessions(userId);
  }

  /**
   * Internal trusted global role update helper (never exposed as a public HTTP endpoint).
   * Demoting away from PLATFORM_OWNER revokes active refresh sessions immediately.
   */
  async updatePlatformRole(userId: string, nextRole: PlatformRole): Promise<UserResponseDto> {
    const existing = await this.authRepo.findById(userId);
    if (!existing) {
      throw new NotFoundError('User not found');
    }

    const updated = await this.authRepo.updatePlatformRole(userId, nextRole);
    if (!updated) {
      throw new NotFoundError('User not found');
    }

    if (existing.platformRole === 'PLATFORM_OWNER' && nextRole !== 'PLATFORM_OWNER') {
      await this.authRepo.revokeAllUserSessions(userId);
    }

    return AuthMapper.toUserResponseDto(updated);
  }
}
