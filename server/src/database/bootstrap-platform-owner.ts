import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db, pool } from './db';
import { users, PlatformRole } from './schema';
import { logger } from '../common/utils/logger';

const PLATFORM_OWNER_BOOTSTRAP_LOCK_KEY = 'taruna_erp:bootstrap_platform_owner';

export interface BootstrapPlatformOwnerOptions {
  email?: string;
}

export interface BootstrapPlatformOwnerResult {
  userId: string;
  email: string;
  platformRole: PlatformRole;
  promoted: boolean;
  alreadyPlatformOwner: boolean;
}

const emailSchema = z.string().trim().email('A valid email address is required');

/**
 * Resolves and validates the target email for initial Platform Owner bootstrap.
 * Requires explicit configuration (never defaults to hardcoded credentials or tenant roles).
 */
export function resolveBootstrapEmail(options?: BootstrapPlatformOwnerOptions): string {
  const rawEmail = (options?.email ?? process.env.PLATFORM_OWNER_EMAIL ?? '').trim();
  if (!rawEmail) {
    throw new Error(
      'PLATFORM_OWNER_EMAIL is not configured. Register the operator account first, set PLATFORM_OWNER_EMAIL, then run `npm --prefix server run platform:bootstrap-owner`.'
    );
  }

  const parsed = emailSchema.safeParse(rawEmail);
  if (!parsed.success) {
    throw new Error(
      'Invalid PLATFORM_OWNER_EMAIL configuration. Provide a single valid email address.'
    );
  }

  return parsed.data.toLowerCase();
}

/**
 * Concurrency-safe, idempotent bootstrap for the single initial `PLATFORM_OWNER`.
 * Uses a PostgreSQL transaction + transaction-scoped advisory lock (`pg_advisory_xact_lock`)
 * so concurrent invocations targeting different users strictly serialize and cannot promote
 * multiple Platform Owners.
 */
export async function bootstrapPlatformOwner(
  options?: BootstrapPlatformOwnerOptions
): Promise<BootstrapPlatformOwnerResult> {
  const normalizedEmail = resolveBootstrapEmail(options);

  return await db.transaction(async (tx) => {
    // Serialize all concurrent bootstrap executions across database connections until commit/rollback
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext(${PLATFORM_OWNER_BOOTSTRAP_LOCK_KEY}))`
    );

    const [targetUser] = await tx
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (!targetUser) {
      throw new Error(
        `Target user "${normalizedEmail}" does not exist. Register the account normally before running Platform Owner bootstrap.`
      );
    }

    if (targetUser.status !== 'ACTIVE') {
      throw new Error(
        `Target user "${normalizedEmail}" has status "${targetUser.status}". Only an ACTIVE account can be bootstrapped as PLATFORM_OWNER.`
      );
    }

    const existingOwners = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.platformRole, 'PLATFORM_OWNER'));

    const anotherOwnerExists = existingOwners.some((owner) => owner.id !== targetUser.id);
    if (anotherOwnerExists) {
      throw new Error(
        'Another account is already configured as PLATFORM_OWNER. Single-owner bootstrap refuses to promote a second Platform Owner.'
      );
    }

    if (targetUser.platformRole === 'PLATFORM_OWNER') {
      return {
        userId: targetUser.id,
        email: targetUser.email,
        platformRole: 'PLATFORM_OWNER',
        promoted: false,
        alreadyPlatformOwner: true,
      };
    }

    const [updated] = await tx
      .update(users)
      .set({
        platformRole: 'PLATFORM_OWNER',
        updatedAt: new Date(),
      })
      .where(eq(users.id, targetUser.id))
      .returning();

    return {
      userId: updated.id,
      email: updated.email,
      platformRole: updated.platformRole,
      promoted: true,
      alreadyPlatformOwner: false,
    };
  });
}

function parseCliEmailArg(argv: string[]): string | undefined {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--email=')) {
      return arg.slice('--email='.length);
    }
    if (arg === '--email' && argv[i + 1]) {
      return argv[i + 1];
    }
  }
  return undefined;
}

if (require.main === module) {
  const cliEmail = parseCliEmailArg(process.argv.slice(2));
  bootstrapPlatformOwner({ email: cliEmail })
    .then((result) => {
      if (result.alreadyPlatformOwner) {
        logger.info(
          `[BootstrapPlatformOwner] User "${result.email}" is already PLATFORM_OWNER (no changes applied).`
        );
      } else {
        logger.info(
          `[BootstrapPlatformOwner] Promoted user "${result.email}" (${result.userId}) to PLATFORM_OWNER.`
        );
      }
    })
    .catch((err) => {
      logger.error(`[BootstrapPlatformOwner] Failed: ${err?.message || 'Unknown error'}`);
      process.exitCode = 1;
    })
    .finally(async () => {
      await pool.end();
    });
}
