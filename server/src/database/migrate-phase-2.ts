import { pool } from './db';
import { logger } from '../common/utils/logger';

async function migratePhase2() {
  const client = await pool.connect();
  try {
    logger.info('Running Phase 2 database schema synchronization...');

    await client.query(`
      -- 1. Ensure Users table has Phase 2 columns
      CREATE TABLE IF NOT EXISTS "users" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "email" text NOT NULL UNIQUE,
        "password_hash" text NOT NULL,
        "first_name" text NOT NULL,
        "last_name" text NOT NULL,
        "status" text DEFAULT 'ACTIVE' NOT NULL,
        "email_verified_at" timestamp,
        "last_login_at" timestamp,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );

      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password_hash" text;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "first_name" text;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "last_name" text;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'ACTIVE';
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email_verified_at" timestamp;
      ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "last_login_at" timestamp;

      DO $$ 
      BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='password') THEN
          UPDATE "users" SET "password_hash" = "password" WHERE "password_hash" IS NULL;
          ALTER TABLE "users" ALTER COLUMN "password" DROP NOT NULL;
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='name') THEN
          UPDATE "users" SET "first_name" = split_part("name", ' ', 1) WHERE "first_name" IS NULL;
          UPDATE "users" SET "last_name" = COALESCE(nullif(substr("name", length(split_part("name", ' ', 1)) + 2), ''), '') WHERE "last_name" IS NULL;
          ALTER TABLE "users" ALTER COLUMN "name" DROP NOT NULL;
        END IF;
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='role') THEN
          ALTER TABLE "users" ALTER COLUMN "role" DROP NOT NULL;
        END IF;
      END $$;

      UPDATE "users" SET "first_name" = 'User' WHERE "first_name" IS NULL OR "first_name" = '';
      UPDATE "users" SET "last_name" = '' WHERE "last_name" IS NULL;
      UPDATE "users" SET "password_hash" = '$2a$10$e8Z4wZ7Wc6s8N4w9Q4u9e.7k3.1' WHERE "password_hash" IS NULL;

      ALTER TABLE "users" ALTER COLUMN "password_hash" SET NOT NULL;
      ALTER TABLE "users" ALTER COLUMN "first_name" SET NOT NULL;
      ALTER TABLE "users" ALTER COLUMN "last_name" SET NOT NULL;
      ALTER TABLE "users" ALTER COLUMN "status" SET NOT NULL;

      -- 2. Ensure Organizations table exists
      CREATE TABLE IF NOT EXISTS "organizations" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "name" text NOT NULL,
        "slug" text NOT NULL UNIQUE,
        "currency" text DEFAULT 'USD' NOT NULL,
        "timezone" text DEFAULT 'UTC' NOT NULL,
        "status" text DEFAULT 'ACTIVE' NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );

      -- 3. Ensure Organization Memberships table exists
      CREATE TABLE IF NOT EXISTS "organization_memberships" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE CASCADE NOT NULL,
        "user_id" uuid REFERENCES "users"("id") ON DELETE CASCADE NOT NULL,
        "status" text DEFAULT 'ACTIVE' NOT NULL,
        "joined_at" timestamp DEFAULT now() NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );

      CREATE INDEX IF NOT EXISTS "org_membership_org_id_idx" ON "organization_memberships" ("organization_id");
      CREATE INDEX IF NOT EXISTS "org_membership_user_id_idx" ON "organization_memberships" ("user_id");
      CREATE UNIQUE INDEX IF NOT EXISTS "org_membership_org_user_unique_idx" ON "organization_memberships" ("organization_id", "user_id");

      -- 4. Ensure Sessions table exists
      CREATE TABLE IF NOT EXISTS "sessions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "user_id" uuid REFERENCES "users"("id") ON DELETE CASCADE NOT NULL,
        "refresh_token_hash" text NOT NULL,
        "expires_at" timestamp NOT NULL,
        "revoked_at" timestamp,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "last_used_at" timestamp DEFAULT now() NOT NULL,
        "ip_address" text,
        "user_agent" text
      );

      CREATE INDEX IF NOT EXISTS "sessions_user_id_idx" ON "sessions" ("user_id");
      CREATE INDEX IF NOT EXISTS "sessions_token_hash_idx" ON "sessions" ("refresh_token_hash");
    `);

    logger.info('✅ Phase 2 database schema synchronization completed.');
  } catch (error) {
    logger.error('❌ Phase 2 schema migration error:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

migratePhase2();
