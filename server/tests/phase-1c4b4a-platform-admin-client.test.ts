import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { shouldAttachOrganizationHeader } from '../../client/src/app/api/organizationHeaderPolicy';
import { extractApiError } from '../../client/src/utils/apiError';
import { validateReasonInput, MAX_REASON_LENGTH } from '../../client/src/utils/reasonValidation';

describe('Phase 1C.4b.4a — Platform Admin Client Foundation Tests', () => {
  describe('1. Organization Context Header Isolation Policy', () => {
    it('Omits x-organization-id for /platform/admin routes across relative, query-string, and absolute URLs', () => {
      const globalUrls: Array<[string | undefined, string | undefined]> = [
        ['/platform/admin', undefined],
        ['/platform/admin/overview', undefined],
        ['platform/admin/organizations?page=1&limit=20&status=SUSPENDED', undefined],
        ['/platform/admin/organizations/123/status', 'http://localhost:5000/api/v1'],
        ['http://localhost:5000/api/v1/platform/admin/organizations?search=acme', undefined],
        ['https://api.tarunaerp.com/api/v1/platform/admin', undefined],
      ];

      for (const [url, baseURL] of globalUrls) {
        assert.equal(
          shouldAttachOrganizationHeader(url, baseURL),
          false,
          `Expected shouldAttachOrganizationHeader(${String(url)}, ${String(baseURL)}) to be false`
        );
      }
    });

    it('Preserves x-organization-id for normal tenant and auth routes', () => {
      const tenantUrls: Array<[string | undefined, string | undefined]> = [
        ['/organizations', 'http://localhost:5000/api/v1'],
        ['/me/permissions', undefined],
        ['/platform/audit-logs?page=1', undefined],
        ['/platform/organizations', undefined],
        ['/crm/leads?search=admin', undefined],
        ['http://localhost:5000/api/v1/sales/orders', undefined],
        ['/platform/admin-legacy-custom', undefined],
      ];

      for (const [url, baseURL] of tenantUrls) {
        assert.equal(
          shouldAttachOrganizationHeader(url, baseURL),
          true,
          `Expected shouldAttachOrganizationHeader(${String(url)}, ${String(baseURL)}) to be true`
        );
      }
    });

    it('Wires organizationHeaderPolicy into apiClient without altering auth/refresh interceptors', () => {
      const apiClientSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/app/api/apiClient.ts'),
        'utf8'
      );

      assert.ok(apiClientSrc.includes('shouldAttachOrganizationHeader(config.url, config.baseURL)'));
      assert.ok(apiClientSrc.includes("delete config.headers['x-organization-id']"));
      assert.ok(apiClientSrc.includes('config.headers.Authorization = `Bearer ${inMemoryAccessToken}`'));
      assert.ok(apiClientSrc.includes('withCredentials: true'));
      assert.ok(apiClientSrc.includes('/auth/refresh'));
      assert.ok(apiClientSrc.includes('processQueue'));
    });
  });

  describe('2. Shared API Error Extraction Helper', () => {
    it('Extracts structured backend error message, code, statusCode, and field details', () => {
      const err = {
        response: {
          status: 422,
          data: {
            success: false,
            statusCode: 422,
            message: 'Validation failed for request',
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Validation failed for request',
              details: [
                { field: 'reason', message: 'Reason cannot be blank', code: 'too_small' },
                { field: 'status', message: 'Invalid status', code: 'invalid_enum_value' },
              ],
            },
          },
        },
      };

      const extracted = extractApiError(err);
      assert.equal(extracted.statusCode, 422);
      assert.equal(extracted.code, 'VALIDATION_ERROR');
      assert.equal(extracted.message, 'Validation failed for request');
      assert.equal(extracted.isNetworkError, false);
      assert.equal(extracted.details.length, 2);
      assert.equal(extracted.fieldErrors.reason, 'Reason cannot be blank');
      assert.equal(extracted.fieldErrors.status, 'Invalid status');
    });

    it('Handles 409 conflicts without details array and handles network failures safely', () => {
      const conflictErr = {
        response: {
          status: 409,
          data: {
            message: 'Organization is already SUSPENDED',
            error: {
              code: 'CONFLICT',
              message: 'Organization is already SUSPENDED',
              details: null,
            },
          },
        },
      };
      const parsedConflict = extractApiError(conflictErr);
      assert.equal(parsedConflict.statusCode, 409);
      assert.equal(parsedConflict.code, 'CONFLICT');
      assert.equal(parsedConflict.message, 'Organization is already SUSPENDED');
      assert.deepEqual(parsedConflict.details, []);

      const networkErr = {
        code: 'ERR_NETWORK',
        request: {},
        message: 'Network Error',
      };
      const parsedNetwork = extractApiError(networkErr);
      assert.equal(parsedNetwork.statusCode, null);
      assert.equal(parsedNetwork.isNetworkError, true);
      assert.match(parsedNetwork.message, /Network error/i);
    });
  });

  describe('3. Reason Validation Helper & Platform Admin Contracts', () => {
    it('Trims whitespace, enforces 1..500 character bounds, and accepts valid reasons', () => {
      assert.equal(MAX_REASON_LENGTH, 500);
      assert.equal(validateReasonInput('').valid, false);
      assert.equal(validateReasonInput('   \t\n  ').valid, false);
      assert.equal(validateReasonInput('a'.repeat(501)).valid, false);

      const ok = validateReasonInput('   Suspended after security escalation   ');
      assert.equal(ok.valid, true);
      assert.equal(ok.trimmed, 'Suspended after security escalation');

      const exact500 = validateReasonInput(`  ${'x'.repeat(500)}  `);
      assert.equal(exact500.valid, true);
      assert.equal(exact500.trimmed.length, 500);
    });

    it('Sends { status, reason } cleanly and keeps Platform Admin UI/routes strictly Platform-Owner scoped', () => {
      const apiSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/services/platformAdminApi.ts'),
        'utf8'
      );
      const consoleSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/pages/PlatformAdminConsolePage.tsx'),
        'utf8'
      );
      const routesSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/routes.tsx'),
        'utf8'
      );
      const sidebarSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/components/layout/Sidebar.tsx'),
        'utf8'
      );

      assert.ok(apiSrc.includes('/platform/admin/organizations/${input.organizationId}/status'));
      assert.ok(apiSrc.includes('status: input.status'));
      assert.ok(
        apiSrc.includes('reason: input.reason.trim()') ||
          apiSrc.includes('buildReasonActionPayload(input.reason)')
      );

      assert.ok(consoleSrc.includes('ReasonConfirmModal'));
      assert.ok(!consoleSrc.includes('apiClient'));

      assert.ok(routesSrc.includes("path: 'platform/admin/plans'"));
      assert.ok(routesSrc.includes("path: 'platform/admin/audit-logs'"));
      assert.ok(routesSrc.includes("path: 'platform/admin/organizations/:organizationId'"));
      // Verify every /platform/admin route block uses PlatformOwnerRouteGuard
      const guardCount = (routesSrc.match(/<PlatformOwnerRouteGuard>/g) || []).length;
      assert.equal(guardCount, 5);

      // Sidebar exposes Plans / Audit Logs ONLY inside isPlatformOwner guard
      assert.ok(sidebarSrc.indexOf('ROUTES.PLATFORM_ADMIN_PLANS') > sidebarSrc.indexOf('{isPlatformOwner && ('));
      assert.ok(sidebarSrc.indexOf('ROUTES.PLATFORM_ADMIN_AUDIT_LOGS') > sidebarSrc.indexOf('{isPlatformOwner && ('));
    });
  });
});
