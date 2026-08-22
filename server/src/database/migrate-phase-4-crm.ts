import { pool } from './db';
import { logger } from '../common/utils/logger';

async function migratePhase4CRM() {
  const client = await pool.connect();
  try {
    logger.info('Running Phase 4 CRM database schema synchronization...');

    await client.query(`
      -- 1. Create Leads table
      CREATE TABLE IF NOT EXISTS "leads" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE CASCADE NOT NULL,
        "lead_number" text NOT NULL,
        "title" text NOT NULL,
        "first_name" text NOT NULL,
        "last_name" text,
        "company_name" text,
        "email" text,
        "phone" text,
        "source" text DEFAULT 'WEBSITE' NOT NULL,
        "status" text DEFAULT 'NEW' NOT NULL,
        "assigned_to_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "estimated_value" double precision DEFAULT 0 NOT NULL,
        "currency" text DEFAULT 'USD' NOT NULL,
        "description" text,
        "requirement_details" text,
        "expected_close_date" timestamp,
        "converted_customer_id" uuid REFERENCES "customers"("id") ON DELETE SET NULL,
        "converted_contact_id" uuid,
        "converted_opportunity_id" uuid,
        "created_by_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );

      CREATE INDEX IF NOT EXISTS "leads_org_id_idx" ON "leads" ("organization_id");
      CREATE UNIQUE INDEX IF NOT EXISTS "leads_org_lead_number_unique_idx" ON "leads" ("organization_id", "lead_number");
      CREATE INDEX IF NOT EXISTS "leads_org_status_idx" ON "leads" ("organization_id", "status");
      CREATE INDEX IF NOT EXISTS "leads_org_assigned_idx" ON "leads" ("organization_id", "assigned_to_id");

      -- 2. Create Opportunities table
      CREATE TABLE IF NOT EXISTS "opportunities" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE CASCADE NOT NULL,
        "opportunity_number" text NOT NULL,
        "name" text NOT NULL,
        "lead_id" uuid REFERENCES "leads"("id") ON DELETE SET NULL,
        "customer_id" uuid REFERENCES "customers"("id") ON DELETE SET NULL,
        "contact_id" uuid,
        "stage" text DEFAULT 'QUALIFICATION' NOT NULL,
        "assigned_to_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "expected_value" double precision DEFAULT 0 NOT NULL,
        "probability" double precision DEFAULT 20 NOT NULL,
        "currency" text DEFAULT 'USD' NOT NULL,
        "expected_close_date" timestamp,
        "description" text,
        "created_by_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );

      CREATE INDEX IF NOT EXISTS "opportunities_org_id_idx" ON "opportunities" ("organization_id");
      CREATE UNIQUE INDEX IF NOT EXISTS "opportunities_org_number_unique_idx" ON "opportunities" ("organization_id", "opportunity_number");
      CREATE INDEX IF NOT EXISTS "opportunities_org_stage_idx" ON "opportunities" ("organization_id", "stage");
      CREATE INDEX IF NOT EXISTS "opportunities_org_customer_idx" ON "opportunities" ("organization_id", "customer_id");

      -- 3. Create Contacts table
      CREATE TABLE IF NOT EXISTS "contacts" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE CASCADE NOT NULL,
        "customer_id" uuid REFERENCES "customers"("id") ON DELETE CASCADE NOT NULL,
        "name" text NOT NULL,
        "email" text,
        "phone" text,
        "role_title" text,
        "department" text,
        "is_primary" boolean DEFAULT false NOT NULL,
        "notes" text,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );

      CREATE INDEX IF NOT EXISTS "contacts_org_id_idx" ON "contacts" ("organization_id");
      CREATE INDEX IF NOT EXISTS "contacts_org_customer_idx" ON "contacts" ("organization_id", "customer_id");

      -- 4. Create Activities table
      CREATE TABLE IF NOT EXISTS "activities" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE CASCADE NOT NULL,
        "type" text DEFAULT 'NOTE' NOT NULL,
        "subject" text NOT NULL,
        "description" text,
        "lead_id" uuid REFERENCES "leads"("id") ON DELETE CASCADE,
        "opportunity_id" uuid REFERENCES "opportunities"("id") ON DELETE CASCADE,
        "customer_id" uuid REFERENCES "customers"("id") ON DELETE CASCADE,
        "contact_id" uuid REFERENCES "contacts"("id") ON DELETE CASCADE,
        "performed_by_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "activity_date" timestamp DEFAULT now() NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );

      CREATE INDEX IF NOT EXISTS "activities_org_id_idx" ON "activities" ("organization_id");
      CREATE INDEX IF NOT EXISTS "activities_org_lead_idx" ON "activities" ("organization_id", "lead_id");
      CREATE INDEX IF NOT EXISTS "activities_org_opportunity_idx" ON "activities" ("organization_id", "opportunity_id");
      CREATE INDEX IF NOT EXISTS "activities_org_customer_idx" ON "activities" ("organization_id", "customer_id");

      -- 5. Create Followups table
      CREATE TABLE IF NOT EXISTS "followups" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "organization_id" uuid REFERENCES "organizations"("id") ON DELETE CASCADE NOT NULL,
        "title" text NOT NULL,
        "notes" text,
        "scheduled_at" timestamp NOT NULL,
        "status" text DEFAULT 'PENDING' NOT NULL,
        "priority" text DEFAULT 'MEDIUM' NOT NULL,
        "lead_id" uuid REFERENCES "leads"("id") ON DELETE CASCADE,
        "opportunity_id" uuid REFERENCES "opportunities"("id") ON DELETE CASCADE,
        "customer_id" uuid REFERENCES "customers"("id") ON DELETE CASCADE,
        "assigned_to_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "completed_by_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "completed_at" timestamp,
        "created_by_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );

      CREATE INDEX IF NOT EXISTS "followups_org_id_idx" ON "followups" ("organization_id");
      CREATE INDEX IF NOT EXISTS "followups_org_status_idx" ON "followups" ("organization_id", "status");
      CREATE INDEX IF NOT EXISTS "followups_org_assigned_idx" ON "followups" ("organization_id", "assigned_to_id");
      CREATE INDEX IF NOT EXISTS "followups_org_scheduled_idx" ON "followups" ("organization_id", "scheduled_at");
    `);

    logger.info('✅ Phase 4 CRM database schema synchronization completed successfully.');
  } catch (error) {
    logger.error('❌ Phase 4 schema migration error:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

migratePhase4CRM();
