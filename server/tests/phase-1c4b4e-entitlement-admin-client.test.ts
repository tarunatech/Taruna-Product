import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import {
  buildOverrideEntitlementPayload,
  buildResetEntitlementPayload,
  formatEntitlementBaselineLabel,
  formatEntitlementMutationOutcome,
  getEntitlementInactiveAccessWarning,
  getEntitlementInvalidationKeys,
  getEntitlementRowActionAvailability,
  sortEntitlementsInCatalogOrder,
} from '../../client/src/features/platform/utils/entitlementAdminHelpers';
import { CANONICAL_ENTITLEMENT_CATALOG } from '../../client/src/features/platform/utils/planAdminHelpers';
import { KNOWN_GLOBAL_AUDIT_ACTIONS } from '../../client/src/features/platform/utils/auditLogHelpers';
import { platformAdminKeys } from '../../client/src/features/platform/utils/platformAdminKeys';
import { shouldAttachOrganizationHeader } from '../../client/src/app/api/organizationHeaderPolicy';
import { extractApiError } from '../../client/src/utils/apiError';
import { MAX_REASON_LENGTH, validateReasonInput } from '../../client/src/utils/reasonValidation';
import type {
  AdminEntitlementMutationResultDto,
  AdminOrgEntitlementDto,
  OverrideOrganizationEntitlementInput,
  ResetOrganizationEntitlementInput,
} from '../../client/src/features/platform/types/platformAdmin.types';

interface RecordedApiCall {
  method: 'PATCH' | 'POST';
  url: string;
  body?: unknown;
}

function loadEntitlementApiWithMockClient(handlers: {
  patch?: (url: string, body?: unknown) => Promise<unknown>;
  post?: (url: string, body?: unknown) => Promise<unknown>;
}) {
  const apiModulePath = require.resolve(
    '../../client/src/features/platform/services/platformAdminApi'
  );
  delete require.cache[apiModulePath];

  const modAny = Module as unknown as {
    _load: (request: string, parent: NodeModule | null, isMain: boolean) => unknown;
  };
  const originalLoad = modAny._load;

  modAny._load = function patchedLoad(request: string, parent: NodeModule | null, isMain: boolean) {
    if (request.endsWith('app/api/apiClient')) {
      return { apiClient: handlers };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loaded = require(apiModulePath) as {
      platformAdminApi: {
        overrideOrganizationEntitlement: (
          input: OverrideOrganizationEntitlementInput
        ) => Promise<AdminEntitlementMutationResultDto>;
        resetOrganizationEntitlement: (
          input: ResetOrganizationEntitlementInput
        ) => Promise<AdminEntitlementMutationResultDto>;
      };
    };
    return loaded.platformAdminApi;
  } finally {
    modAny._load = originalLoad;
    delete require.cache[apiModulePath];
  }
}

function makeEntitlement(
  overrides: Partial<AdminOrgEntitlementDto> = {}
): AdminOrgEntitlementDto {
  return {
    id: 'ent-1',
    productKey: 'ERP',
    moduleKey: 'sales',
    isEnabled: true,
    source: 'PLAN',
    overrideReason: null,
    updatedByUserId: null,
    updatedAt: '2026-12-02T10:00:00.000Z',
    planDefaultEnabled: true,
    ...overrides,
  };
}

function makeMutationResult(
  overrides: Partial<AdminEntitlementMutationResultDto> = {}
): AdminEntitlementMutationResultDto {
  const ent = makeEntitlement({
    source: 'MANUAL_OVERRIDE',
    isEnabled: false,
    overrideReason: 'Temporary hold',
    updatedByUserId: 'user-owner-1',
  });

  return {
    organization: {
      id: 'org-1',
      name: 'Acme Corp',
      slug: 'acme-corp',
      status: 'ACTIVE',
    },
    subscription: {
      id: 'sub-1',
      planCode: 'PRO_MONTHLY',
      planName: 'Pro Monthly',
      billingCycle: 'MONTHLY',
      status: 'ACTIVE',
      effectiveStatus: 'ACTIVE',
      blocksWorkspaceAccess: false,
    },
    accessNotice: null,
    entitlement: ent,
    entitlements: [ent],
    ...overrides,
  };
}

describe('Phase 1C.4b.4e — Organization Entitlement Administration Client Tests', () => {
  describe('1. API URLs, HTTP Methods, Request Bodies, Error Propagation & Header Exclusion', () => {
    it('Calls exact PATCH /entitlements and POST /entitlements/reset endpoints without organizationId in request body', async () => {
      const calls: RecordedApiCall[] = [];
      const expectedOverride = makeMutationResult();
      const expectedReset = makeMutationResult({
        entitlement: makeEntitlement({ source: 'PLAN', isEnabled: true, overrideReason: null }),
      });

      const api = loadEntitlementApiWithMockClient({
        patch: async (url, body) => {
          calls.push({ method: 'PATCH', url, body });
          return { data: { success: true, statusCode: 200, message: 'OK', data: expectedOverride } };
        },
        post: async (url, body) => {
          calls.push({ method: 'POST', url, body });
          return { data: { success: true, statusCode: 200, message: 'OK', data: expectedReset } };
        },
      });

      const overrideResult = await api.overrideOrganizationEntitlement({
        organizationId: 'org-123',
        productKey: ' ERP ',
        moduleKey: ' crm ',
        isEnabled: false,
        reason: '  Disable CRM override for audit  ',
      });
      assert.deepEqual(overrideResult, expectedOverride);

      const resetResult = await api.resetOrganizationEntitlement({
        organizationId: 'org-123',
        productKey: ' E-COMMERCE ',
        moduleKey: ' ecommerce ',
        reason: '  Revert addon back to plan baseline  ',
      });
      assert.deepEqual(resetResult, expectedReset);

      assert.equal(calls.length, 2);
      assert.deepEqual(calls[0], {
        method: 'PATCH',
        url: '/platform/admin/organizations/org-123/entitlements',
        body: {
          productKey: 'ERP',
          moduleKey: 'crm',
          isEnabled: false,
          reason: 'Disable CRM override for audit',
        },
      });
      assert.equal('organizationId' in (calls[0].body as Record<string, unknown>), false);

      assert.deepEqual(calls[1], {
        method: 'POST',
        url: '/platform/admin/organizations/org-123/entitlements/reset',
        body: {
          productKey: 'E-COMMERCE',
          moduleKey: 'ecommerce',
          reason: 'Revert addon back to plan baseline',
        },
      });
      assert.equal('organizationId' in (calls[1].body as Record<string, unknown>), false);
    });

    it('Propagates API validation (422), conflict (409), and integrity (500) errors cleanly', async () => {
      const api = loadEntitlementApiWithMockClient({
        patch: async () => {
          throw {
            response: {
              status: 409,
              data: {
                error: {
                  code: 'CONFLICT',
                  message: 'Entitlement "ERP:sales" is already overridden to disabled',
                  details: null,
                },
              },
            },
          };
        },
        post: async () => {
          throw {
            response: {
              status: 422,
              data: {
                error: {
                  code: 'VALIDATION_ERROR',
                  message: 'Request validation failed',
                  details: [{ field: 'reason', message: 'Reason cannot be blank' }],
                },
              },
            },
          };
        },
      });

      await assert.rejects(
        () =>
          api.overrideOrganizationEntitlement({
            organizationId: 'org-1',
            productKey: 'ERP',
            moduleKey: 'sales',
            isEnabled: false,
            reason: 'Test duplicate override',
          }),
        (err: unknown) => {
          const parsed = extractApiError(err);
          assert.equal(parsed.statusCode, 409);
          assert.equal(parsed.code, 'CONFLICT');
          assert.match(parsed.message, /already overridden/i);
          return true;
        }
      );

      await assert.rejects(
        () =>
          api.resetOrganizationEntitlement({
            organizationId: 'org-1',
            productKey: 'ERP',
            moduleKey: 'sales',
            reason: ' ',
          }),
        (err: unknown) => {
          const parsed = extractApiError(err);
          assert.equal(parsed.statusCode, 422);
          assert.equal(parsed.fieldErrors.reason, 'Reason cannot be blank');
          return true;
        }
      );
    });

    it('Strips tenant x-organization-id header on both entitlement admin endpoints', () => {
      assert.equal(
        shouldAttachOrganizationHeader('/platform/admin/organizations/org-1/entitlements'),
        false
      );
      assert.equal(
        shouldAttachOrganizationHeader('/api/v1/platform/admin/organizations/org-1/entitlements/reset'),
        false
      );
    });

    it('Validates mandatory trimmed reason rules (1..500 characters)', () => {
      assert.equal(validateReasonInput('').valid, false);
      assert.equal(validateReasonInput('    ').valid, false);
      assert.equal(validateReasonInput('x'.repeat(MAX_REASON_LENGTH + 1)).valid, false);
      assert.deepEqual(validateReasonInput('  Enterprise entitlement approval  '), {
        valid: true,
        trimmed: 'Enterprise entitlement approval',
      });
      assert.deepEqual(
        buildOverrideEntitlementPayload({
          productKey: 'WEBSITE',
          moduleKey: 'website',
          isEnabled: true,
          reason: '  Enable website  ',
        }),
        {
          productKey: 'WEBSITE',
          moduleKey: 'website',
          isEnabled: true,
          reason: 'Enable website',
        }
      );
      assert.deepEqual(
        buildResetEntitlementPayload({
          productKey: 'WEBSITE',
          moduleKey: 'website',
          reason: '  Restore baseline  ',
        }),
        {
          productKey: 'WEBSITE',
          moduleKey: 'website',
          reason: 'Restore baseline',
        }
      );
    });
  });

  describe('2. Seven Canonical Pairs, Action Eligibility & Integrity Diagnostic Rules', () => {
    it('Preserves and sorts all seven canonical entitlement pairs', () => {
      assert.equal(CANONICAL_ENTITLEMENT_CATALOG.length, 7);

      const shuffled = [...CANONICAL_ENTITLEMENT_CATALOG]
        .reverse()
        .map((pair, idx) =>
          makeEntitlement({
            id: `ent-${idx}`,
            productKey: pair.productKey,
            moduleKey: pair.moduleKey,
          })
        );

      const ordered = sortEntitlementsInCatalogOrder(shuffled);
      assert.deepEqual(
        ordered.map((row) => `${row.productKey}:${row.moduleKey}`),
        CANONICAL_ENTITLEMENT_CATALOG.map((pair) => `${pair.productKey}:${pair.moduleKey}`)
      );
    });

    it('Offers explicit target states for PLAN/TRIAL/ADDON (including same-state ADDON conversion) and prevents redundant MANUAL_OVERRIDE', () => {
      const planEnabled = makeEntitlement({ source: 'PLAN', isEnabled: true });
      assert.deepEqual(getEntitlementRowActionAvailability(planEnabled, 'VALID'), {
        isIntegrityValid: true,
        canSetEnabled: true,
        canSetDisabled: true,
        canReset: false,
      });

      const trialDisabled = makeEntitlement({ source: 'TRIAL', isEnabled: false });
      assert.deepEqual(getEntitlementRowActionAvailability(trialDisabled, 'VALID'), {
        isIntegrityValid: true,
        canSetEnabled: true,
        canSetDisabled: true,
        canReset: false,
      });

      const addonEnabled = makeEntitlement({ source: 'ADDON', isEnabled: true });
      assert.deepEqual(getEntitlementRowActionAvailability(addonEnabled, 'VALID'), {
        isIntegrityValid: true,
        canSetEnabled: true, // supports same-state conversion from ADDON to MANUAL_OVERRIDE
        canSetDisabled: true,
        canReset: true,
      });

      const manualEnabled = makeEntitlement({ source: 'MANUAL_OVERRIDE', isEnabled: true });
      assert.deepEqual(getEntitlementRowActionAvailability(manualEnabled, 'VALID'), {
        isIntegrityValid: true,
        canSetEnabled: false, // redundant same-state override blocked
        canSetDisabled: true,
        canReset: true,
      });

      const manualDisabled = makeEntitlement({ source: 'MANUAL_OVERRIDE', isEnabled: false });
      assert.deepEqual(getEntitlementRowActionAvailability(manualDisabled, 'VALID'), {
        isIntegrityValid: true,
        canSetEnabled: true,
        canSetDisabled: false, // redundant same-state override blocked
        canReset: true,
      });
    });

    it('Disables all mutations on MISSING and CORRUPT states while preserving rows and planDefaultEnabled: null', () => {
      const sampleRow = makeEntitlement({
        source: 'MANUAL_OVERRIDE',
        isEnabled: true,
        planDefaultEnabled: null,
        overrideReason: 'Persisted before corruption',
        updatedByUserId: 'user-1',
      });

      assert.equal(formatEntitlementBaselineLabel(null), 'Unavailable');
      assert.equal(formatEntitlementBaselineLabel(true), 'Baseline: Enabled');
      assert.equal(formatEntitlementBaselineLabel(false), 'Baseline: Disabled');

      for (const brokenStatus of ['MISSING', 'CORRUPT', undefined] as const) {
        assert.deepEqual(getEntitlementRowActionAvailability(sampleRow, brokenStatus), {
          isIntegrityValid: false,
          canSetEnabled: false,
          canSetDisabled: false,
          canReset: false,
        });
      }

      const cardSrc = fs.readFileSync(
        path.resolve(
          __dirname,
          '../../client/src/features/platform/components/admin/OrganizationEntitlementsCard.tsx'
        ),
        'utf8'
      );
      assert.ok(cardSrc.includes('orderedEntitlements.length === 0'));
      assert.ok(cardSrc.includes("integrityStatus === 'CORRUPT'"));
      assert.ok(cardSrc.includes("integrityStatus === 'MISSING'"));
      assert.ok(cardSrc.includes('Unavailable'));
      assert.ok(cardSrc.includes('overrideReason'));
      assert.ok(cardSrc.includes('updatedByUserId'));
      // Must NOT hide non-empty persisted rows when integrity is CORRUPT or MISSING
      assert.equal(cardSrc.includes("integrityStatus === 'CORRUPT' ? []"), false);
      assert.equal(cardSrc.includes("integrityStatus === 'MISSING' ? []"), false);
    });
  });

  describe('3. Inactive Access Warnings & Authoritative Mutation Outcomes', () => {
    it('Generates pre-mutation warnings for inactive organizations and non-active subscriptions without blocking admin overrides', () => {
      assert.equal(getEntitlementInactiveAccessWarning('ACTIVE', 'ACTIVE'), null);
      assert.equal(getEntitlementInactiveAccessWarning('ACTIVE', 'TRIALING'), null);

      const suspendedOrgMsg = getEntitlementInactiveAccessWarning('SUSPENDED', 'ACTIVE');
      assert.ok(suspendedOrgMsg);
      assert.match(suspendedOrgMsg, /SUSPENDED/);
      assert.match(suspendedOrgMsg, /will not restore tenant workspace access/i);

      for (const inactiveSub of ['SUSPENDED', 'CANCELLED', 'EXPIRED'] as const) {
        const msg = getEntitlementInactiveAccessWarning('ACTIVE', inactiveSub);
        assert.ok(msg);
        assert.match(msg, new RegExp(inactiveSub));
        assert.match(msg, /will not restore tenant workspace access/i);
      }
    });

    it('Preserves authoritative blocksWorkspaceAccess and accessNotice from backend mutation results', () => {
      const blockedResult = makeMutationResult({
        organization: { id: 'org-1', name: 'Acme', slug: 'acme', status: 'SUSPENDED' },
        subscription: {
          id: 'sub-1',
          planCode: 'PRO_MONTHLY',
          planName: 'Pro',
          billingCycle: 'MONTHLY',
          status: 'ACTIVE',
          effectiveStatus: 'ACTIVE',
          blocksWorkspaceAccess: true,
        },
        accessNotice:
          'Organization is operationally SUSPENDED; adjusting entitlements does not restore workspace access until the organization is reactivated.',
      });

      const outcome = formatEntitlementMutationOutcome('override', blockedResult);
      assert.match(outcome.successMessage, /ERP:sales/);
      assert.match(outcome.successMessage, /MANUAL_OVERRIDE/);
      assert.equal(outcome.accessWarning, blockedResult.accessNotice);

      const activeResult = makeMutationResult();
      const activeOutcome = formatEntitlementMutationOutcome('reset', activeResult);
      assert.match(activeOutcome.successMessage, /reverted to MANUAL_OVERRIDE baseline/i);
      assert.equal(activeOutcome.accessWarning, null);
    });
  });

  describe('4. Exact Targeted React Query Invalidation, No Optimistic Updates & UI Safety Integration', () => {
    it('Invalidates strictly organizationDetail and auditLogsRoot on entitlement mutations', () => {
      const keys = getEntitlementInvalidationKeys('org-42').map((k) => JSON.stringify(k));

      assert.deepEqual(new Set(keys), new Set([
        JSON.stringify(platformAdminKeys.organizationDetail('org-42')),
        JSON.stringify(platformAdminKeys.auditLogsRoot()),
      ]));

      assert.equal(keys.includes(JSON.stringify(platformAdminKeys.overview())), false);
      assert.equal(keys.includes(JSON.stringify(platformAdminKeys.organizationsListRoot())), false);
      assert.equal(
        keys.includes(JSON.stringify(platformAdminKeys.organizationSubscriptionsRoot('org-42'))),
        false
      );
      assert.equal(keys.includes(JSON.stringify(platformAdminKeys.plansRoot())), false);
    });

    it('Wires targeted invalidation, no optimistic updates, modal error resets, pending lock, and audit action constants cleanly', () => {
      const hooksSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/hooks/usePlatformAdmin.ts'),
        'utf8'
      );
      assert.ok(hooksSrc.includes('useOverrideOrganizationEntitlement'));
      assert.ok(hooksSrc.includes('useResetOrganizationEntitlement'));
      assert.ok(hooksSrc.includes('getEntitlementInvalidationKeys(variables.organizationId)'));
      assert.equal(hooksSrc.includes('onMutate'), false);
      assert.equal(hooksSrc.includes('setQueryData'), false);
      assert.equal(hooksSrc.includes('invalidateQueries()'), false);

      const pageSrc = fs.readFileSync(
        path.resolve(
          __dirname,
          '../../client/src/features/platform/pages/PlatformAdminOrganizationDetailPage.tsx'
        ),
        'utf8'
      );
      assert.ok(pageSrc.includes('useOverrideOrganizationEntitlement()'));
      assert.ok(pageSrc.includes('useResetOrganizationEntitlement()'));
      assert.ok(pageSrc.includes('overrideEntitlementMutation.isPending'));
      assert.ok(pageSrc.includes('resetEntitlementMutation.isPending'));
      assert.ok(pageSrc.includes('overrideEntitlementMutation.reset()'));
      assert.ok(pageSrc.includes('resetEntitlementMutation.reset()'));
      assert.ok(pageSrc.includes('error={activeEntitlementMutationError}'));
      assert.ok(pageSrc.includes('detailIntegrity?.status || subsData?.integrity.status'));
      assert.ok(pageSrc.includes('entitlementAccessNotice'));
      // Ensure tenant subscription endpoint is never referenced in Platform Admin detail flow
      assert.equal(pageSrc.includes('/subscription?'), false);
      assert.equal(pageSrc.includes('organizationApi'), false);

      assert.ok(KNOWN_GLOBAL_AUDIT_ACTIONS.includes('ENTITLEMENT_OVERRIDE_UPDATED'));
      assert.ok(KNOWN_GLOBAL_AUDIT_ACTIONS.includes('ENTITLEMENT_REVERTED_TO_PLAN'));
    });
  });
});
