import { eq, and, sql } from 'drizzle-orm';
import { db } from '../../../database/db';
import { platformSettings } from '../../../database/schema/platform/platformSettings';
import { ISettingsService } from '../contracts/settings.types';
import { logger } from '../../../common/utils/logger';

export class SettingsService implements ISettingsService {
  constructor(private database = db) {}

  /**
   * Retrieves a setting value for an organization, falling back to defaultValue if unset.
   */
  async get<T = unknown>(organizationId: string, key: string, defaultValue?: T): Promise<T> {
    if (!organizationId || !key) {
      return defaultValue as T;
    }

    const [row] = await this.database
      .select()
      .from(platformSettings)
      .where(
        and(
          eq(platformSettings.organizationId, organizationId),
          eq(platformSettings.key, key)
        )
      );

    if (!row || row.value === undefined || row.value === null) {
      return defaultValue as T;
    }

    return row.value as T;
  }

  /**
   * Sets or updates an organization-scoped setting.
   */
  async set(
    organizationId: string,
    module: string,
    key: string,
    value: unknown
  ): Promise<void> {
    if (!organizationId || !key) {
      throw new Error('SettingsService: organizationId and key are required.');
    }

    const effectiveModule = module || 'system';

    await this.database
      .insert(platformSettings)
      .values({
        organizationId,
        module: effectiveModule,
        key,
        value,
      })
      .onConflictDoUpdate({
        target: [platformSettings.organizationId, platformSettings.module, platformSettings.key],
        set: {
          value,
          updatedAt: new Date(),
        },
      });

    logger.debug(`[SettingsService] Setting updated: "${effectiveModule}.${key}"`, {
      organizationId,
      module: effectiveModule,
      key,
    });
  }

  /**
   * Retrieves all settings belonging to a module for an organization.
   */
  async getModuleSettings(organizationId: string, module: string): Promise<Record<string, unknown>> {
    const rows = await this.database
      .select()
      .from(platformSettings)
      .where(
        and(
          eq(platformSettings.organizationId, organizationId),
          eq(platformSettings.module, module)
        )
      );

    const result: Record<string, unknown> = {};
    for (const r of rows) {
      result[r.key] = r.value;
    }
    return result;
  }

  /**
   * Retrieves all settings for an organization as a flattened key/value dictionary.
   */
  async getAll(organizationId: string): Promise<Record<string, unknown>> {
    const rows = await this.database
      .select()
      .from(platformSettings)
      .where(eq(platformSettings.organizationId, organizationId));

    const result: Record<string, unknown> = {};
    for (const r of rows) {
      result[r.key] = r.value;
    }
    return result;
  }

  /**
   * Deletes a setting.
   */
  async delete(organizationId: string, module: string, key: string): Promise<boolean> {
    const deleted = await this.database
      .delete(platformSettings)
      .where(
        and(
          eq(platformSettings.organizationId, organizationId),
          eq(platformSettings.module, module || 'system'),
          eq(platformSettings.key, key)
        )
      )
      .returning();

    return deleted.length > 0;
  }
}

export const platformSettingsService = new SettingsService();
