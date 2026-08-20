import { eq } from 'drizzle-orm';
import { db } from '../../../database/db';
import { users, UserEntity, NewUserEntity } from '../../../database/schema/users';

export class AuthRepository {
  async findByEmail(email: string): Promise<UserEntity | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email.toLowerCase()));
    return user;
  }

  async findById(id: string): Promise<UserEntity | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async create(data: NewUserEntity): Promise<UserEntity> {
    const [createdUser] = await db
      .insert(users)
      .values({
        ...data,
        email: data.email.toLowerCase(),
      })
      .returning();
    return createdUser;
  }
}
