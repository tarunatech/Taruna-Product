/**
 * TarunaERP File & Storage Service Contracts
 */

export type FileStorageProvider = 'local' | 's3' | 'minio' | 'gcs';

export interface UploadFileInput {
  organizationId: string;
  userId: string;
  module: string;
  entityType: string;
  entityId: string;
  filename: string;
  mimeType: string;
  buffer: Buffer | NodeJS.ReadableStream;
  sizeBytes: number;
  isPublic?: boolean;
}

export interface FileMetadataDto {
  id: string;
  organizationId: string;
  uploadedById?: string;
  module: string;
  entityType: string;
  entityId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  url?: string;
  isPublic: boolean;
  createdAt: Date | string;
}

export interface IFileService {
  upload(input: UploadFileInput): Promise<FileMetadataDto>;
  getMetadata(fileId: string, organizationId: string): Promise<FileMetadataDto | null>;
  getSignedUrl(fileId: string, organizationId: string, expiresInSeconds?: number): Promise<string>;
  downloadStream(fileId: string, organizationId: string): Promise<{
    stream: NodeJS.ReadableStream;
    mimeType: string;
    filename: string;
  }>;
  delete(fileId: string, organizationId: string): Promise<boolean>;
}
