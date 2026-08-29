import { pool } from './db';
import { logger } from '../common/utils/logger';

async function migratePhase3() {
  const client = await pool.connect();
  try {
    logger.info('Running Phase 3 RBAC database schema synchronization...');

    await client.query(`
      -- 1. Create Roles table
      CREATE TABLE IF NOT EXISTS "roles" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE CASCADE NOT NULL,
        "name" text NOT NULL,
        "slug" text NOT NULL,
        "description" text,
        "is_system" boolean DEFAULT false NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );

      CREATE INDEX IF NOT EXISTS "roles_org_id_idx" ON "roles" ("organization_id");
      CREATE UNIQUE INDEX IF NOT EXISTS "roles_org_slug_unique_idx" ON "roles" ("organization_id", "slug");

      -- 2. Create Permissions catalog table
      CREATE TABLE IF NOT EXISTS "permissions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "key" text NOT NULL UNIQUE,
        "name" text NOT NULL,
        "description" text,
        "module" text NOT NULL,
        "resource" text NOT NULL,
        "action" text NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );

      CREATE INDEX IF NOT EXISTS "permissions_key_idx" ON "permissions" ("key");
      CREATE INDEX IF NOT EXISTS "permissions_module_idx" ON "permissions" ("module");

      -- 3. Create Role Permissions join table
      CREATE TABLE IF NOT EXISTS "role_permissions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "role_id" uuid REFERENCES "roles"("id") ON DELETE CASCADE NOT NULL,
        "permission_id" uuid REFERENCES "permissions"("id") ON DELETE CASCADE NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );

      CREATE INDEX IF NOT EXISTS "role_permissions_role_id_idx" ON "role_permissions" ("role_id");
      CREATE INDEX IF NOT EXISTS "role_permissions_permission_id_idx" ON "role_permissions" ("permission_id");
      CREATE UNIQUE INDEX IF NOT EXISTS "role_permissions_role_perm_unique_idx" ON "role_permissions" ("role_id", "permission_id");

      -- 4. Create Organization Membership Roles join table
      CREATE TABLE IF NOT EXISTS "organization_membership_roles" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "membership_id" uuid REFERENCES "organization_memberships"("id") ON DELETE CASCADE NOT NULL,
        "role_id" uuid REFERENCES "roles"("id") ON DELETE CASCADE NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );

      CREATE INDEX IF NOT EXISTS "org_membership_roles_membership_id_idx" ON "organization_membership_roles" ("membership_id");
      CREATE INDEX IF NOT EXISTS "org_membership_roles_role_id_idx" ON "organization_membership_roles" ("role_id");
      CREATE UNIQUE INDEX IF NOT EXISTS "org_membership_roles_unique_idx" ON "organization_membership_roles" ("membership_id", "role_id");
    `);

    logger.info('✅ Phase 3 RBAC database schema synchronization completed successfully.');
  } catch (error) {
    logger.error('❌ Phase 3 schema migration error:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

migratePhase3();
