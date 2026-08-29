import { eq, and, sql } from 'drizzle-orm';
import { db } from '../../../database/db';
import { platformSequences } from '../../../database/schema/platform/platformSequences';
import {
  ISequenceService,
  SequenceNextInput,
  SequenceConfig,
} from '../contracts/sequence.types';
import { logger } from '../../../common/utils/logger';

export class SequenceService implements ISequenceService {
  constructor(private database = db) {}

  /**
   * Atomically generates and formats the next sequential document number for a tenant.
   * e.g. "SO-00001", "QT-00123"
   */
  async next(input: SequenceNextInput): Promise<string> {
    const {
      organizationId,
      key,
      prefix = '',
      startingNumber = 1,
      padding = 5,
    } = input;

    if (!organizationId || !key) {
      throw new Error('SequenceService: organizationId and key are required.');
    }

    const nextVal = startingNumber + 1;

    // Atomic PostgreSQL UPSERT with row increment
    const result = await this.database.execute(sql`
      INSERT INTO platform_sequences (id, organization_id, key, prefix, next_number, padding, updated_at)
      VALUES (gen_random_uuid(), ${organizationId}, ${key}, ${prefix}, ${nextVal}, ${padding}, NOW())
      ON CONFLICT (organization_id, key)
      DO UPDATE SET
        next_number = platform_sequences.next_number + 1,
        updated_at = NOW()
      RETURNING prefix, (next_number - 1) as issued_number, padding;
    `);

    const row = result.rows[0] as {
      prefix: string;
      issued_number: string | number;
      padding: number;
    };

    const effectivePrefix = row.prefix !== undefined ? row.prefix : prefix;
    const issuedNumber = Number(row.issued_number);
    const effectivePadding = Number(row.padding || padding);

    const formattedNumber = String(issuedNumber).padStart(effectivePadding, '0');
    const fullSequence = `${effectivePrefix}${formattedNumber}`;

    logger.debug(`[SequenceService] Generated sequence "${fullSequence}" for key "${key}"`, {
      organizationId,
      key,
      issuedNumber,
    });

    return fullSequence;
  }

  /**
   * Previews the next number without incrementing the sequence.
   */
  async preview(organizationId: string, key: string): Promise<string> {
    const [existing] = await this.database
      .select()
      .from(platformSequences)
      .where(
        and(
          eq(platformSequences.organizationId, organizationId),
          eq(platformSequences.key, key)
        )
      );

    if (!existing) {
      return '00001';
    }

    const formatted = String(existing.nextNumber).padStart(existing.padding, '0');
    return `${existing.prefix}${formatted}`;
  }

  /**
   * Configures or resets sequence parameters for an organization.
   */
  async configure(
    organizationId: string,
    key: string,
    config: { prefix?: string; nextNumber?: number; padding?: number }
  ): Promise<SequenceConfig> {
    const existing = await this.getConfig(organizationId, key);

    if (existing) {
      const [updated] = await this.database
        .update(platformSequences)
        .set({
          prefix: config.prefix !== undefined ? config.prefix : existing.prefix,
          nextNumber: config.nextNumber !== undefined ? config.nextNumber : existing.nextNumber,
          padding: config.padding !== undefined ? config.padding : existing.padding,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(platformSequences.organizationId, organizationId),
            eq(platformSequences.key, key)
          )
        )
        .returning();

      return {
        key: updated.key,
        prefix: updated.prefix,
        nextNumber: updated.nextNumber,
        padding: updated.padding,
        updatedAt: updated.updatedAt,
      };
    } else {
      const [created] = await this.database
        .insert(platformSequences)
        .values({
          organizationId,
          key,
          prefix: config.prefix || '',
          nextNumber: config.nextNumber || 1,
          padding: config.padding || 5,
        })
        .returning();

      return {
        key: created.key,
        prefix: created.prefix,
        nextNumber: created.nextNumber,
        padding: created.padding,
        updatedAt: created.updatedAt,
      };
    }
  }

  /**
   * Retrieves current sequence configuration for an organization and key.
   */
  async getConfig(organizationId: string, key: string): Promise<SequenceConfig | null> {
    const [row] = await this.database
      .select()
      .from(platformSequences)
      .where(
        and(
          eq(platformSequences.organizationId, organizationId),
          eq(platformSequences.key, key)
        )
      );

    if (!row) return null;

    return {
      key: row.key,
      prefix: row.prefix,
      nextNumber: row.nextNumber,
      padding: row.padding,
      updatedAt: row.updatedAt,
    };
  }
}

export const platformSequenceService = new SequenceService();
