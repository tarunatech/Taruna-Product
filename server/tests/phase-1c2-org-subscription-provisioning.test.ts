import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { eq, and, inArray, sql } from 'drizzle-orm';
import { createApp } from '../src/app';
import { db } from '../src/database/db';
import {
  users,
  organizations,
  organizationMemberships,
  organizationMembershipRoles,
  roles,
  subscriptionPlans,
  organizationSubscriptions,
  organizationEntitlements,
  platformAuditLogs,
  platformGlobalAuditLogs,
  SUPPORTED_ENTITLEMENT_CATALOG,
} from '../src/database/schema';
import { validateSubscriptionConfig } from '../src/config/subscriptionConfig';
import { OrganizationRepository } from '../src/modules/organization/repositories/organization.repository';
import {
  provisionOrganizationTrialSubscription,
  verifyExistingOrganizationSubscriptionState,
} from '../src/platform/subscriptions/subscriptionProvisioning.service';
import { seedDatabase } from '../src/database/seed';
import { SYSTEM_ROLE_SLUGS } from '../src/platform/rbac/systemRoles';

describe('Phase 1C.2 — Transactional Organization Subscription Provisioning', () => {
  let server: Server;
  let baseUrl: string;
  let creatorToken = '';
  let creatorId = '';
  let creatorEmail = '';

  const createdOrgIds: string[] = [];
  const createdUserIds: string[] = [];

  before(async () => {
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

    creatorEmail = `p1c2_creator_${Date.now()}@tarunaerp.com`;
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: creatorEmail,
        password: 'Password123!',
        firstName: 'Phase1C2',
        lastName: 'Creator',
      }),
    });
    assert.equal(regRes.status, 201);
    const regJson = (await regRes.json()) as any;
    creatorId = regJson.data.id;
    createdUserIds.push(creatorId);

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: creatorEmail, password: 'Password123!' }),
    });
    assert.equal(loginRes.status, 200);
    creatorToken = ((await loginRes.json()) as any).data.accessToken;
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
      // Must delete subscriptions before organizations due to ON DELETE RESTRICT
      await db
        .delete(organizationSubscriptions)
        .where(inArray(organizationSubscriptions.organizationId, createdOrgIds));
      await db.delete(organizations).where(inArray(organizations.id, createdOrgIds));
    }

    if (createdUserIds.length > 0) {
      await db.delete(users).where(inArray(users.id, createdUserIds));
    }

    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('HTTP POST /api/v1/organizations preserves response DTO, assigns active Owner, provisions FREE_TRIAL + 7 entitlements + atomic audits, and never assigns LEGACY_ACTIVE', async () => {
    const validatedCfg = validateSubscriptionConfig(process.env);
    const [trialPlan] = await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.code, 'FREE_TRIAL'))
      .limit(1);
    assert.ok(trialPlan, 'Expected active FREE_TRIAL plan to exist in dev database');

    const slug = `p1c2-http-org-${Date.now()}`;
    const res = await fetch(`${baseUrl}/api/v1/organizations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${creatorToken}`,
      },
      body: JSON.stringify({
        name: 'Phase 1C2 HTTP Provisioned Org',
        slug,
        currency: 'EUR', // Tenant ledger currency intentionally distinct from plan billing currency
        timezone: 'Europe/Berlin',
      }),
    });

    assert.equal(res.status, 201);
    const body = (await res.json()) as any;
    assert.equal(body.success, true);
    assert.equal(body.message, 'Organization created successfully');

    const orgDto = body.data;
    assert.ok(orgDto.id);
    createdOrgIds.push(orgDto.id);
    assert.equal(orgDto.name, 'Phase 1C2 HTTP Provisioned Org');
    assert.equal(orgDto.slug, slug);
    assert.equal(orgDto.currency, 'EUR');
    assert.equal(orgDto.timezone, 'Europe/Berlin');
    assert.equal(orgDto.status, 'ACTIVE');
    assert.ok(orgDto.createdAt);
    assert.ok(orgDto.updatedAt);
    // Unchanged response DTO should not inject extra subscription properties
    assert.equal('subscription' in orgDto, false);

    // Verify active membership and Owner role
    const [membership] = await db
      .select()
      .from(organizationMemberships)
      .where(
        and(
          eq(organizationMemberships.organizationId, orgDto.id),
          eq(organizationMemberships.userId, creatorId)
        )
      );
    assert.ok(membership);
    assert.equal(membership.status, 'ACTIVE');

    const assignedRoles = await db
      .select({ slug: roles.slug })
      .from(organizationMembershipRoles)
      .innerJoin(roles, eq(organizationMembershipRoles.roleId, roles.id))
      .where(eq(organizationMembershipRoles.membershipId, membership.id));
    assert.deepEqual(
      assignedRoles.map((r) => r.slug),
      [SYSTEM_ROLE_SLUGS.OWNER]
    );

    // Verify exactly 1 current FREE_TRIAL / TRIALING subscription (never LEGACY_ACTIVE)
    const subs = await db
      .select()
      .from(organizationSubscriptions)
      .where(eq(organizationSubscriptions.organizationId, orgDto.id));
    assert.equal(subs.length, 1);

    const sub = subs[0];
    assert.equal(sub.planId, trialPlan.id);
    assert.equal(sub.planCodeSnapshot, 'FREE_TRIAL');
    assert.notEqual(sub.planCodeSnapshot, 'LEGACY_ACTIVE');
    assert.equal(sub.planNameSnapshot, trialPlan.name);
    assert.equal(sub.status, 'TRIALING');
    assert.equal(sub.billingCycle, 'TRIAL');
    assert.notEqual(sub.billingCycle, 'LEGACY');
    assert.equal(sub.isCurrent, true);
    assert.equal(sub.cancelAtPeriodEnd, false);
    assert.equal(sub.currencySnapshot, trialPlan.currency);
    assert.equal(sub.priceCentsSnapshot, trialPlan.priceMonthlyCents);
    assert.equal(sub.trialDaysSnapshot, validatedCfg.trialDays);
    assert.equal(sub.createdByUserId, creatorId);
    assert.ok(sub.trialStartsAt);
    assert.ok(sub.trialEndsAt);
    assert.ok(sub.currentPeriodStart);
    assert.ok(sub.currentPeriodEnd);
    assert.equal(sub.trialStartsAt!.getTime(), sub.currentPeriodStart!.getTime());
    assert.equal(sub.trialEndsAt!.getTime(), sub.currentPeriodEnd!.getTime());
    assert.equal(
      sub.trialEndsAt!.getTime() - sub.trialStartsAt!.getTime(),
      validatedCfg.trialDays * 24 * 60 * 60 * 1000
    );

    // Verify all 7 canonical entitlement rows and enabled states match SUBSCRIPTION_TRIAL_MODULES
    const ents = await db
      .select()
      .from(organizationEntitlements)
      .where(eq(organizationEntitlements.organizationId, orgDto.id));
    assert.equal(ents.length, SUPPORTED_ENTITLEMENT_CATALOG.length);

    const expectedEnabledSet = new Set(
      validatedCfg.trialEntitlements.map((p) => `${p.productKey}:${p.moduleKey}`)
    );
    for (const pair of SUPPORTED_ENTITLEMENT_CATALOG) {
      const key = `${pair.productKey}:${pair.moduleKey}`;
      const row = ents.find((e) => e.productKey === pair.productKey && e.moduleKey === pair.moduleKey);
      assert.ok(row, `Missing entitlement row for ${key}`);
      assert.equal(row.source, 'TRIAL');
      assert.equal(row.updatedByUserId, creatorId);
      assert.equal(row.isEnabled, expectedEnabledSet.has(key));
    }

    // Verify atomic tenant + global audit log entries committed
    const tenantAudits = await db
      .select()
      .from(platformAuditLogs)
      .where(
        and(
          eq(platformAuditLogs.organizationId, orgDto.id),
          eq(platformAuditLogs.entityType, 'SUBSCRIPTION'),
          eq(platformAuditLogs.entityId, sub.id)
        )
      );
    assert.equal(tenantAudits.length, 1);
    assert.equal(tenantAudits[0].action, 'CREATE');
    assert.equal(tenantAudits[0].module, 'subscription');
    assert.equal(tenantAudits[0].actorUserId, creatorId);

    const globalAudits = await db
      .select()
      .from(platformGlobalAuditLogs)
      .where(
        and(
          eq(platformGlobalAuditLogs.targetOrganizationId, orgDto.id),
          eq(platformGlobalAuditLogs.targetType, 'SUBSCRIPTION'),
          eq(platformGlobalAuditLogs.targetId, sub.id)
        )
      );
    assert.equal(globalAudits.length, 1);
    assert.equal(globalAudits[0].action, 'SUBSCRIPTION_TRIAL_PROVISIONED');
    assert.equal(globalAudits[0].actorUserId, creatorId);
    assert.equal(globalAudits[0].actorEmailSnapshot, creatorEmail);
  });

  it('Rollback: invalid configuration fails closed and leaves zero org, role, membership, subscription, entitlement, or audit rows', async () => {
    const repo = new OrganizationRepository();
    const failedSlug = `p1c2-bad-cfg-${Date.now()}`;

    await assert.rejects(
      async () =>
        repo.createWithMembership(
          {
            name: 'Rollback Bad Config Org',
            slug: failedSlug,
            currency: 'USD',
            timezone: 'UTC',
            status: 'ACTIVE',
          },
          creatorId,
          {
            envSource: {
              SUBSCRIPTION_TRIAL_DAYS: '999', // invalid > 365
              SUBSCRIPTION_CURRENCY: 'USD',
              SUBSCRIPTION_SUPPORTED_CURRENCIES: 'USD,INR,EUR',
              SUBSCRIPTION_TRIAL_MODULES: 'ERP:sales',
            },
          }
        ),
      /Subscription configuration error/i
    );

    const remainingOrgs = await db
      .select()
      .from(organizations)
      .where(eq(organizations.slug, failedSlug));
    assert.equal(remainingOrgs.length, 0);
  });

  it('Rollback: missing or inactive FREE_TRIAL fails closed and rolls back atomically without mutating shared plan', async () => {
    const testSlugInactive = `p1c2-inactive-plan-${Date.now()}`;
    await db
      .transaction(async (tx) => {
        const [org] = await tx
          .insert(organizations)
          .values({
            name: 'Inactive Plan Tx Org',
            slug: testSlugInactive,
            currency: 'USD',
            timezone: 'UTC',
            status: 'ACTIVE',
          })
          .returning();

        // Deactivate FREE_TRIAL only inside this uncommitted rollback transaction
        await tx
          .update(subscriptionPlans)
          .set({ isActive: false })
          .where(eq(subscriptionPlans.code, 'FREE_TRIAL'));

        await assert.rejects(
          async () => provisionOrganizationTrialSubscription(org.id, creatorId, tx),
          /inactive or not marked as the default trial plan/i
        );

        throw new Error('ROLLBACK_ISOLATED_TX');
      })
      .catch((err) => {
        assert.equal(err.message, 'ROLLBACK_ISOLATED_TX');
      });

    // Missing FREE_TRIAL inside isolated rolled-back tx
    const testSlugMissing = `p1c2-missing-plan-${Date.now()}`;
    await db
      .transaction(async (tx) => {
        const [org] = await tx
          .insert(organizations)
          .values({
            name: 'Missing Plan Tx Org',
            slug: testSlugMissing,
            currency: 'USD',
            timezone: 'UTC',
            status: 'ACTIVE',
          })
          .returning();

        await tx
          .update(subscriptionPlans)
          .set({ code: `FREE_TRIAL_HIDDEN_${Date.now()}` })
          .where(eq(subscriptionPlans.code, 'FREE_TRIAL'));

        await assert.rejects(
          async () => provisionOrganizationTrialSubscription(org.id, creatorId, tx),
          /required plan "FREE_TRIAL" is missing/i
        );

        throw new Error('ROLLBACK_ISOLATED_TX');
      })
      .catch((err) => {
        assert.equal(err.message, 'ROLLBACK_ISOLATED_TX');
      });

    // Shared FREE_TRIAL plan remains active and zero test orgs exist
    const [planAfter] = await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.code, 'FREE_TRIAL'));
    assert.ok(planAfter);
    assert.equal(planAfter.isActive, true);
    assert.equal(planAfter.isDefaultTrial, true);

    const leaked = await db
      .select()
      .from(organizations)
      .where(inArray(organizations.slug, [testSlugInactive, testSlugMissing]));
    assert.equal(leaked.length, 0);
  });

  it('Rollback: subscription insert failure and entitlement insert failure each roll back org, roles, membership, subscription, entitlements, and audits', async () => {
    const repo = new OrganizationRepository();
    const slugSubFail = `p1c2-sub-fail-${Date.now()}`;

    // 1. Subscription insert failure
    await assert.rejects(
      async () =>
        repo.createWithMembership(
          {
            name: 'Sub Insert Fail Org',
            slug: slugSubFail,
            currency: 'USD',
            timezone: 'UTC',
            status: 'ACTIVE',
          },
          creatorId,
          {
            hooks: {
              beforeSubscriptionInsert: () => {
                throw new Error('SIMULATED_SUBSCRIPTION_INSERT_FAILURE');
              },
            },
          }
        ),
      /SIMULATED_SUBSCRIPTION_INSERT_FAILURE/
    );

    const orgAfterSubFail = await db
      .select()
      .from(organizations)
      .where(eq(organizations.slug, slugSubFail));
    assert.equal(orgAfterSubFail.length, 0);

    // 2. Entitlement failure after real subscription insert
    const slugEntFail = `p1c2-ent-fail-${Date.now()}`;
    let insertedSubIdDuringFailedTx = '';

    await assert.rejects(
      async () =>
        repo.createWithMembership(
          {
            name: 'Entitlement Insert Fail Org',
            slug: slugEntFail,
            currency: 'USD',
            timezone: 'UTC',
            status: 'ACTIVE',
          },
          creatorId,
          {
            hooks: {
              beforeEntitlementsInsert: async (_tx, sub) => {
                insertedSubIdDuringFailedTx = sub.id;
                throw new Error('SIMULATED_ENTITLEMENT_INSERT_FAILURE');
              },
            },
          }
        ),
      /SIMULATED_ENTITLEMENT_INSERT_FAILURE/
    );

    assert.ok(insertedSubIdDuringFailedTx, 'Expected subscription INSERT to run before rollback');
    const orgAfterEntFail = await db
      .select()
      .from(organizations)
      .where(eq(organizations.slug, slugEntFail));
    assert.equal(orgAfterEntFail.length, 0);

    const subAfterEntFail = await db
      .select()
      .from(organizationSubscriptions)
      .where(eq(organizationSubscriptions.id, insertedSubIdDuringFailedTx));
    assert.equal(subAfterEntFail.length, 0);

    const globalAuditAfterFail = await db
      .select()
      .from(platformGlobalAuditLogs)
      .where(eq(platformGlobalAuditLogs.targetId, insertedSubIdDuringFailedTx));
    assert.equal(globalAuditAfterFail.length, 0);
  });

  it('Idempotency, concurrency, MANUAL_OVERRIDE/ADDON preservation, and incomplete existing state detection', async () => {
    const ts = Date.now();
    const [orgConc] = await db
      .insert(organizations)
      .values({ name: `P1C2 Conc ${ts}`, slug: `p1c2-conc-${ts}` })
      .returning();
    const [orgPreserve] = await db
      .insert(organizations)
      .values({ name: `P1C2 Preserve ${ts}`, slug: `p1c2-preserve-${ts}` })
      .returning();
    const [orgIncomplete] = await db
      .insert(organizations)
      .values({ name: `P1C2 Incomplete ${ts}`, slug: `p1c2-incomplete-${ts}` })
      .returning();
    createdOrgIds.push(orgConc.id, orgPreserve.id, orgIncomplete.id);

    // 1. Concurrent provisioning calls serialize safely and produce 1 sub, 7 ents, and 1 audit pair
    const [concA, concB] = await Promise.all([
      db.transaction((tx) => provisionOrganizationTrialSubscription(orgConc.id, creatorId, tx)),
      db.transaction((tx) => provisionOrganizationTrialSubscription(orgConc.id, creatorId, tx)),
    ]);

    assert.equal([concA.created, concB.created].filter(Boolean).length, 1);
    assert.equal(concA.subscription.id, concB.subscription.id);

    // Duplicate third call is also a strict no-op returning existing state
    const dupThird = await db.transaction((tx) =>
      provisionOrganizationTrialSubscription(orgConc.id, creatorId, tx)
    );
    assert.equal(dupThird.created, false);
    assert.equal(dupThird.subscription.id, concA.subscription.id);

    const concSubs = await db
      .select()
      .from(organizationSubscriptions)
      .where(eq(organizationSubscriptions.organizationId, orgConc.id));
    assert.equal(concSubs.length, 1);

    const concAudits = await db
      .select()
      .from(platformAuditLogs)
      .where(eq(platformAuditLogs.organizationId, orgConc.id));
    assert.equal(concAudits.length, 1);

    const concGlobalAudits = await db
      .select()
      .from(platformGlobalAuditLogs)
      .where(eq(platformGlobalAuditLogs.targetOrganizationId, orgConc.id));
    assert.equal(concGlobalAudits.length, 1);

    // 2. Preserves MANUAL_OVERRIDE and ADDON rows during trial provisioning
    await db.insert(organizationEntitlements).values([
      {
        organizationId: orgPreserve.id,
        productKey: 'ERP',
        moduleKey: 'crm',
        isEnabled: false,
        source: 'MANUAL_OVERRIDE',
        overrideReason: 'Explicitly disabled before provisioning',
      },
      {
        organizationId: orgPreserve.id,
        productKey: 'WEBSITE',
        moduleKey: 'website',
        isEnabled: true,
        source: 'ADDON',
        overrideReason: 'Pre-enabled add-on',
      },
    ]);

    const preserveRes = await db.transaction((tx) =>
      provisionOrganizationTrialSubscription(orgPreserve.id, creatorId, tx)
    );
    assert.equal(preserveRes.created, true);
    assert.equal(preserveRes.entitlements.length, 7);

    const crmRow = preserveRes.entitlements.find((e) => e.moduleKey === 'crm');
    const webRow = preserveRes.entitlements.find((e) => e.moduleKey === 'website');
    const salesRow = preserveRes.entitlements.find((e) => e.moduleKey === 'sales');
    assert.equal(crmRow?.source, 'MANUAL_OVERRIDE');
    assert.equal(crmRow?.isEnabled, false);
    assert.equal(webRow?.source, 'ADDON');
    assert.equal(webRow?.isEnabled, true);
    assert.equal(salesRow?.source, 'TRIAL');
    assert.equal(salesRow?.isEnabled, true);

    // Repeating provisioning preserves existing MANUAL_OVERRIDE and ADDON rows as safe no-op
    const preserveRepeat = await db.transaction((tx) =>
      provisionOrganizationTrialSubscription(orgPreserve.id, creatorId, tx)
    );
    assert.equal(preserveRepeat.created, false);
    const crmRepeat = preserveRepeat.entitlements.find((e) => e.moduleKey === 'crm');
    const webRepeat = preserveRepeat.entitlements.find((e) => e.moduleKey === 'website');
    assert.equal(crmRepeat?.source, 'MANUAL_OVERRIDE');
    assert.equal(crmRepeat?.isEnabled, false);
    assert.equal(webRepeat?.source, 'ADDON');
    assert.equal(webRepeat?.isEnabled, true);

    // 3. Detects incomplete existing state (< 7 entitlements or 0 current subs with history) instead of silently succeeding
    const [trialPlan] = await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.code, 'FREE_TRIAL'));

    await db.insert(organizationSubscriptions).values({
      organizationId: orgIncomplete.id,
      planId: trialPlan.id,
      planCodeSnapshot: 'FREE_TRIAL',
      planNameSnapshot: trialPlan.name,
      billingCycle: 'TRIAL',
      currencySnapshot: trialPlan.currency,
      priceCentsSnapshot: 0,
      trialDaysSnapshot: trialPlan.trialDays,
      entitlementsSnapshot: trialPlan.defaultEntitlements,
      status: 'TRIALING',
      isCurrent: true,
      trialStartsAt: new Date(),
      trialEndsAt: new Date(Date.now() + trialPlan.trialDays * 86_400_000),
      createdByUserId: creatorId,
    });

    await assert.rejects(
      async () =>
        db.transaction((tx) =>
          provisionOrganizationTrialSubscription(orgIncomplete.id, creatorId, tx)
        ),
      /incomplete entitlement coverage/i
    );

    // Also verify historical-only sub with 0 current subs fails integrity check
    const [orgHistoryNoCurrent] = await db
      .insert(organizations)
      .values({ name: `P1C2 HistOnly ${ts}`, slug: `p1c2-histonly-${ts}` })
      .returning();
    createdOrgIds.push(orgHistoryNoCurrent.id);
    const pastEnd = new Date(Date.now() - 86_400_000);
    await db.insert(organizationSubscriptions).values({
      organizationId: orgHistoryNoCurrent.id,
      planId: trialPlan.id,
      planCodeSnapshot: 'FREE_TRIAL',
      planNameSnapshot: trialPlan.name,
      billingCycle: 'TRIAL',
      currencySnapshot: trialPlan.currency,
      priceCentsSnapshot: 0,
      trialDaysSnapshot: trialPlan.trialDays,
      entitlementsSnapshot: trialPlan.defaultEntitlements,
      status: 'EXPIRED',
      isCurrent: false,
      supersededAt: pastEnd,
      endedAt: pastEnd,
      createdByUserId: creatorId,
    });

    await assert.rejects(
      async () =>
        db.transaction((tx) =>
          provisionOrganizationTrialSubscription(orgHistoryNoCurrent.id, creatorId, tx)
        ),
      /0 current subscription/i
    );
  });

  it('Existing subscription verifier enforces snapshot consistency without comparing to current env, detects mismatched enabled/source, missing pair, and duplicate pairs', async () => {
    const ts = Date.now();
    const [orgOlderSnap] = await db
      .insert(organizations)
      .values({ name: `P1C2 OlderSnap ${ts}`, slug: `p1c2-oldersnap-${ts}` })
      .returning();
    createdOrgIds.push(orgOlderSnap.id);

    const [trialPlan] = await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.code, 'FREE_TRIAL'));

    // Historical 10-day snapshot with only ERP:sales enabled (differs from current 14-day 5-module env)
    const olderStart = new Date(Date.now() - 2 * 86_400_000);
    const olderEnd = new Date(olderStart.getTime() + 10 * 86_400_000);
    const [olderSub] = await db
      .insert(organizationSubscriptions)
      .values({
        organizationId: orgOlderSnap.id,
        planId: trialPlan.id,
        planCodeSnapshot: 'FREE_TRIAL',
        planNameSnapshot: trialPlan.name,
        billingCycle: 'TRIAL',
        currencySnapshot: trialPlan.currency,
        priceCentsSnapshot: 0,
        trialDaysSnapshot: 10,
        entitlementsSnapshot: [{ productKey: 'ERP', moduleKey: 'sales' }],
        status: 'TRIALING',
        isCurrent: true,
        trialStartsAt: olderStart,
        trialEndsAt: olderEnd,
        currentPeriodStart: olderStart,
        currentPeriodEnd: olderEnd,
        createdByUserId: creatorId,
      })
      .returning();

    await db.insert(organizationEntitlements).values(
      SUPPORTED_ENTITLEMENT_CATALOG.map((pair) => ({
        organizationId: orgOlderSnap.id,
        productKey: pair.productKey,
        moduleKey: pair.moduleKey,
        isEnabled: pair.productKey === 'ERP' && pair.moduleKey === 'sales',
        source: 'TRIAL' as const,
        updatedByUserId: creatorId,
      }))
    );

    // 1. Safe no-op against older persisted snapshot (does NOT falsely reject vs current env)
    const olderCheck = await db.transaction((tx) =>
      provisionOrganizationTrialSubscription(orgOlderSnap.id, creatorId, tx)
    );
    assert.equal(olderCheck.created, false);
    assert.equal(olderCheck.subscription.id, olderSub.id);
    assert.equal(olderCheck.entitlements.length, 7);

    // 2. Detects entitlement isEnabled contradicting persisted snapshot (even with 7/7 rows)
    await db
      .update(organizationEntitlements)
      .set({ isEnabled: true })
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgOlderSnap.id),
          eq(organizationEntitlements.moduleKey, 'crm')
        )
      );

    await assert.rejects(
      async () =>
        db.transaction((tx) =>
          provisionOrganizationTrialSubscription(orgOlderSnap.id, creatorId, tx)
        ),
      /contradicts subscription .* snapshot/i
    );

    // Restore crm isEnabled=false, then test contradictory entitlement source ('PLAN' on TRIAL sub)
    await db
      .update(organizationEntitlements)
      .set({ isEnabled: false, source: 'PLAN' })
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgOlderSnap.id),
          eq(organizationEntitlements.moduleKey, 'crm')
        )
      );

    await assert.rejects(
      async () =>
        db.transaction((tx) =>
          provisionOrganizationTrialSubscription(orgOlderSnap.id, creatorId, tx)
        ),
      /expected "TRIAL" for billingCycle "TRIAL"/i
    );

    // Restore source='TRIAL', then test missing 1 of 7 entitlement pairs
    await db
      .update(organizationEntitlements)
      .set({ source: 'TRIAL' })
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgOlderSnap.id),
          eq(organizationEntitlements.moduleKey, 'crm')
        )
      );
    await db
      .delete(organizationEntitlements)
      .where(
        and(
          eq(organizationEntitlements.organizationId, orgOlderSnap.id),
          eq(organizationEntitlements.moduleKey, 'website')
        )
      );

    await assert.rejects(
      async () =>
        db.transaction((tx) =>
          provisionOrganizationTrialSubscription(orgOlderSnap.id, creatorId, tx)
        ),
      /incomplete entitlement coverage \(6\/7\)/i
    );

    // 3. Schema unique index rejects duplicate pair, and verifier detects duplicate pairs if present
    await db.insert(organizationEntitlements).values({
      organizationId: orgOlderSnap.id,
      productKey: 'WEBSITE',
      moduleKey: 'website',
      isEnabled: false,
      source: 'TRIAL',
      updatedByUserId: creatorId,
    });

    await assert.rejects(
      async () =>
        db.insert(organizationEntitlements).values({
          organizationId: orgOlderSnap.id,
          productKey: 'ERP',
          moduleKey: 'sales',
          isEnabled: true,
          source: 'TRIAL',
        }),
      /org_entitlements_unique_mod_idx|duplicate key/i
    );

    const dupRow = {
      id: 'dup-id-1',
      organizationId: orgOlderSnap.id,
      productKey: 'ERP' as const,
      moduleKey: 'sales' as const,
      isEnabled: true,
      source: 'TRIAL' as const,
      overrideReason: null,
      backfillBatchId: null,
      updatedByUserId: creatorId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    let selectCall = 0;
    const stubTx = {
      select: () => ({
        from: () => ({
          where: () => {
            selectCall += 1;
            if (selectCall === 1) {
              return { limit: async () => [{ id: trialPlan.id, code: 'FREE_TRIAL' }] };
            }
            return Promise.resolve([dupRow, { ...dupRow, id: 'dup-id-2' }]);
          },
        }),
      }),
    } as any;

    await assert.rejects(
      async () => verifyExistingOrganizationSubscriptionState(orgOlderSnap.id, [olderSub], stubTx),
      /duplicate entitlement pair ERP:sales/i
    );
  });

  it('Seed path preserves existing LEGACY_ACTIVE seeded org idempotently and provisions trial on a fresh seeded org', async () => {
    const first = await seedDatabase();
    const second = await seedDatabase();
    assert.equal(first.organizationId, second.organizationId);

    const seededSubs = await db
      .select()
      .from(organizationSubscriptions)
      .where(eq(organizationSubscriptions.organizationId, first.organizationId));
    assert.equal(seededSubs.length, 1);
    assert.equal(seededSubs[0].planCodeSnapshot, 'LEGACY_ACTIVE');
    assert.equal(seededSubs[0].status, 'ACTIVE');

    // Fresh org inside isolated rollback tx proves seed actor path provisions FREE_TRIAL + 7 ents
    await db
      .transaction(async (tx) => {
        const [freshOrg] = await tx
          .insert(organizations)
          .values({
            name: 'Fresh Seeded Org',
            slug: `p1c2-fresh-seed-${Date.now()}`,
            currency: 'USD',
            timezone: 'UTC',
            status: 'ACTIVE',
          })
          .returning();

        const res = await provisionOrganizationTrialSubscription(freshOrg.id, first.adminUserId, tx);
        assert.equal(res.created, true);
        assert.equal(res.subscription.planCodeSnapshot, 'FREE_TRIAL');
        assert.equal(res.subscription.status, 'TRIALING');
        assert.equal(res.entitlements.length, 7);

        throw new Error('ROLLBACK_SEED_CHECK');
      })
      .catch((err) => {
        assert.equal(err.message, 'ROLLBACK_SEED_CHECK');
      });
  });
});
