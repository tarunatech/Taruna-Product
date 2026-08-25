import { pgTable, text, timestamp, uuid, boolean, integer, index } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';
import { users } from '../auth/users';

export const platformAttachments = pgTable(
  'platform_attachments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    uploadedByUserId: uuid('uploaded_by_user_id')
      .references(() => users.id, { onDelete: 'set null' }),
    module: text('module').default('system').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    filename: text('filename').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    storageKey: text('storage_key').notNull(),
    isPublic: boolean('is_public').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    orgEntityIdx: index('platform_attachments_org_entity_idx').on(
      table.organizationId,
      table.entityType,
      table.entityId
    ),
    orgIdx: index('platform_attachments_org_idx').on(table.organizationId),
  })
);

export type PlatformAttachmentEntity = typeof platformAttachments.$inferSelect;
export type NewPlatformAttachmentEntity = typeof platformAttachments.$inferInsert;
