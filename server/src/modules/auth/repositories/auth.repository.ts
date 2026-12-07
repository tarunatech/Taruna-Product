import { eq, and, isNull } from 'drizzle-orm';
import { db } from '../../../database/db';
import { users, UserEntity, NewUserEntity, PlatformRole } from '../../../database/schema';
import { sessions, SessionEntity, NewSessionEntity } from '../../../database/schema';

export class AuthRepository {
  async findByEmail(email: string): Promise<UserEntity | undefined> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase().trim()))
      .limit(1);
    return user;
  }

  async findById(id: string): Promise<UserEntity | undefined> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return user;
  }

  async create(data: NewUserEntity): Promise<UserEntity> {
    const [createdUser] = await db
      .insert(users)
      .values({
        ...data,
        email: data.email.toLowerCase().trim(),
      })
      .returning();
    return createdUser;
  }

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    await db
      .update(users)
      .set({
        passwordHash,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  }

  async updateLastLogin(userId: string): Promise<void> {
    await db
      .update(users)
      .set({
        lastLoginAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  }

  async updatePlatformRole(userId: string, platformRole: PlatformRole): Promise<UserEntity | undefined> {
    const [updated] = await db
      .update(users)
      .set({
        platformRole,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return updated;
  }

  // Session Management
  async createSession(data: NewSessionEntity): Promise<SessionEntity> {
    const [session] = await db.insert(sessions).values(data).returning();
    return session;
  }

  async findSessionByTokenHash(tokenHash: string): Promise<SessionEntity | undefined> {
    const [session] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.refreshTokenHash, tokenHash))
      .limit(1);
    return session;
  }

  async updateSessionToken(
    sessionId: string,
    newHash: string,
    newExpiresAt: Date
  ): Promise<SessionEntity | undefined> {
    const [session] = await db
      .update(sessions)
      .set({
        refreshTokenHash: newHash,
        expiresAt: newExpiresAt,
        lastUsedAt: new Date(),
      })
      .where(eq(sessions.id, sessionId))
      .returning();
    return session;
  }

  async revokeSession(sessionId: string): Promise<void> {
    await db
      .update(sessions)
      .set({
        revokedAt: new Date(),
      })
      .where(eq(sessions.id, sessionId));
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    await db
      .update(sessions)
      .set({
        revokedAt: new Date(),
      })
      .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
  }
}
