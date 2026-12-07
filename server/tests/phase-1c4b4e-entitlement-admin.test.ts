import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Server } from 'node:http';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { createApp } from '../src/app';
import { db } from '../src/database/db';
import {
  organizationEntitlements,
  organizationMembershipRoles,
  organizationMemberships,
  organizations,
  organizationSubscriptions,
  platformAuditLogs,
  platformGlobalAuditLogs,
  roles,
  subscriptionPlans,
  SUPPORTED_ENTITLEMENT_CATALOG,
  users,
} from '../src/database/schema';
import { generateAccessToken } from '../src/common/auth/tokens';
import {
  evaluateOrganizationSubscription,
  verifyPersistedOrganizationSubscriptionState,
} from '../src/platform/subscriptions/subscriptionEvaluator.service';
import { GlobalAuditService } from '../src/platform/admin/services/globalAudit.service';
import { platformPlanAdminService } from '../src/platform/admin/services/platformPlanAdmin.service';
import { platformSubscriptionAdminService } from '../src/platform/admin/services/platformSubscriptionAdmin.service';
import {
  PlatformEntitlementAdminService,
  platformEntitlementAdminService,
} from '../src/platform/admin/services/platformEntitlementAdmin.service';
import { platformOrganizationAdminService } from '../src/platform/admin/services/platformOrganizationAdmin.service';

describe('Phase 1C.4b.4e — Organization Entitlement Administration Backend Tests', () => {
  let appServer: Server;
  let baseUrl = '';

  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];
  const createdPlanIds: string[] = [];

  let platformOwnerId = '';
  let platformOwnerEmail = '';
  let platformOwnerToken = '';
  let tenantOwnerId = '';
  let tenantOwnerToken = '';

  let starterPlanId = '';
  let proPlanId = '';

  let orgPaidId = '';
  let orgTrialId = '';
  let orgMissingSubId = '';
  let orgCorruptId = '';

  async function registerAndLogin(prefix: string) {
    const email = `p1c4b4e_${prefix}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 6)}@tarunaerp.com`;
    const password = 'Password123!';
    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, firstName: 'P1C4B4E', lastName: prefix }),
    });
    assert.equal(reg.status, 201);
    const userId = ((await reg.json()) as any).data.id as string;
    createdUserIds.push(userId);

    const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(login.status, 200);
    const token = ((await login.json()) as any).data.accessToken as string;
    return { userId, email, token };
  }

  async function createOrgViaApi(token: string, name: string): Promise<string> {
    const cleanPart = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const slug = `${cleanPart || 'org'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const res = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name, slug, currency: 'USD', timezone: 'UTC' }),
    });
    assert.equal(res.status, 201);
    const orgId = ((await res.json()) as any).data.id as string;
    createdOrgIds.push(orgId);
    return orgId;
  }

  before(async () => {
    const app = createApp();
    appServer = app.listen(0);
    const address = appServer.address();
    if (!address || typeof address === 'string') {
      throw new Error('Failed to bind test HTTP server');
    }
    baseUrl = `http://127.0.0.1:${address.port}`;

    const po = await registerAndLogin('po');
    platformOwnerId = po.userId;
    platformOwnerEmail = po.email;
    await db
      .update(users)
      .set({ platformRole: 'PLATFORM_OWNER' })
      .where(eq(users.id, platformOwnerId));
    platformOwnerToken = generateAccessToken({
      id: platformOwnerId,
      email: platformOwnerEmail,
      platformRole: 'PLATFORM_OWNER',
    });

    const tOwner = await registerAndLogin('tenant_owner');
    tenantOwnerId = tOwner.userId;
    tenantOwnerToken = tOwner.token;

    const starterCode = `P1C4B4E_STARTER_${Date.now().toString(36).toUpperCase()}`;
    const starterPlan = await platformPlanAdminService.createPlan({
      code: starterCode,
      name: 'P1C4B4E Starter',
      description: 'Starter plan with sales and crm only',
      currency: 'USD',
      priceMonthlyCents: 1900,
      priceYearlyCents: 19000,
      trialDays: 14,
      defaultEntitlements: [
        { productKey: 'ERP', moduleKey: 'sales' },
        { productKey: 'ERP', moduleKey: 'crm' },
      ],
      isPublic: true,
      reason: 'Seed starter plan for 1C.4b.4e tests',
      actor: {
        userId: platformOwnerId,
        email: platformOwnerEmail,
        platformRole: 'PLATFORM_OWNER',
      },
    });
    starterPlanId = starterPlan.id;
    createdPlanIds.push(starterPlanId);

    const proCode = `P1C4B4E_PRO_${Date.now().toString(36).toUpperCase()}`;
    const proPlan = await platformPlanAdminService.createPlan({
      code: proCode,
      name: 'P1C4B4E Pro',
      description: 'Pro plan with 5 ERP modules',
      currency: 'USD',
      priceMonthlyCents: 4900,
      priceYearlyCents: 49000,
      trialDays: 14,
      defaultEntitlements: [
        { productKey: 'ERP', moduleKey: 'sales' },
        { productKey: 'ERP', moduleKey: 'crm' },
        { productKey: 'ERP', moduleKey: 'purchase' },
        { productKey: 'ERP', moduleKey: 'inventory' },
        { productKey: 'ERP', moduleKey: 'hr' },
      ],
      isPublic: true,
      reason: 'Seed pro plan for 1C.4b.4e tests',
      actor: {
        userId: platformOwnerId,
        email: platformOwnerEmail,
        platformRole: 'PLATFORM_OWNER',
      },
    });
    proPlanId = proPlan.id;
    createdPlanIds.push(proPlanId);

    // 1. Paid org on Starter plan (ERP:sales, ERP:crm enabled)
    orgPaidId = await createOrgViaApi(tenantOwnerToken, 'Entitlement Paid Org');
    await platformSubscriptionAdminService.assignPlan({
      organizationId: orgPaidId,
      planId: starterPlanId,
      billingCycle: 'MONTHLY',
      reason: 'Assign starter plan for entitlement admin tests',
      actor: {
        userId: platformOwnerId,
        email: platformOwnerEmail,
        platformRole: 'PLATFORM_OWNER',
      },
    });

    // 2. Trial org staying on FREE_TRIAL
    orgTrialId = await createOrgViaApi(tenantOwnerToken, 'Entitlement Trial Org');

    // 3. Missing-subscription org
    const missingSlug = `ent-missing-${Date.now()}`;
    const [missingOrg] = await db
      .insert(organizations)
      .values({
        name: 'Entitlement Missing Org',
        slug: missingSlug,
        currency: 'USD',
        timezone: 'UTC',
        status: 'ACTIVE',
      })
      .returning();
    orgMissingSubId = missingOrg.id;
    createdOrgIds.push(orgMissingSubId);

    // 4. Corrupt-integrity org (missing an entitlement row)
    orgCorruptId = await createOrgViaApi(tenantOwnerToken, 'Entitlement Corrupt Org');
    await db
      .delete(organizationEntitlements)
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgCorruptId),
          eq(organizationEntitlements.moduleKey, 'website')
        )
      );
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
      await db.delete(organizations).where(inArray(organizations.id, createdOrgIds));
    }

    if (createdPlanIds.length > 0) {
      await db
        .delete(platformGlobalAuditLogs)
        .where(
          and(
            eq(platformGlobalAuditLogs.targetType, 'PLAN'),
            inArray(platformGlobalAuditLogs.targetId, createdPlanIds)
          )
        );
      await db.delete(subscriptionPlans).where(inArray(subscriptionPlans.id, createdPlanIds));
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

  describe('1. Authorization and Request Validation', () => {
    it('Rejects unauthenticated and tenant-role access with 401/403 across override and reset endpoints', async () => {
      const unauthPatch = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgPaidId}/entitlements`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productKey: 'ERP',
            moduleKey: 'hr',
            isEnabled: true,
            reason: 'Unauthenticated call',
          }),
        }
      );
      assert.equal(unauthPatch.status, 401);

      const tenantPatch = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgPaidId}/entitlements`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tenantOwnerToken}`,
            'x-organization-id': orgPaidId,
          },
          body: JSON.stringify({
            productKey: 'ERP',
            moduleKey: 'hr',
            isEnabled: true,
            reason: 'Tenant owner self-escalation attempt',
          }),
        }
      );
      assert.equal(tenantPatch.status, 403);

      const tenantReset = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgPaidId}/entitlements/reset`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tenantOwnerToken}`,
            'x-organization-id': orgPaidId,
          },
          body: JSON.stringify({
            productKey: 'ERP',
            moduleKey: 'hr',
            reason: 'Tenant reset attempt',
          }),
        }
      );
      assert.equal(tenantReset.status, 403);
    });

    it('Validates UUID, canonical product/module pairs, strict body fields, reason bounds, missing org/sub, and corrupt integrity', async () => {
      const badUuid = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/not-a-uuid/entitlements`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            productKey: 'ERP',
            moduleKey: 'hr',
            isEnabled: true,
            reason: 'Invalid UUID test',
          }),
        }
      );
      assert.equal(badUuid.status, 422);

      const badPair = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgPaidId}/entitlements`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            productKey: 'ERP',
            moduleKey: 'website',
            isEnabled: true,
            reason: 'Invalid pair test',
          }),
        }
      );
      assert.equal(badPair.status, 422);

      const unknownField = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgPaidId}/entitlements`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            productKey: 'ERP',
            moduleKey: 'hr',
            isEnabled: true,
            source: 'ADDON',
            reason: 'Attempt injecting source field',
          }),
        }
      );
      assert.equal(unknownField.status, 422);

      for (const badReason of ['', '   ', 'x'.repeat(501)]) {
        const res = await fetch(
          `${baseUrl}/api/v1/platform/admin/organizations/${orgPaidId}/entitlements`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${platformOwnerToken}`,
            },
            body: JSON.stringify({
              productKey: 'ERP',
              moduleKey: 'hr',
              isEnabled: true,
              reason: badReason,
            }),
          }
        );
        assert.equal(res.status, 422);
      }

      const missingOrgRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${crypto.randomUUID()}/entitlements`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            productKey: 'ERP',
            moduleKey: 'hr',
            isEnabled: true,
            reason: 'Non-existent org',
          }),
        }
      );
      assert.equal(missingOrgRes.status, 404);

      const missingSubRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgMissingSubId}/entitlements`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            productKey: 'ERP',
            moduleKey: 'hr',
            isEnabled: true,
            reason: 'Missing subscription org',
          }),
        }
      );
      assert.equal(missingSubRes.status, 409);

      const corruptRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgCorruptId}/entitlements`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            productKey: 'ERP',
            moduleKey: 'hr',
            isEnabled: true,
            reason: 'Corrupt org check',
          }),
        }
      );
      assert.equal(corruptRes.status, 500);
    });
  });

  describe('2. Enriched Detail DTO & Override Behavior', () => {
    it('Overrides enable/disable cleanly, preserves backfillBatchId and unrelated rows, rejects no-op, enriches Admin DTO, and protects tenant summary', async () => {
      // Tag ERP:hr and ERP:purchase with synthetic backfillBatchId values to verify preservation
      const batchTag = 'batch_test_preserve_123';
      await db
        .update(organizationEntitlements)
        .set({ backfillBatchId: batchTag })
        .where(
          and(
            eq(organizationEntitlements.organizationId, orgPaidId),
            eq(organizationEntitlements.moduleKey, 'hr')
          )
        );

      // Snapshot an unrelated ADDON row on E-COMMERCE:ecommerce so we can verify it stays ADDON unless explicitly touched/reset
      await db
        .update(organizationEntitlements)
        .set({
          source: 'ADDON',
          isEnabled: true,
          overrideReason: 'Pre-existing enterprise addon',
        })
        .where(
          and(
            eq(organizationEntitlements.organizationId, orgPaidId),
            eq(organizationEntitlements.moduleKey, 'ecommerce')
          )
        );

      const subsBefore = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, orgPaidId));

      // Enable ERP:hr (currently false, source=PLAN) -> MANUAL_OVERRIDE(true)
      const enableRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgPaidId}/entitlements`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            productKey: 'ERP',
            moduleKey: 'hr',
            isEnabled: true,
            reason: '  Grant temporary HR module override  ',
          }),
        }
      );
      assert.equal(enableRes.status, 200);
      const enableJson = (await enableRes.json()) as any;
      assert.equal(enableJson.data.entitlement.productKey, 'ERP');
      assert.equal(enableJson.data.entitlement.moduleKey, 'hr');
      assert.equal(enableJson.data.entitlement.isEnabled, true);
      assert.equal(enableJson.data.entitlement.source, 'MANUAL_OVERRIDE');
      assert.equal(enableJson.data.entitlement.overrideReason, 'Grant temporary HR module override');
      assert.equal(enableJson.data.entitlement.updatedByUserId, platformOwnerId);
      assert.equal(enableJson.data.entitlement.planDefaultEnabled, false);
      assert.equal(enableJson.data.accessNotice, null);

      // Verify backfillBatchId & unrelated ADDON row untouched in DB
      const [hrRow] = await db
        .select()
        .from(organizationEntitlements)
        .where(
          and(
            eq(organizationEntitlements.organizationId, orgPaidId),
            eq(organizationEntitlements.moduleKey, 'hr')
          )
        );
      assert.equal(hrRow.backfillBatchId, batchTag);

      const [ecomRow] = await db
        .select()
        .from(organizationEntitlements)
        .where(
          and(
            eq(organizationEntitlements.organizationId, orgPaidId),
            eq(organizationEntitlements.moduleKey, 'ecommerce')
          )
        );
      assert.equal(ecomRow.source, 'ADDON');
      assert.equal(ecomRow.isEnabled, true);
      assert.equal(ecomRow.overrideReason, 'Pre-existing enterprise addon');

      // Disable ERP:sales (currently true, source=PLAN) -> MANUAL_OVERRIDE(false)
      const disableRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgPaidId}/entitlements`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            productKey: 'ERP',
            moduleKey: 'sales',
            isEnabled: false,
            reason: 'Restrict sales module temporarily',
          }),
        }
      );
      assert.equal(disableRes.status, 200);
      const disableJson = (await disableRes.json()) as any;
      assert.equal(disableJson.data.entitlement.isEnabled, false);
      assert.equal(disableJson.data.entitlement.source, 'MANUAL_OVERRIDE');
      assert.equal(disableJson.data.entitlement.planDefaultEnabled, true);

      // Reject no-op when already MANUAL_OVERRIDE & same isEnabled
      const noOpRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgPaidId}/entitlements`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            productKey: 'ERP',
            moduleKey: 'hr',
            isEnabled: true,
            reason: 'Duplicate enable request',
          }),
        }
      );
      assert.equal(noOpRes.status, 409);

      // Verify subscription rows & snapshot untouched
      const subsAfter = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, orgPaidId));
      assert.deepEqual(subsAfter, subsBefore);

      // Verify enriched GET /organizations/:id DTO
      const detailRes = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgPaidId}`,
        {
          headers: { Authorization: `Bearer ${platformOwnerToken}` },
        }
      );
      assert.equal(detailRes.status, 200);
      const detailEnts = ((await detailRes.json()) as any).data.entitlements as Array<any>;
      assert.equal(detailEnts.length, 7);
      const detailHr = detailEnts.find((e) => e.moduleKey === 'hr');
      assert.equal(detailHr.overrideReason, 'Grant temporary HR module override');
      assert.equal(detailHr.updatedByUserId, platformOwnerId);
      assert.equal(detailHr.planDefaultEnabled, false);

      // Tenant-facing subscription summary must NOT leak overrideReason or updatedByUserId
      const tenantSummaryRes = await fetch(
        `${baseUrl}/api/v1/organizations/${orgPaidId}/subscription`,
        {
          headers: { Authorization: `Bearer ${tenantOwnerToken}` },
        }
      );
      assert.equal(tenantSummaryRes.status, 200);
      const tenantEnts = ((await tenantSummaryRes.json()) as any).data.entitlements as Array<any>;
      for (const ent of tenantEnts) {
        assert.equal('overrideReason' in ent, false);
        assert.equal('updatedByUserId' in ent, false);
      }

      // Missing org detail returns safe actual persisted rows (0 when none exist)
      const missingDetail = await platformOrganizationAdminService.getOrganizationDetail(orgMissingSubId);
      assert.deepEqual(missingDetail.entitlements, []);

      // Corrupt org detail still returns actual persisted rows (6 rows) with planDefaultEnabled: null
      const corruptDetail = await platformOrganizationAdminService.getOrganizationDetail(orgCorruptId);
      assert.equal(corruptDetail.subscriptionIntegrity.status, 'CORRUPT');
      assert.equal(corruptDetail.currentSubscription, null);
      assert.equal(corruptDetail.entitlements.length, SUPPORTED_ENTITLEMENT_CATALOG.length - 1);
      for (const ent of corruptDetail.entitlements) {
        assert.equal(ent.planDefaultEnabled, null);
      }

      // Verify global audit logs captured exact ENTITLEMENT_OVERRIDE_UPDATED events
      const audits = await db
        .select()
        .from(platformGlobalAuditLogs)
        .where(
          and(
            eq(platformGlobalAuditLogs.targetOrganizationId, orgPaidId),
            eq(platformGlobalAuditLogs.action, 'ENTITLEMENT_OVERRIDE_UPDATED')
          )
        )
        .orderBy(desc(platformGlobalAuditLogs.createdAt));
      assert.equal(audits.length, 2);
      assert.equal(audits[0].targetType, 'ENTITLEMENT');
    });
  });

  describe('3. Reset Behavior (MANUAL_OVERRIDE & ADDON -> PLAN / TRIAL Baseline)', () => {
    it('Resets MANUAL_OVERRIDE and ADDON to PLAN baseline, resets TRIAL org override to TRIAL source, preserves backfillBatchId, and rejects reset on baseline rows', async () => {
      // Reset ERP:hr (MANUAL_OVERRIDE true -> PLAN false, clears overrideReason, preserves backfillBatchId)
      const resetHr = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgPaidId}/entitlements/reset`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            productKey: 'ERP',
            moduleKey: 'hr',
            reason: 'Revert temporary HR override',
          }),
        }
      );
      assert.equal(resetHr.status, 200);
      const resetHrJson = (await resetHr.json()) as any;
      assert.equal(resetHrJson.data.entitlement.isEnabled, false);
      assert.equal(resetHrJson.data.entitlement.source, 'PLAN');
      assert.equal(resetHrJson.data.entitlement.overrideReason, null);
      assert.equal(resetHrJson.data.entitlement.updatedByUserId, platformOwnerId);

      const [hrDbAfterReset] = await db
        .select()
        .from(organizationEntitlements)
        .where(
          and(
            eq(organizationEntitlements.organizationId, orgPaidId),
            eq(organizationEntitlements.moduleKey, 'hr')
          )
        );
      assert.equal(hrDbAfterReset.backfillBatchId, 'batch_test_preserve_123');

      // Reject reset when already at PLAN baseline
      const rejectAlreadyPlan = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgPaidId}/entitlements/reset`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            productKey: 'ERP',
            moduleKey: 'hr',
            reason: 'Double reset check',
          }),
        }
      );
      assert.equal(rejectAlreadyPlan.status, 409);

      // Reset pre-existing ADDON row on E-COMMERCE:ecommerce -> PLAN false
      const resetAddon = await fetch(
        `${baseUrl}/api/v1/platform/admin/organizations/${orgPaidId}/entitlements/reset`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${platformOwnerToken}`,
          },
          body: JSON.stringify({
            productKey: 'E-COMMERCE',
            moduleKey: 'ecommerce',
            reason: 'Expire custom ecommerce addon',
          }),
        }
      );
      assert.equal(resetAddon.status, 200);
      const resetAddonJson = (await resetAddon.json()) as any;
      assert.equal(resetAddonJson.data.entitlement.source, 'PLAN');
      assert.equal(resetAddonJson.data.entitlement.isEnabled, false);
      assert.equal(resetAddonJson.data.entitlement.overrideReason, null);

      // Trial org: override then reset -> restores TRIAL source + persisted trial snapshot baseline
      await platformEntitlementAdminService.overrideEntitlement({
        organizationId: orgTrialId,
        productKey: 'WEBSITE',
        moduleKey: 'website',
        isEnabled: true,
        reason: 'Enable website on trial',
        actor: {
          userId: platformOwnerId,
          email: platformOwnerEmail,
          platformRole: 'PLATFORM_OWNER',
        },
      });

      const resetTrial = await platformEntitlementAdminService.resetEntitlementToPlanBaseline({
        organizationId: orgTrialId,
        productKey: 'WEBSITE',
        moduleKey: 'website',
        reason: 'Revert trial website override',
        actor: {
          userId: platformOwnerId,
          email: platformOwnerEmail,
          platformRole: 'PLATFORM_OWNER',
        },
      });
      assert.equal(resetTrial.entitlement.source, 'TRIAL');
      assert.equal(resetTrial.entitlement.isEnabled, false);
      assert.equal(resetTrial.entitlement.overrideReason, null);

      await assert.rejects(
        () =>
          platformEntitlementAdminService.resetEntitlementToPlanBaseline({
            organizationId: orgTrialId,
            productKey: 'WEBSITE',
            moduleKey: 'website',
            reason: 'Double trial reset check',
            actor: {
              userId: platformOwnerId,
              email: platformOwnerEmail,
              platformRole: 'PLATFORM_OWNER',
            },
          }),
        (err: any) => err?.statusCode === 409
      );
    });
  });

  describe('4. Concurrency and Transaction Integrity Rollbacks', () => {
    it('Serializes concurrent override and assignPlan cleanly without corrupting state or creating duplicate rows', async () => {
      const concurrentOrgId = await createOrgViaApi(tenantOwnerToken, 'Concurrent Ent Org');
      await platformSubscriptionAdminService.assignPlan({
        organizationId: concurrentOrgId,
        planId: starterPlanId,
        billingCycle: 'MONTHLY',
        reason: 'Initial starter assignment',
        actor: {
          userId: platformOwnerId,
          email: platformOwnerEmail,
          platformRole: 'PLATFORM_OWNER',
        },
      });

      await Promise.all([
        platformEntitlementAdminService.overrideEntitlement({
          organizationId: concurrentOrgId,
          productKey: 'WEBSITE',
          moduleKey: 'website',
          isEnabled: true,
          reason: 'Concurrent website override',
          actor: {
            userId: platformOwnerId,
            email: platformOwnerEmail,
            platformRole: 'PLATFORM_OWNER',
          },
        }),
        platformSubscriptionAdminService.assignPlan({
          organizationId: concurrentOrgId,
          planId: proPlanId,
          billingCycle: 'MONTHLY',
          reason: 'Concurrent upgrade to Pro',
          actor: {
            userId: platformOwnerId,
            email: platformOwnerEmail,
            platformRole: 'PLATFORM_OWNER',
          },
        }),
      ]);

      const subs = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, concurrentOrgId));
      const verified = await verifyPersistedOrganizationSubscriptionState(concurrentOrgId, subs);
      assert.equal(verified.entitlements.length, SUPPORTED_ENTITLEMENT_CATALOG.length);
      assert.equal(verified.entitlementsByPair.get('WEBSITE:website')?.source, 'MANUAL_OVERRIDE');
      assert.equal(verified.entitlementsByPair.get('WEBSITE:website')?.isEnabled, true);
      assert.equal(verified.subscription.planId, proPlanId);
      assert.equal(verified.entitlementsByPair.get('ERP:inventory')?.source, 'PLAN');
      assert.equal(verified.entitlementsByPair.get('ERP:inventory')?.isEnabled, true);
    });

    it('Rolls back entitlement update if audit write fails or post-update verification fails', async () => {
      const rollbackOrgId = await createOrgViaApi(tenantOwnerToken, 'Rollback Ent Org');
      await platformSubscriptionAdminService.assignPlan({
        organizationId: rollbackOrgId,
        planId: starterPlanId,
        billingCycle: 'MONTHLY',
        reason: 'Assign starter for rollback tests',
        actor: {
          userId: platformOwnerId,
          email: platformOwnerEmail,
          platformRole: 'PLATFORM_OWNER',
        },
      });

      // 1) Failing auditService rolls back entitlement mutation
      const failingAuditService = {
        record: async () => {
          throw new Error('Simulated audit failure');
        },
      } as unknown as GlobalAuditService;

      const failingService = new PlatformEntitlementAdminService(failingAuditService);
      await assert.rejects(
        () =>
          failingService.overrideEntitlement({
            organizationId: rollbackOrgId,
            productKey: 'ERP',
            moduleKey: 'hr',
            isEnabled: true,
            reason: 'Should roll back when audit fails',
            actor: {
              userId: platformOwnerId,
              email: platformOwnerEmail,
              platformRole: 'PLATFORM_OWNER',
            },
          }),
        /Simulated audit failure/
      );

      const [hrAfterAuditFail] = await db
        .select()
        .from(organizationEntitlements)
        .where(
          and(
            eq(organizationEntitlements.organizationId, rollbackOrgId),
            eq(organizationEntitlements.moduleKey, 'hr')
          )
        );
      assert.equal(hrAfterAuditFail.source, 'PLAN');
      assert.equal(hrAfterAuditFail.isEnabled, false);
      assert.equal(hrAfterAuditFail.overrideReason, null);

      // 2) Post-update integrity failure rolls back both update and writes zero audit records
      await assert.rejects(
        () =>
          platformEntitlementAdminService.overrideEntitlement({
            organizationId: rollbackOrgId,
            productKey: 'ERP',
            moduleKey: 'hr',
            isEnabled: true,
            reason: 'Should roll back on post-verify failure',
            actor: {
              userId: platformOwnerId,
              email: platformOwnerEmail,
              platformRole: 'PLATFORM_OWNER',
            },
            hooks: {
              afterUpdateBeforeVerify: async (tx) => {
                // Corrupt sibling row inside tx so post-update integrity verification fails
                await tx
                  .delete(organizationEntitlements)
                  .where(
                    and(
                      eq(organizationEntitlements.organizationId, rollbackOrgId),
                      eq(organizationEntitlements.moduleKey, 'website')
                    )
                  );
              },
            },
          }),
        (err: any) => err?.statusCode === 500
      );

      const entsAfterIntegrityRollback = await db
        .select()
        .from(organizationEntitlements)
        .where(eq(organizationEntitlements.organizationId, rollbackOrgId));
      assert.equal(entsAfterIntegrityRollback.length, 7);
      const hrAfterIntegrityFail = entsAfterIntegrityRollback.find((e) => e.moduleKey === 'hr')!;
      assert.equal(hrAfterIntegrityFail.source, 'PLAN');
      assert.equal(hrAfterIntegrityFail.isEnabled, false);

      const overrideAudits = await db
        .select()
        .from(platformGlobalAuditLogs)
        .where(
          and(
            eq(platformGlobalAuditLogs.targetOrganizationId, rollbackOrgId),
            eq(platformGlobalAuditLogs.action, 'ENTITLEMENT_OVERRIDE_UPDATED')
          )
        );
      assert.equal(overrideAudits.length, 0);
    });
  });

  describe('5. Non-Active Subscription States & Enforcement Preservation', () => {
    it('Allows override on EXPIRED, CANCELLED, and SUSPENDED subscriptions with accessNotice while preserving blocking enforcement', async () => {
      const inactiveStatesOrgId = await createOrgViaApi(tenantOwnerToken, 'Inactive State Ent Org');
      await platformSubscriptionAdminService.assignPlan({
        organizationId: inactiveStatesOrgId,
        planId: starterPlanId,
        billingCycle: 'MONTHLY',
        reason: 'Assign plan before testing inactive states',
        actor: {
          userId: platformOwnerId,
          email: platformOwnerEmail,
          platformRole: 'PLATFORM_OWNER',
        },
      });

      // Suspend subscription
      await platformSubscriptionAdminService.suspendSubscription({
        organizationId: inactiveStatesOrgId,
        reason: 'Suspend for enforcement test',
        actor: {
          userId: platformOwnerId,
          email: platformOwnerEmail,
          platformRole: 'PLATFORM_OWNER',
        },
      });

      const suspendedOverride = await platformEntitlementAdminService.overrideEntitlement({
        organizationId: inactiveStatesOrgId,
        productKey: 'ERP',
        moduleKey: 'hr',
        isEnabled: true,
        reason: 'Pre-stage HR override while suspended',
        actor: {
          userId: platformOwnerId,
          email: platformOwnerEmail,
          platformRole: 'PLATFORM_OWNER',
        },
      });
      assert.equal(suspendedOverride.subscription.status, 'SUSPENDED');
      assert.equal(suspendedOverride.subscription.blocksWorkspaceAccess, true);
      assert.ok(suspendedOverride.accessNotice?.includes('SUSPENDED'));

      const evalSuspended = await evaluateOrganizationSubscription(inactiveStatesOrgId, {
        requiredModule: { productKey: 'ERP', moduleKey: 'hr' },
      });
      assert.equal(evalSuspended.allowed, false);
      assert.equal(evalSuspended.effectiveStatus, 'SUSPENDED');

      // Cancel subscription immediately
      await platformSubscriptionAdminService.cancelSubscriptionImmediately({
        organizationId: inactiveStatesOrgId,
        reason: 'Cancel immediately for cancelled test',
        actor: {
          userId: platformOwnerId,
          email: platformOwnerEmail,
          platformRole: 'PLATFORM_OWNER',
        },
      });
      const cancelledOverride = await platformEntitlementAdminService.overrideEntitlement({
        organizationId: inactiveStatesOrgId,
        productKey: 'ERP',
        moduleKey: 'purchase',
        isEnabled: true,
        reason: 'Adjust purchase while cancelled',
        actor: {
          userId: platformOwnerId,
          email: platformOwnerEmail,
          platformRole: 'PLATFORM_OWNER',
        },
      });
      assert.equal(cancelledOverride.subscription.status, 'CANCELLED');
      assert.equal(cancelledOverride.subscription.blocksWorkspaceAccess, true);

      const evalCancelled = await evaluateOrganizationSubscription(inactiveStatesOrgId, {
        requiredModule: { productKey: 'ERP', moduleKey: 'purchase' },
      });
      assert.equal(evalCancelled.allowed, false);
      assert.equal(evalCancelled.effectiveStatus, 'CANCELLED');

      // Re-assign ACTIVE plan with past period end -> EXPIRED effective status
      const pastStart = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
      const pastEnd = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
      await platformSubscriptionAdminService.assignPlan({
        organizationId: inactiveStatesOrgId,
        planId: starterPlanId,
        billingCycle: 'MONTHLY',
        startAt: pastStart,
        periodEnd: pastEnd,
        reason: 'Assign expired billing window',
        actor: {
          userId: platformOwnerId,
          email: platformOwnerEmail,
          platformRole: 'PLATFORM_OWNER',
        },
      });

      const expiredOverride = await platformEntitlementAdminService.overrideEntitlement({
        organizationId: inactiveStatesOrgId,
        productKey: 'WEBSITE',
        moduleKey: 'website',
        isEnabled: true,
        reason: 'Adjust website while expired',
        actor: {
          userId: platformOwnerId,
          email: platformOwnerEmail,
          platformRole: 'PLATFORM_OWNER',
        },
      });
      assert.equal(expiredOverride.subscription.effectiveStatus, 'EXPIRED');
      assert.equal(expiredOverride.subscription.blocksWorkspaceAccess, true);

      const evalExpired = await evaluateOrganizationSubscription(inactiveStatesOrgId, {
        requiredModule: { productKey: 'WEBSITE', moduleKey: 'website' },
      });
      assert.equal(evalExpired.allowed, false);
      assert.equal(evalExpired.effectiveStatus, 'EXPIRED');
    });

    it('Respects disabled and enabled manual overrides immediately when subscription is ACTIVE', async () => {
      // Currently on orgPaidId, ERP:sales was disabled via MANUAL_OVERRIDE
      const evalSalesDisabled = await evaluateOrganizationSubscription(orgPaidId, {
        requiredModule: { productKey: 'ERP', moduleKey: 'sales' },
      });
      assert.equal(evalSalesDisabled.allowed, false);
      assert.equal(evalSalesDisabled.statusCode, 403);

      // Revert ERP:sales back to PLAN baseline (true) -> allowed again
      await platformEntitlementAdminService.resetEntitlementToPlanBaseline({
        organizationId: orgPaidId,
        productKey: 'ERP',
        moduleKey: 'sales',
        reason: 'Restore sales to plan default',
        actor: {
          userId: platformOwnerId,
          email: platformOwnerEmail,
          platformRole: 'PLATFORM_OWNER',
        },
      });

      const evalSalesRestored = await evaluateOrganizationSubscription(orgPaidId, {
        requiredModule: { productKey: 'ERP', moduleKey: 'sales' },
      });
      assert.equal(evalSalesRestored.allowed, true);
    });
  });
});
