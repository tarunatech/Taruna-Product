CREATE TABLE IF NOT EXISTS "platform_global_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" uuid,
	"actor_email_snapshot" text,
	"actor_platform_role" text NOT NULL,
	"action" text NOT NULL,
	"target_type" text NOT NULL,
	"target_id" text NOT NULL,
	"target_organization_id" uuid,
	"reason" text,
	"correlation_id" text,
	"old_values" jsonb,
	"new_values" jsonb,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "platform_global_audit_target_type_check" CHECK ("platform_global_audit_logs"."target_type" IN ('PLAN', 'SUBSCRIPTION', 'ENTITLEMENT', 'ORGANIZATION'))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "subscription_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"currency" text NOT NULL,
	"price_monthly_cents" integer DEFAULT 0 NOT NULL,
	"price_yearly_cents" integer DEFAULT 0 NOT NULL,
	"trial_days" integer DEFAULT 0 NOT NULL,
	"default_entitlements" jsonb NOT NULL,
	"limits" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_default_trial" boolean DEFAULT false NOT NULL,
	"is_public" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "subscription_plans_code_unique" UNIQUE("code"),
	CONSTRAINT "sub_plans_currency_check" CHECK ("subscription_plans"."currency" IN ('USD', 'INR', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD')),
	CONSTRAINT "sub_plans_nonneg_check" CHECK ("subscription_plans"."trial_days" >= 0 AND "subscription_plans"."price_monthly_cents" >= 0 AND "subscription_plans"."price_yearly_cents" >= 0)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "organization_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"plan_code_snapshot" text NOT NULL,
	"plan_name_snapshot" text NOT NULL,
	"billing_cycle" text NOT NULL,
	"currency_snapshot" text NOT NULL,
	"price_cents_snapshot" integer DEFAULT 0 NOT NULL,
	"trial_days_snapshot" integer DEFAULT 0 NOT NULL,
	"entitlements_snapshot" jsonb NOT NULL,
	"status" text NOT NULL,
	"pre_suspension_status" text,
	"is_current" boolean DEFAULT true NOT NULL,
	"cancel_at_period_end" boolean DEFAULT false NOT NULL,
	"trial_starts_at" timestamp,
	"trial_ends_at" timestamp,
	"current_period_start" timestamp,
	"current_period_end" timestamp,
	"cancellation_requested_at" timestamp,
	"cancellation_effective_at" timestamp,
	"ended_at" timestamp,
	"suspended_at" timestamp,
	"superseded_at" timestamp,
	"cancellation_reason" text,
	"suspension_reason" text,
	"backfill_batch_id" text,
	"created_by_user_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "org_subs_status_check" CHECK ("organization_subscriptions"."status" IN ('TRIALING', 'ACTIVE', 'EXPIRED', 'CANCELLED', 'SUSPENDED')),
	CONSTRAINT "org_subs_pre_susp_check" CHECK ("organization_subscriptions"."pre_suspension_status" IS NULL OR "organization_subscriptions"."pre_suspension_status" IN ('TRIALING', 'ACTIVE')),
	CONSTRAINT "org_subs_cycle_check" CHECK ("organization_subscriptions"."billing_cycle" IN ('TRIAL', 'MONTHLY', 'YEARLY', 'LEGACY')),
	CONSTRAINT "org_subs_currency_check" CHECK ("organization_subscriptions"."currency_snapshot" IN ('USD', 'INR', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD')),
	CONSTRAINT "org_subs_nonneg_check" CHECK ("organization_subscriptions"."price_cents_snapshot" >= 0 AND "organization_subscriptions"."trial_days_snapshot" >= 0),
	CONSTRAINT "org_subs_trial_window_check" CHECK ("organization_subscriptions"."trial_ends_at" IS NULL OR "organization_subscriptions"."trial_starts_at" IS NULL OR "organization_subscriptions"."trial_ends_at" >= "organization_subscriptions"."trial_starts_at"),
	CONSTRAINT "org_subs_period_window_check" CHECK ("organization_subscriptions"."current_period_end" IS NULL OR "organization_subscriptions"."current_period_start" IS NULL OR "organization_subscriptions"."current_period_end" >= "organization_subscriptions"."current_period_start"),
	CONSTRAINT "org_subs_historical_immut_check" CHECK ("organization_subscriptions"."is_current" = true OR ("organization_subscriptions"."superseded_at" IS NOT NULL AND "organization_subscriptions"."ended_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "organization_entitlements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"product_key" text NOT NULL,
	"module_key" text NOT NULL,
	"is_enabled" boolean DEFAULT false NOT NULL,
	"source" text DEFAULT 'PLAN' NOT NULL,
	"override_reason" text,
	"backfill_batch_id" text,
	"updated_by_user_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "org_entitlements_source_check" CHECK ("organization_entitlements"."source" IN ('PLAN', 'TRIAL', 'ADDON', 'MANUAL_OVERRIDE')),
	CONSTRAINT "org_entitlements_product_module_check" CHECK (("organization_entitlements"."product_key" = 'ERP' AND "organization_entitlements"."module_key" IN ('sales', 'crm', 'purchase', 'inventory', 'hr')) OR ("organization_entitlements"."product_key" = 'E-COMMERCE' AND "organization_entitlements"."module_key" = 'ecommerce') OR ("organization_entitlements"."product_key" = 'WEBSITE' AND "organization_entitlements"."module_key" = 'website'))
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "platform_global_audit_logs" ADD CONSTRAINT "platform_global_audit_logs_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "platform_global_audit_logs" ADD CONSTRAINT "platform_global_audit_logs_target_organization_id_organizations_id_fk" FOREIGN KEY ("target_organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "organization_subscriptions" ADD CONSTRAINT "organization_subscriptions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "organization_subscriptions" ADD CONSTRAINT "organization_subscriptions_plan_id_subscription_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."subscription_plans"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "organization_subscriptions" ADD CONSTRAINT "organization_subscriptions_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "organization_entitlements" ADD CONSTRAINT "organization_entitlements_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "organization_entitlements" ADD CONSTRAINT "organization_entitlements_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "platform_global_audit_actor_idx" ON "platform_global_audit_logs" USING btree ("actor_user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "platform_global_audit_target_idx" ON "platform_global_audit_logs" USING btree ("target_type","target_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "platform_global_audit_target_org_idx" ON "platform_global_audit_logs" USING btree ("target_organization_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "platform_global_audit_action_idx" ON "platform_global_audit_logs" USING btree ("action");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "platform_global_audit_created_at_idx" ON "platform_global_audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sub_plans_code_idx" ON "subscription_plans" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "sub_plans_single_default_trial_idx" ON "subscription_plans" USING btree ("is_default_trial") WHERE "subscription_plans"."is_default_trial" = true;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "org_subs_single_current_unique_idx" ON "organization_subscriptions" USING btree ("organization_id") WHERE "organization_subscriptions"."is_current" = true;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "org_subs_org_created_idx" ON "organization_subscriptions" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "org_subs_status_idx" ON "organization_subscriptions" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "org_subs_plan_idx" ON "organization_subscriptions" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "org_subs_backfill_batch_idx" ON "organization_subscriptions" USING btree ("backfill_batch_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "org_entitlements_unique_mod_idx" ON "organization_entitlements" USING btree ("organization_id","product_key","module_key");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "org_entitlements_org_idx" ON "organization_entitlements" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "org_entitlements_backfill_batch_idx" ON "organization_entitlements" USING btree ("backfill_batch_id");