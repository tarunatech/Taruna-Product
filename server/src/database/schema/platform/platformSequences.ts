import { pgTable, text, timestamp, uuid, integer, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { organizations } from '../organization/organizations';

export const platformSequences = pgTable(
  'platform_sequences',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    key: text('key').notNull(),
    prefix: text('prefix').default('').notNull(),
    nextNumber: integer('next_number').default(1).notNull(),
    padding: integer('padding').default(5).notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    orgKeyUniqueIdx: uniqueIndex('platform_sequences_org_key_unique_idx').on(
      table.organizationId,
      table.key
    ),
    orgIdx: index('platform_sequences_org_idx').on(table.organizationId),
  })
);

export type PlatformSequenceEntity = typeof platformSequences.$inferSelect;
export type NewPlatformSequenceEntity = typeof platformSequences.$inferInsert;
