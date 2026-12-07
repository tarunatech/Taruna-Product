import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { eq, inArray } from 'drizzle-orm';
import { createApp } from '../src/app';
import { db } from '../src/database/db';
import {
  users,
  organizations,
  organizationMemberships,
  organizationSubscriptions,
  organizationEntitlements,
  platformAuditLogs,
  platformGlobalAuditLogs,
  SUPPORTED_ENTITLEMENT_CATALOG,
} from '../src/database/schema';
import { hashPassword } from '../src/common/auth/password';
import { validateSubscriptionConfig } from '../src/config/subscriptionConfig';
import { OrganizationRepository } from '../src/modules/organization/repositories/organization.repository';

async function withEnforcementFlag<T>(enabled: boolean, fn: () => Promise<T>): Promise<T> {
  const prev = process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED;
  process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED = enabled ? 'true' : 'false';
  try {
    return await fn();
  } finally {
    if (prev === undefined) {
      delete process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED;
    } else {
      process.env.SUBSCRIPTION_ENFORCEMENT_ENABLED = prev;
    }
  }
}

describe('Onboarding Module Selection & Platform Active Module Visibility', () => {
  let appServer: Server;
  let baseUrl = '';

  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];

  let userToken = '';
  let platformOwnerToken = '';

  let filteredOrgId = '';
  let defaultOrgId = '';

  before(async () => {
    const app = createApp();
    appServer = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = appServer.address();
    assert.ok(addr && typeof addr === 'object');
    baseUrl = `http://127.0.0.1:${addr.port}`;

    // Normal user
    const userEmail = `onbmod_user_${Date.now()}@tarunaerp.com`;
    const password = 'Password123!';
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userEmail,
        password,
        firstName: 'Module',
        lastName: 'Selector',
      }),
    });
    assert.equal(regRes.status, 201);
    const regJson = (await regRes.json()) as any;
    createdUserIds.push(regJson.data.id);

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userEmail, password }),
    });
    assert.equal(loginRes.status, 200);
    userToken = ((await loginRes.json()) as any).data.accessToken;

    // Platform owner user
    const ownerEmail = `onbmod_platform_${Date.now()}@tarunaerp.com`;
    const passwordHash = await hashPassword(password);
    const [platformUser] = await db
      .insert(users)
      .values({
        email: ownerEmail,
        passwordHash,
        firstName: 'Platform',
        lastName: 'Owner',
        status: 'ACTIVE',
        platformRole: 'PLATFORM_OWNER',
      })
      .returning();
    createdUserIds.push(platformUser.id);

    const platformLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ownerEmail, password }),
    });
    assert.equal(platformLogin.status, 200);
    platformOwnerToken = ((await platformLogin.json()) as any).data.accessToken;
  });

  after(async () => {
    if (createdOrgIds.length > 0) {
      await db
        .delete(platformAuditLogs)
        .where(inArray(platformAuditLogs.organizationId, createdOrgIds));
      await db
        .delete(platformGlobalAuditLogs)
        .where(inArray(platformGlobalAuditLogs.targetOrganizationId, createdOrgIds));
      await db
        .delete(organizationEntitlements)
        .where(inArray(organizationEntitlements.organizationId, createdOrgIds));
      await db
        .delete(organizationSubscriptions)
        .where(inArray(organizationSubscriptions.organizationId, createdOrgIds));
      await db
        .delete(organizationMemberships)
        .where(inArray(organizationMemberships.organizationId, createdOrgIds));
      await db.delete(organizations).where(inArray(organizations.id, createdOrgIds));
    }
    if (createdUserIds.length > 0) {
      await db
        .delete(platformGlobalAuditLogs)
        .where(inArray(platformGlobalAuditLogs.actorUserId, createdUserIds));
      await db.delete(users).where(inArray(users.id, createdUserIds));
    }
    if (appServer) {
      await new Promise<void>((resolve) => appServer.close(() => resolve()));
    }
  });

  it('Rejects invalid, empty, or over-limit selectedModules payloads with 422', async () => {
    for (const invalidModules of [
      [],
      ['nonexistent'],
      [{ productKey: 'ERP', moduleKey: 'website' }],
      ['crm', 'crm', 'crm', 'crm', 'crm', 'crm', 'crm', 'crm'],
    ]) {
      const res = await fetch(`${baseUrl}/api/v1/organizations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userToken}`,
        },
        body: JSON.stringify({
          name: 'ONBMOD Invalid Org',
          selectedModules: invalidModules,
        }),
      });
      assert.equal(res.status, 422, `Expected 422 for ${JSON.stringify(invalidModules)}`);
    }
  });

  it('Accepts bare string module keys and deduplicates within catalog limit', async () => {
    const res = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({
        name: 'ONBMOD String Keys Org',
        currency: 'USD',
        timezone: 'UTC',
        selectedModules: ['crm', 'sales', 'crm'],
      }),
    });
    assert.equal(res.status, 201);
    const createdId = ((await res.json()) as any).data.id as string;
    createdOrgIds.push(createdId);

    const entRows = await db
      .select()
      .from(organizationEntitlements)
      .where(eq(organizationEntitlements.organizationId, createdId));
    assert.equal(entRows.length, SUPPORTED_ENTITLEMENT_CATALOG.length);
    assert.deepEqual(
      entRows.filter((e) => e.isEnabled).map((e) => `${e.productKey}:${e.moduleKey}`).sort(),
      ['ERP:crm', 'ERP:sales']
    );
  });

  it('Rolls back organization creation atomically if entitlement provisioning fails mid-transaction', async () => {
    const orgRepo = new OrganizationRepository();
    const rollbackSlug = `onbmod-rollback-${Date.now()}`;
    const [ownerRow] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, createdUserIds[0]))
      .limit(1);
    assert.ok(ownerRow);

    await assert.rejects(
      async () =>
        orgRepo.createWithMembership(
          {
            name: 'ONBMOD Rollback Org',
            slug: rollbackSlug,
            currency: 'USD',
            timezone: 'UTC',
            status: 'ACTIVE',
          },
          ownerRow.id,
          {
            selectedEntitlements: [{ productKey: 'ERP', moduleKey: 'crm' }],
            hooks: {
              beforeEntitlementsInsert: () => {
                throw new Error('Simulated mid-transaction failure');
              },
            },
          }
        ),
      /Simulated mid-transaction failure/
    );

    const orphaned = await db
      .select()
      .from(organizations)
      .where(eq(organizations.slug, rollbackSlug));
    assert.equal(orphaned.length, 0);
  });

  it('Creates organization with exact selectedModules enabled and unselected modules disabled', async () => {
    const res = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({
        name: 'ONBMOD Selective Corp',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        selectedModules: [
          { productKey: 'WEBSITE', moduleKey: 'website' },
          { productKey: 'E-COMMERCE', moduleKey: 'ecommerce' },
          { productKey: 'ERP', moduleKey: 'crm' },
          { productKey: 'ERP', moduleKey: 'sales' },
        ],
      }),
    });
    assert.equal(res.status, 201);
    const created = ((await res.json()) as any).data;
    filteredOrgId = created.id;
    createdOrgIds.push(filteredOrgId);

    // 7 entitlement rows materialized: 4 enabled, 3 disabled
    const entRows = await db
      .select()
      .from(organizationEntitlements)
      .where(eq(organizationEntitlements.organizationId, filteredOrgId));
    assert.equal(entRows.length, SUPPORTED_ENTITLEMENT_CATALOG.length);

    const enabledSet = new Set(
      entRows.filter((e) => e.isEnabled).map((e) => `${e.productKey}:${e.moduleKey}`)
    );
    assert.deepEqual(
      Array.from(enabledSet).sort(),
      ['E-COMMERCE:ecommerce', 'ERP:crm', 'ERP:sales', 'WEBSITE:website']
    );

    // Subscription integrity remains valid
    const subRes = await fetch(`${baseUrl}/api/v1/organizations/${filteredOrgId}/subscription`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    assert.equal(subRes.status, 200);
    const subBody = (await subRes.json()) as any;
    assert.equal(subBody.data.effectiveStatus, 'TRIALING');
  });

  it('Preserves default trial modules when selectedModules is omitted', async () => {
    const res = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({
        name: 'ONBMOD Default Org',
        currency: 'USD',
        timezone: 'UTC',
      }),
    });
    assert.equal(res.status, 201);
    defaultOrgId = ((await res.json()) as any).data.id;
    createdOrgIds.push(defaultOrgId);

    const entRes = await fetch(`${baseUrl}/api/v1/me/entitlements`, {
      headers: {
        Authorization: `Bearer ${userToken}`,
        'x-organization-id': defaultOrgId,
      },
    });
    assert.equal(entRes.status, 200);
    const entBody = (await entRes.json()) as any;
    const expectedKeys = validateSubscriptionConfig(process.env)
      .trialEntitlements.map((pair) => `${pair.productKey}:${pair.moduleKey}`)
      .sort();
    const actualKeys = entBody.data.modules
      .filter((m: any) => m.isEnabled)
      .map((m: any) => `${m.productKey}:${m.moduleKey}`)
      .sort();
    assert.deepEqual(actualKeys, expectedKeys);
  });

  it('Filters /api/v1/me/entitlements and enforces module access based on selected modules', async () => {
    const entRes = await fetch(`${baseUrl}/api/v1/me/entitlements`, {
      headers: {
        Authorization: `Bearer ${userToken}`,
        'x-organization-id': filteredOrgId,
      },
    });
    assert.equal(entRes.status, 200);
    const body = (await entRes.json()) as any;

    const byKey = new Map<string, any>(
      body.data.modules.map((m: any) => [`${m.productKey}:${m.moduleKey}`, m])
    );
    assert.equal(byKey.get('WEBSITE:website')?.isEnabled, true);
    assert.equal(byKey.get('E-COMMERCE:ecommerce')?.isEnabled, true);
    assert.equal(byKey.get('ERP:crm')?.isEnabled, true);
    assert.equal(byKey.get('ERP:sales')?.isEnabled, true);
    assert.equal(byKey.get('ERP:purchase')?.isEnabled, false);
    assert.equal(byKey.get('ERP:inventory')?.isEnabled, false);
    assert.equal(byKey.get('ERP:hr')?.isEnabled, false);

    await withEnforcementFlag(true, async () => {
      const crmRes = await fetch(`${baseUrl}/api/v1/crm/dashboard`, {
        headers: {
          Authorization: `Bearer ${userToken}`,
          'x-organization-id': filteredOrgId,
        },
      });
      assert.equal(crmRes.status, 200);

      const hrRes = await fetch(`${baseUrl}/api/v1/hr/employees`, {
        headers: {
          Authorization: `Bearer ${userToken}`,
          'x-organization-id': filteredOrgId,
        },
      });
      assert.equal(hrRes.status, 403);

      const purchaseRes = await fetch(`${baseUrl}/api/v1/purchase/suppliers`, {
        headers: {
          Authorization: `Bearer ${userToken}`,
          'x-organization-id': filteredOrgId,
        },
      });
      assert.equal(purchaseRes.status, 403);
    });
  });

  it('Exposes each organization activeModules to Platform Owner on directory and detail endpoints', async () => {
    const listRes = await fetch(
      `${baseUrl}/api/v1/platform/admin/organizations?search=ONBMOD%20Selective`,
      {
        headers: { Authorization: `Bearer ${platformOwnerToken}` },
      }
    );
    assert.equal(listRes.status, 200);
    const listJson = (await listRes.json()) as any;
    const item = listJson.data.find((o: any) => o.id === filteredOrgId);
    assert.ok(item, 'Selective organization should appear in platform directory');
    assert.deepEqual(item.activeModules, [
      { productKey: 'ERP', moduleKey: 'sales' },
      { productKey: 'ERP', moduleKey: 'crm' },
      { productKey: 'E-COMMERCE', moduleKey: 'ecommerce' },
      { productKey: 'WEBSITE', moduleKey: 'website' },
    ]);

    const detailRes = await fetch(
      `${baseUrl}/api/v1/platform/admin/organizations/${filteredOrgId}`,
      {
        headers: { Authorization: `Bearer ${platformOwnerToken}` },
      }
    );
    assert.equal(detailRes.status, 200);
    const detailJson = (await detailRes.json()) as any;
    const enabledModules = detailJson.data.entitlements
      .filter((e: any) => e.isEnabled)
      .map((e: any) => `${e.productKey}:${e.moduleKey}`);
    assert.deepEqual(enabledModules, [
      'ERP:sales',
      'ERP:crm',
      'E-COMMERCE:ecommerce',
      'WEBSITE:website',
    ]);
  });
});
