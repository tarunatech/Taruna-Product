/**
 * Platform Attachment & Storage Service Contracts
 */

export interface AttachmentUploadInput {
  organizationId: string;
  uploadedByUserId?: string | null;
  module: string;
  entityType: string;
  entityId: string;
  filename: string;
  mimeType: string;
  buffer: Buffer;
  isPublic?: boolean;
}

export interface AttachmentRecord {
  id: string;
  organizationId: string;
  uploadedByUserId?: string | null;
  module: string;
  entityType: string;
  entityId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  isPublic: boolean;
  createdAt: Date | string;
}

export interface IStorageProvider {
  save(key: string, buffer: Buffer, mimeType: string): Promise<string>;
  read(key: string): Promise<Buffer>;
  delete(key: string): Promise<boolean>;
  exists(key: string): Promise<boolean>;
}

export interface IAttachmentService {
  upload(input: AttachmentUploadInput): Promise<AttachmentRecord>;
  getById(id: string, organizationId: string): Promise<AttachmentRecord | null>;
  listByEntity(
    organizationId: string,
    entityType: string,
    entityId: string
  ): Promise<AttachmentRecord[]>;
  download(id: string, organizationId: string): Promise<{ buffer: Buffer; attachment: AttachmentRecord }>;
  delete(id: string, organizationId: string): Promise<boolean>;
}
