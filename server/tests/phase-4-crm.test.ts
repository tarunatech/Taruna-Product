import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'http';
import { createApp } from '../src/app';
import { pool } from '../src/database/db';

describe('Phase 4 — CRM Module Integration Tests', () => {
  let server: Server;
  let baseUrl: string;

  let token: string;
  let userId: string;
  let orgId: string;

  let createdLeadId: string;
  let createdOppId: string;
  let createdCustomerId: string;

  before(async () => {
    // Ensure CRM database tables exist
    const client = await pool.connect();
    try {
      await client.query(`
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
      `);
    } finally {
      client.release();
    }

    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address();
        if (address && typeof address === 'object') {
          baseUrl = `http://localhost:${address.port}`;
        }
        resolve();
      });
    });


    // Register test user
    const email = `crm_test_user_${Date.now()}@tarunaerp.com`;
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password: 'Password123!',
        firstName: 'CRM',
        lastName: 'Admin',
      }),
    });
    const regJson = (await regRes.json()) as any;
    userId = regJson.data.id;

    // Login
    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'Password123!' }),
    });
    const loginJson = (await loginRes.json()) as any;
    token = loginJson.data.accessToken;

    // Create organization
    const orgRes = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name: 'CRM Test Organization', currency: 'USD' }),
    });
    const orgJson = (await orgRes.json()) as any;
    orgId = orgJson.data.id;
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  describe('CRM Leads API', () => {
    it('POST /api/v1/crm/leads should create a new lead prospect', async () => {
      const res = await fetch(`${baseUrl}/api/v1/crm/leads`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Organization-ID': orgId,
        },
        body: JSON.stringify({
          title: 'Big Enterprise Software Deal',
          firstName: 'John',
          lastName: 'Doe',
          companyName: 'Acme Software LLC',
          email: `john.doe_${Date.now()}@acmesoft.com`,
          phone: '+1234567890',
          source: 'WEBSITE',
          estimatedValue: 50000,
        }),
      });

      assert.equal(res.status, 201);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);
      assert.equal(json.data.title, 'Big Enterprise Software Deal');
      assert.equal(json.data.status, 'NEW');
      createdLeadId = json.data.id;
    });

    it('GET /api/v1/crm/leads should list created leads with pagination', async () => {
      const res = await fetch(`${baseUrl}/api/v1/crm/leads`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Organization-ID': orgId,
        },
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);
      assert.ok(Array.isArray(json.data.data));
      assert.ok(json.data.data.some((l: any) => l.id === createdLeadId));
    });

    it('POST /api/v1/crm/leads/:id/convert should convert lead into customer, contact, and opportunity', async () => {
      const res = await fetch(`${baseUrl}/api/v1/crm/leads/${createdLeadId}/convert`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Organization-ID': orgId,
        },
        body: JSON.stringify({
          createCustomer: true,
          createContact: true,
          createOpportunity: true,
        }),
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);
      assert.equal(json.data.status, 'WON');
      assert.ok(json.data.convertedCustomerId);
      assert.ok(json.data.convertedContactId);
      assert.ok(json.data.convertedOpportunityId);
      createdCustomerId = json.data.convertedCustomerId;
      createdOppId = json.data.convertedOpportunityId;
    });
  });

  describe('CRM Dashboard API', () => {
    it('GET /api/v1/crm/dashboard should return CRM summary metrics', async () => {
      const res = await fetch(`${baseUrl}/api/v1/crm/dashboard`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Organization-ID': orgId,
        },
      });

      assert.equal(res.status, 200);
      const json = (await res.json()) as any;
      assert.equal(json.success, true);
      assert.ok(json.data.totalLeads >= 1);
      assert.ok(json.data.totalOpportunities >= 1);
    });
  });
});
