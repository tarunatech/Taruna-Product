# Platform File & Storage Service Contract

**Date:** 2026-08-20  
**Status:** Approved Architecture Contract  
**Layer:** Platform File & Object Storage Abstraction

---

## 1. Storage Abstraction Principle

Business modules (CRM, Sales, Accounting, HR) frequently handle binary files such as invoice PDFs, receipts, customer avatars, product images, and signed contracts.

### Golden Rule:
> **Business modules must NEVER directly depend on AWS S3, MinIO, Cloudinary, Google Cloud Storage, or direct Node.js `fs` filesystem access.**  
> All file operations MUST interact through the Platform's `FileService` interface.

```
+-------------------------------------------------------------+
|                      Business Modules                       |
|           (Sales Invoices, HR Payslips, CRM Deals)          |
+-------------------------------------------------------------+
                              |
                              | Consumes IFileService Contract
                              v
+-------------------------------------------------------------+
|                 PLATFORM FILE SERVICE LAYER                 |
|   (Metadata DB, Access Control, MIME Validation, Signed URLs)|
+-------------------------------------------------------------+
                              |
              +---------------+---------------+
              |                               |
              v                               v
+-----------------------------+ +-----------------------------+
|  Local Storage Provider     | | Cloud Storage Provider      |
|  (Development / Testing)    | | (AWS S3 / MinIO / GCS)      |
+-----------------------------+ +-----------------------------+
```

---

## 2. File Metadata Schema Contract

Every uploaded file is indexed in the Platform `files` table to guarantee tenant isolation and auditability.

```typescript
import { pgTable, text, timestamp, uuid, integer, boolean } from 'drizzle-orm/pg-core';
import { organizations } from './organizations';
import { users } from './users';

export const files = pgTable('files', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  uploadedById: uuid('uploaded_by_id').references(() => users.id, { onDelete: 'set null' }),
  module: text('module').notNull(),                  // e.g. 'sales', 'accounting', 'hr'
  entityType: text('entity_type').notNull(),          // e.g. 'invoice', 'receipt', 'avatar'
  entityId: text('entity_id').notNull(),              // ID of the parent record
  originalName: text('original_name').notNull(),      // Original user filename (e.g. "invoice_1001.pdf")
  mimeType: text('mime_type').notNull(),              // e.g. "application/pdf", "image/png"
  sizeBytes: integer('size_bytes').notNull(),         // File size in bytes
  storageProvider: text('storage_provider').notNull(),// 'local', 's3', 'minio'
  storageKey: text('storage_key').notNull().unique(), // Internal blob identifier / path
  isPublic: boolean('is_public').default(false).notNull(), // If true, accessible without signed token
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
```

---

## 3. Platform FileService Interface Contract

```typescript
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
  module: string;
  entityType: string;
  entityId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  createdAt: string;
}

export interface IFileService {
  /** Upload a file stream/buffer and persist metadata */
  upload(input: UploadFileInput): Promise<FileMetadataDto>;

  /** Get metadata of a file by ID */
  getMetadata(fileId: string, organizationId: string): Promise<FileMetadataDto | null>;

  /** Generate a time-limited secure download / preview URL */
  getSignedUrl(fileId: string, organizationId: string, expiresInSeconds?: number): Promise<string>;

  /** Stream file contents for internal processing or download */
  downloadStream(fileId: string, organizationId: string): Promise<{ stream: NodeJS.ReadableStream; mimeType: string; filename: string }>;

  /** Delete a file and its underlying binary storage */
  delete(fileId: string, organizationId: string): Promise<boolean>;
}
```

---

## 4. Usage Example in a Business Module

```typescript
export class InvoiceService {
  constructor(private fileService: IFileService) {}

  async attachReceipt(invoiceId: string, fileBuffer: Buffer, originalName: string, context: RequestContext) {
    const uploaded = await this.fileService.upload({
      organizationId: context.organizationId,
      userId: context.userId,
      module: 'accounting',
      entityType: 'invoice_receipt',
      entityId: invoiceId,
      filename: originalName,
      mimeType: 'application/pdf',
      buffer: fileBuffer,
      sizeBytes: fileBuffer.length,
      isPublic: false,
    });

    return { receiptId: uploaded.id, viewUrl: uploaded.url };
  }
}
```

---

## 5. Security & Isolation Controls

1. **Tenant Isolation:** Every file download or signed URL generation enforces `WHERE id = fileId AND organization_id = currentOrgId`.
2. **Signed URLs:** Private files are never served with permanent public URLs. Time-limited signed URLs (default 15 minutes) are generated dynamically.
3. **MIME Whitelisting:** The Platform file pipeline rejects executable files (`.exe`, `.sh`, `.bat`) and validates magic bytes before persisting to object storage.
