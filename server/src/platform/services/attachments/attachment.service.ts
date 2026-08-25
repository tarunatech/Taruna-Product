import { eq, and, desc } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db } from '../../../database/db';
import { platformAttachments } from '../../../database/schema/platform/platformAttachments';
import {
  IAttachmentService,
  IStorageProvider,
  AttachmentUploadInput,
  AttachmentRecord,
} from '../contracts/attachment.types';
import { logger } from '../../../common/utils/logger';

/**
 * In-Memory / Dev Local Storage Provider
 */
export class LocalStorageProvider implements IStorageProvider {
  private storage = new Map<string, { buffer: Buffer; mimeType: string }>();

  async save(key: string, buffer: Buffer, mimeType: string): Promise<string> {
    this.storage.set(key, { buffer, mimeType });
    return key;
  }

  async read(key: string): Promise<Buffer> {
    const item = this.storage.get(key);
    if (!item) {
      throw new Error(`Storage item "${key}" not found.`);
    }
    return item.buffer;
  }

  async delete(key: string): Promise<boolean> {
    return this.storage.delete(key);
  }

  async exists(key: string): Promise<boolean> {
    return this.storage.has(key);
  }
}

export class AttachmentService implements IAttachmentService {
  constructor(
    private database = db,
    private storageProvider: IStorageProvider = new LocalStorageProvider()
  ) {}

  async upload(input: AttachmentUploadInput): Promise<AttachmentRecord> {
    if (!input.organizationId || !input.entityType || !input.entityId || !input.filename) {
      throw new Error('AttachmentService: organizationId, entityType, entityId, and filename are required.');
    }

    const storageKey = `org_${input.organizationId}/${input.module || 'system'}/${input.entityType}/${input.entityId}_${randomUUID()}_${input.filename}`;
    const sizeBytes = input.buffer.length;

    await this.storageProvider.save(storageKey, input.buffer, input.mimeType);

    const [saved] = await this.database
      .insert(platformAttachments)
      .values({
        organizationId: input.organizationId,
        uploadedByUserId: input.uploadedByUserId ?? null,
        module: input.module || 'system',
        entityType: input.entityType,
        entityId: input.entityId,
        filename: input.filename,
        mimeType: input.mimeType,
        sizeBytes,
        storageKey,
        isPublic: input.isPublic || false,
      })
      .returning();

    logger.debug(`[AttachmentService] Uploaded attachment "${input.filename}" (${sizeBytes} bytes)`, {
      organizationId: input.organizationId,
      entityType: input.entityType,
      entityId: input.entityId,
      attachmentId: saved.id,
    });

    return {
      id: saved.id,
      organizationId: saved.organizationId,
      uploadedByUserId: saved.uploadedByUserId,
      module: saved.module,
      entityType: saved.entityType,
      entityId: saved.entityId,
      filename: saved.filename,
      mimeType: saved.mimeType,
      sizeBytes: saved.sizeBytes,
      storageKey: saved.storageKey,
      isPublic: saved.isPublic,
      createdAt: saved.createdAt,
    };
  }

  async getById(id: string, organizationId: string): Promise<AttachmentRecord | null> {
    const [row] = await this.database
      .select()
      .from(platformAttachments)
      .where(
        and(
          eq(platformAttachments.id, id),
          eq(platformAttachments.organizationId, organizationId)
        )
      );

    if (!row) return null;

    return {
      id: row.id,
      organizationId: row.organizationId,
      uploadedByUserId: row.uploadedByUserId,
      module: row.module,
      entityType: row.entityType,
      entityId: row.entityId,
      filename: row.filename,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      storageKey: row.storageKey,
      isPublic: row.isPublic,
      createdAt: row.createdAt,
    };
  }

  async listByEntity(
    organizationId: string,
    entityType: string,
    entityId: string
  ): Promise<AttachmentRecord[]> {
    const rows = await this.database
      .select()
      .from(platformAttachments)
      .where(
        and(
          eq(platformAttachments.organizationId, organizationId),
          eq(platformAttachments.entityType, entityType),
          eq(platformAttachments.entityId, entityId)
        )
      )
      .orderBy(desc(platformAttachments.createdAt));

    return rows.map((r) => ({
      id: r.id,
      organizationId: r.organizationId,
      uploadedByUserId: r.uploadedByUserId,
      module: r.module,
      entityType: r.entityType,
      entityId: r.entityId,
      filename: r.filename,
      mimeType: r.mimeType,
      sizeBytes: r.sizeBytes,
      storageKey: r.storageKey,
      isPublic: r.isPublic,
      createdAt: r.createdAt,
    }));
  }

  async download(id: string, organizationId: string): Promise<{ buffer: Buffer; attachment: AttachmentRecord }> {
    const attachment = await this.getById(id, organizationId);
    if (!attachment) {
      throw new Error(`Attachment with ID "${id}" was not found.`);
    }

    const buffer = await this.storageProvider.read(attachment.storageKey);
    return { buffer, attachment };
  }

  async delete(id: string, organizationId: string): Promise<boolean> {
    const attachment = await this.getById(id, organizationId);
    if (!attachment) {
      return false;
    }

    await this.storageProvider.delete(attachment.storageKey);

    const deleted = await this.database
      .delete(platformAttachments)
      .where(
        and(
          eq(platformAttachments.id, id),
          eq(platformAttachments.organizationId, organizationId)
        )
      )
      .returning();

    return deleted.length > 0;
  }
}

export const platformAttachmentService = new AttachmentService();
