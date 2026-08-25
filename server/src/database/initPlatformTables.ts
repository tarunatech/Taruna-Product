import { sql } from 'drizzle-orm';
import { db } from './db';
import { logger } from '../common/utils/logger';

export async function initPlatformTables() {
  logger.info('[Platform] Ensuring platform database tables exist...');

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS platform_audit_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      module TEXT NOT NULL DEFAULT 'system',
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      correlation_id TEXT,
      old_values JSONB,
      new_values JSONB,
      ip_address TEXT,
      user_agent TEXT,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS platform_audit_org_idx ON platform_audit_logs(organization_id);
    CREATE INDEX IF NOT EXISTS platform_audit_org_entity_idx ON platform_audit_logs(organization_id, entity_type, entity_id);
    CREATE INDEX IF NOT EXISTS platform_audit_org_action_idx ON platform_audit_logs(organization_id, action);
    CREATE INDEX IF NOT EXISTS platform_audit_created_at_idx ON platform_audit_logs(created_at);

    CREATE TABLE IF NOT EXISTS platform_sequences (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      key TEXT NOT NULL,
      prefix TEXT NOT NULL DEFAULT '',
      next_number INTEGER NOT NULL DEFAULT 1,
      padding INTEGER NOT NULL DEFAULT 5,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS platform_sequences_org_key_unique_idx ON platform_sequences(organization_id, key);
    CREATE INDEX IF NOT EXISTS platform_sequences_org_idx ON platform_sequences(organization_id);

    CREATE TABLE IF NOT EXISTS platform_settings (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      module TEXT NOT NULL DEFAULT 'system',
      key TEXT NOT NULL,
      value JSONB,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS platform_settings_org_mod_key_unique_idx ON platform_settings(organization_id, module, key);
    CREATE INDEX IF NOT EXISTS platform_settings_org_idx ON platform_settings(organization_id);

    CREATE TABLE IF NOT EXISTS platform_notifications (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      recipient_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'system',
      channel TEXT NOT NULL DEFAULT 'in_app',
      priority TEXT NOT NULL DEFAULT 'normal',
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      read_at TIMESTAMP WITH TIME ZONE,
      metadata JSONB,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS platform_notifications_org_user_read_idx ON platform_notifications(organization_id, recipient_user_id, is_read);
    CREATE INDEX IF NOT EXISTS platform_notifications_org_idx ON platform_notifications(organization_id);

    CREATE TABLE IF NOT EXISTS platform_attachments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      uploaded_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      module TEXT NOT NULL DEFAULT 'system',
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      storage_key TEXT NOT NULL,
      is_public BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS platform_attachments_org_entity_idx ON platform_attachments(organization_id, entity_type, entity_id);
    CREATE INDEX IF NOT EXISTS platform_attachments_org_idx ON platform_attachments(organization_id);

    CREATE TABLE IF NOT EXISTS platform_activities (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      module TEXT NOT NULL DEFAULT 'system',
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      activity_type TEXT NOT NULL DEFAULT 'NOTE',
      title TEXT NOT NULL,
      description TEXT,
      metadata JSONB,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS platform_activities_org_entity_idx ON platform_activities(organization_id, entity_type, entity_id);
    CREATE INDEX IF NOT EXISTS platform_activities_org_idx ON platform_activities(organization_id);
    CREATE INDEX IF NOT EXISTS platform_activities_created_at_idx ON platform_activities(created_at);
  `);

  logger.info('[Platform] Platform database tables verified successfully.');
}
