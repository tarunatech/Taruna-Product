import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Server } from 'node:http';
import { eq, inArray } from 'drizzle-orm';
import { createApp } from '../src/app';
import { db } from '../src/database/db';
import {
  organizationEntitlements,
  organizationSubscriptions,
  organizations,
  platformAuditLogs,
  platformGlobalAuditLogs,
  SUPPORTED_ENTITLEMENT_CATALOG,
  users,
} from '../src/database/schema';
import {
  evaluatePasswordRequirements,
  loginSchema,
  registerSchema,
} from '../../client/src/features/auth/schemas/authSchema';
import {
  reconcileUserOrganizationSelection,
  resolvePlatformOwnerPostLoginPath,
  sanitizeIntendedRedirect,
} from '../../client/src/features/auth/utils/onboardingRouting';
import { evaluatePlatformRoleAccess } from '../../client/src/features/auth/hooks/platformRoleAccess';
import { extractApiError } from '../../client/src/utils/apiError';
import type { DiscoverableUserOrganization } from '../../client/src/features/platform/types/platform.types';

function makeActiveOrg(id: string, name: string): DiscoverableUserOrganization {
  return {
    id,
    name,
    slug: name.toLowerCase().replace(/\s+/g, '-'),
    currency: 'USD',
    timezone: 'UTC',
    status: 'ACTIVE',
    membershipStatus: 'ACTIVE',
    joinedAt: '2026-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function makeSuspendedOrg(id: string, name: string): DiscoverableUserOrganization {
  return {
    id,
    name,
    slug: name.toLowerCase().replace(/\s+/g, '-'),
    status: 'SUSPENDED',
  };
}

describe('Phase UX-1 — Onboarding, Role-Aware Redirects & Registration Alignment Tests', () => {
  let appServer: Server;
  let baseUrl = '';
  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];

  before(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      appServer = app.listen(0, () => {
        const addr = appServer.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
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

    if (createdUserIds.length > 0) {
      await db.delete(users).where(inArray(users.id, createdUserIds));
    }

    if (appServer) {
      await new Promise<void>((resolve) => appServer.close(() => resolve()));
    }
  });

  describe('1. Platform Owner Post-Login Routing & Role Separation', () => {
    it('Routes PLATFORM_OWNER directly to /app/platform/admin and blocks tenant-only/open redirects', () => {
      assert.equal(resolvePlatformOwnerPostLoginPath(null), '/app/platform/admin');
      assert.equal(resolvePlatformOwnerPostLoginPath('/dashboard'), '/app/platform/admin');
      assert.equal(resolvePlatformOwnerPostLoginPath('/crm/leads'), '/app/platform/admin');
      assert.equal(resolvePlatformOwnerPostLoginPath('https://evil.example/phish'), '/app/platform/admin');
      assert.equal(resolvePlatformOwnerPostLoginPath('//evil.example'), '/app/platform/admin');
      assert.equal(resolvePlatformOwnerPostLoginPath('/\\evil.example'), '/app/platform/admin');
      assert.equal(
        resolvePlatformOwnerPostLoginPath('/app/platform/admin/plans'),
        '/app/platform/admin/plans'
      );
      assert.equal(
        sanitizeIntendedRedirect('/app/platform/admin/audit-logs?page=2', 'PLATFORM_OWNER'),
        '/app/platform/admin/audit-logs?page=2'
      );
      assert.equal(sanitizeIntendedRedirect('/app/platform/admin', 'USER'), null);
    });

    it('Does not require tenant permissions for Platform Owner and prevents tenant Owner impersonation', () => {
      assert.equal(
        evaluatePlatformRoleAccess({
          status: 'authenticated',
          isAuthenticated: true,
          platformRole: 'PLATFORM_OWNER',
          allowedRoles: ['PLATFORM_OWNER'],
        }),
        'authorized'
      );
      assert.equal(
        evaluatePlatformRoleAccess({
          status: 'authenticated',
          isAuthenticated: true,
          platformRole: 'USER',
          allowedRoles: ['PLATFORM_OWNER'],
        }),
        'denied'
      );

      const useAuthSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/auth/hooks/useAuth.ts'),
        'utf8'
      );
      assert.ok(useAuthSrc.includes("normalizeClientPlatformRole(user.platformRole) === 'PLATFORM_OWNER'"));

      const loginFormSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/auth/components/LoginForm.tsx'),
        'utf8'
      );
      assert.ok(loginFormSrc.includes('resolvePlatformOwnerPostLoginPath'));
    });
  });

  describe('2. Normal User Post-Login Routing, Multi-Org & Suspended Recovery', () => {
    it('Routes 0-org user to /app/onboarding, 1-org user to workspace, and suspended-only Owner to /app/platform/subscription', () => {
      const zeroOrgs = reconcileUserOrganizationSelection({
        discoverableOrgs: [],
        storedActiveOrgId: 'stale-org-from-another-session',
      });
      assert.equal(zeroOrgs.scenario, 'NO_ORGANIZATIONS');
      assert.equal(zeroOrgs.shouldClearStoredOrgId, true);
      assert.equal(zeroOrgs.autoSelectOrgId, null);
      assert.equal(zeroOrgs.nextPath, '/app/onboarding');

      const org1 = makeActiveOrg('11111111-1111-4111-8111-111111111111', 'Alpha Org');
      const oneOrg = reconcileUserOrganizationSelection({
        discoverableOrgs: [org1],
        storedActiveOrgId: null,
        intendedPath: '/crm/leads',
      });
      assert.equal(oneOrg.scenario, 'SINGLE_ACTIVE_ORG');
      assert.equal(oneOrg.autoSelectOrgId, org1.id);
      assert.equal(oneOrg.nextPath, '/crm/leads');

      const suspOrg = makeSuspendedOrg('22222222-2222-4222-8222-222222222222', 'Suspended Org');
      const suspendedOnly = reconcileUserOrganizationSelection({
        discoverableOrgs: [suspOrg],
        storedActiveOrgId: suspOrg.id,
        intendedPath: '/dashboard',
      });
      assert.equal(suspendedOnly.scenario, 'SUSPENDED_OWNER_ONLY');
      assert.equal(suspendedOnly.shouldClearStoredOrgId, true);
      assert.equal(suspendedOnly.autoSelectOrgId, null);
      assert.equal(suspendedOnly.nextPath, '/app/platform/subscription');
    });

    it('Preserves valid multi-org selection and requires selection when stored org is absent or unauthorized', () => {
      const org1 = makeActiveOrg('11111111-1111-4111-8111-111111111111', 'Alpha Org');
      const org2 = makeActiveOrg('33333333-3333-4333-8333-333333333333', 'Beta Org');

      const preserved = reconcileUserOrganizationSelection({
        discoverableOrgs: [org1, org2],
        storedActiveOrgId: org2.id,
      });
      assert.equal(preserved.scenario, 'MULTI_ACTIVE_ORG_SELECTED');
      assert.equal(preserved.verifiedActiveOrgId, org2.id);
      assert.equal(preserved.shouldClearStoredOrgId, false);
      assert.equal(preserved.nextPath, '/dashboard');

      const needsSelection = reconcileUserOrganizationSelection({
        discoverableOrgs: [org1, org2],
        storedActiveOrgId: '99999999-9999-4999-8999-999999999999',
      });
      assert.equal(needsSelection.scenario, 'MULTI_ACTIVE_ORG_NEEDS_SELECTION');
      assert.equal(needsSelection.shouldClearStoredOrgId, true);
      assert.equal(needsSelection.autoSelectOrgId, null);
      assert.equal(needsSelection.nextPath, '/app/platform/organizations');
    });
  });

  describe('3. Registration Validation Alignment, Error Extraction & Confirmation Flow', () => {
    it('Aligns client password policy with backend and evaluates checklist rules accurately', () => {
      // Old weak 6-char password must now be rejected on the client
      const tooShort = registerSchema.safeParse({
        name: 'Alice Example',
        email: 'alice@example.com',
        password: 'Ab1!cd',
      });
      assert.equal(tooShort.success, false);

      // Missing special character must fail
      const noSpecial = registerSchema.safeParse({
        name: 'Alice Example',
        email: 'alice@example.com',
        password: 'Password123',
      });
      assert.equal(noSpecial.success, false);

      // Valid password & normalized email passes cleanly
      const valid = registerSchema.safeParse({
        name: '  Alice Example  ',
        email: '  Alice.Example@TarunaERP.com  ',
        password: 'StrongPass1!',
      });
      assert.equal(valid.success, true);
      if (valid.success) {
        assert.equal(valid.data.email, 'alice.example@tarunaerp.com');
        assert.equal(valid.data.name, 'Alice Example');
      }

      const checkWeak = evaluatePasswordRequirements('abc1');
      assert.equal(checkWeak.hasMinLength, false);
      assert.equal(checkWeak.hasUppercase, false);
      assert.equal(checkWeak.hasLowercase, true);
      assert.equal(checkWeak.hasNumber, true);
      assert.equal(checkWeak.hasSpecialChar, false);
      assert.equal(checkWeak.isValid, false);

      const checkStrong = evaluatePasswordRequirements('StrongPass1!');
      assert.equal(checkStrong.isValid, true);

      assert.equal(loginSchema.safeParse({ email: '  USER@Example.COM ', password: 'x' }).success, true);
    });

    it('Extracts backend 422 field errors cleanly and enforces UI registration confirmation wiring', () => {
      const parsed = extractApiError({
        response: {
          status: 422,
          data: {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Validation failed for request',
              details: [
                {
                  field: 'password',
                  message:
                    'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
                },
              ],
            },
          },
        },
      });
      assert.equal(parsed.statusCode, 422);
      assert.match(parsed.fieldErrors.password, /uppercase letter/i);

      const registerFormSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/auth/components/RegisterForm.tsx'),
        'utf8'
      );
      assert.ok(registerFormSrc.includes('extractApiError'));
      assert.ok(registerFormSrc.includes('registrationSuccess: true'));
      assert.ok(registerFormSrc.includes('registeredEmail: result.data.email'));

      const loginFormSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/auth/components/LoginForm.tsx'),
        'utf8'
      );
      assert.ok(loginFormSrc.includes('Account created successfully. Please sign in.'));

      const registerPageSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/auth/pages/RegisterPage.tsx'),
        'utf8'
      );
      assert.ok(registerPageSrc.includes('auth-split-container'));
      assert.ok(registerFormSrc.includes('Show password') || registerFormSrc.includes('Hide password'));
    });

    it('Enforces backend password policy and forces platformRole=USER even when client injects PLATFORM_OWNER', async () => {
      const email = `p1ux1_user_${Date.now()}@test.com`;

      const weakRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Weak User',
          email,
          password: 'weak',
        }),
      });
      assert.equal(weakRes.status, 422);

      // Register with attempted privilege escalation in body
      const registerRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Normal Owner User',
          email,
          password: 'ValidUserPass1!',
          platformRole: 'PLATFORM_OWNER',
        }),
      });
      assert.equal(registerRes.status, 201);
      const regBody = (await registerRes.json()) as any;
      createdUserIds.push(regBody.data.id);
      assert.equal(regBody.data.platformRole, 'USER');

      // Login and verify normal user cannot access Platform Admin API
      const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password: 'ValidUserPass1!',
        }),
      });
      assert.equal(loginRes.status, 200);
      const loginBody = (await loginRes.json()) as any;
      assert.equal(loginBody.data.user.platformRole, 'USER');

      const token = loginBody.data.accessToken as string;
      const adminRes = await fetch(`${baseUrl}/api/v1/platform/admin/overview`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(adminRes.status, 403);

      // Onboarding -> single transactional org creation provisions Owner + FREE_TRIAL + 7 entitlements
      const createOrgRes = await fetch(`${baseUrl}/api/v1/organizations`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'UX1 Onboarding Org',
        }),
      });
      assert.equal(createOrgRes.status, 201);
      const orgBody = (await createOrgRes.json()) as any;
      const orgId = orgBody.data.id as string;
      createdOrgIds.push(orgId);

      // Tenant Owner role active, Platform Admin still strictly forbidden (403)
      const adminAfterOrgRes = await fetch(`${baseUrl}/api/v1/platform/admin/overview`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Organization-ID': orgId,
        },
      });
      assert.equal(adminAfterOrgRes.status, 403);

      // Single FREE_TRIAL subscription and 7 canonical entitlements provisioned
      const subs = await db
        .select()
        .from(organizationSubscriptions)
        .where(eq(organizationSubscriptions.organizationId, orgId));
      assert.equal(subs.length, 1);
      assert.equal(subs[0].status, 'TRIALING');
      assert.equal(subs[0].planCodeSnapshot, 'FREE_TRIAL');

      const ents = await db
        .select()
        .from(organizationEntitlements)
        .where(eq(organizationEntitlements.organizationId, orgId));
      assert.equal(ents.length, SUPPORTED_ENTITLEMENT_CATALOG.length);
    });
  });

  describe('4. Onboarding Page & Membership-Verified Org Switching', () => {
    it('Reuses existing CreateOrganizationModal/useOrganizations flow cleanly without duplicating provisioning', () => {
      const onboardingSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/pages/OnboardingPage.tsx'),
        'utf8'
      );
      assert.ok(onboardingSrc.includes('CreateOrganizationModal'));
      assert.ok(onboardingSrc.includes('useOrganizations'));
      assert.ok(onboardingSrc.includes('Create Your First Workspace'));
      assert.ok(onboardingSrc.includes('Organization Owner'));
      assert.ok(onboardingSrc.includes('FREE_TRIAL'));
      assert.ok(onboardingSrc.includes('Logout'));
      assert.ok(onboardingSrc.includes('ROUTES.DASHBOARD'));

      const useOrgsSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/hooks/useOrganizations.ts'),
        'utf8'
      );
      assert.ok(useOrgsSrc.includes('organizationApi.getById(nextOrgId)'));
      assert.ok(useOrgsSrc.includes('setCurrentOrganizationId(verifiedOrg.id)'));
      assert.ok(useOrgsSrc.includes("queryKey: ['hr']"));
      assert.ok(useOrgsSrc.includes("queryKey: ['purchase']"));
      assert.ok(useOrgsSrc.includes("queryKey: ['tenant']"));
    });
  });
});
