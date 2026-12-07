import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import {
  AUDIT_LOG_PAGE_SIZES,
  buildAuditLogsQueryParams,
  DEFAULT_AUDIT_LOG_PAGE_SIZE,
  formatAuditActorPrimary,
  formatAuditJsonPreview,
  GLOBAL_AUDIT_TARGET_TYPES,
  isValidUuid,
  KNOWN_GLOBAL_AUDIT_ACTIONS,
  MAX_AUDIT_ACTION_LENGTH,
  toUtcDateEndIso,
  toUtcDateStartIso,
  validateAndBuildAuditLogsFilter,
} from '../../client/src/features/platform/utils/auditLogHelpers';
import {
  normalizeAuditLogsQuery,
  platformAdminKeys,
} from '../../client/src/features/platform/utils/platformAdminKeys';
import { shouldAttachOrganizationHeader } from '../../client/src/app/api/organizationHeaderPolicy';
import { extractApiError } from '../../client/src/utils/apiError';
import type { GlobalAuditLogItemDto } from '../../client/src/features/platform/types/platformAdmin.types';

function makeAuditLog(overrides: Partial<GlobalAuditLogItemDto> = {}): GlobalAuditLogItemDto {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    actorUserId: '22222222-2222-4222-8222-222222222222',
    actorEmailSnapshot: 'owner@platform.local',
    actorPlatformRole: 'PLATFORM_OWNER',
    action: 'PLAN_CREATED',
    targetType: 'PLAN',
    targetId: '33333333-3333-4333-8333-333333333333',
    targetOrganizationId: null,
    reason: 'Create initial Growth tier',
    correlationId: 'req-abc-123',
    oldValues: null,
    newValues: { code: 'GROWTH', priceMonthlyCents: 4900 },
    ipAddress: '127.0.0.1',
    userAgent: 'Mozilla/5.0',
    createdAt: '2026-12-02T10:15:30.000Z',
    ...overrides,
  };
}

function loadPlatformAdminApiWithMockClient(mockClient: {
  get: (url: string, config?: { params?: Record<string, unknown> }) => Promise<unknown>;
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
      return { apiClient: mockClient };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loaded = require(apiModulePath) as {
      platformAdminApi: {
        listAuditLogs: (query?: Record<string, unknown>) => Promise<{
          items: GlobalAuditLogItemDto[];
          meta: { page: number; limit: number; total: number; totalPages: number };
        }>;
      };
    };
    return loaded.platformAdminApi;
  } finally {
    modAny._load = originalLoad;
    delete require.cache[apiModulePath];
  }
}

describe('Phase 1C.4b.4d — Global Audit Log Explorer Client Tests', () => {
  describe('1. Query normalization and parameter serialization', () => {
    it('Normalizes query keys cleanly and omits empty optional filters from serialized params', () => {
      assert.deepEqual(normalizeAuditLogsQuery({}), {
        page: 1,
        limit: 20,
        targetType: '',
        targetOrganizationId: '',
        actorUserId: '',
        action: '',
        from: '',
        to: '',
      });

      assert.deepEqual(
        normalizeAuditLogsQuery({
          page: 2,
          limit: 50,
          targetType: 'SUBSCRIPTION',
          targetOrganizationId: ' 44444444-4444-4444-8444-444444444444 ',
          actorUserId: ' 22222222-2222-4222-8222-222222222222 ',
          action: ' SUBSCRIPTION_ASSIGNED ',
          from: ' 2026-12-01T00:00:00.000Z ',
          to: ' 2026-12-02T23:59:59.999Z ',
        }),
        {
          page: 2,
          limit: 50,
          targetType: 'SUBSCRIPTION',
          targetOrganizationId: '44444444-4444-4444-8444-444444444444',
          actorUserId: '22222222-2222-4222-8222-222222222222',
          action: 'SUBSCRIPTION_ASSIGNED',
          from: '2026-12-01T00:00:00.000Z',
          to: '2026-12-02T23:59:59.999Z',
        }
      );

      assert.deepEqual(
        buildAuditLogsQueryParams({
          page: 0,
          limit: 500,
          targetOrganizationId: '   ',
          actorUserId: '',
          action: '   ',
          from: '',
          to: '   ',
        }),
        {
          page: 1,
          limit: 100,
        }
      );

      assert.deepEqual(AUDIT_LOG_PAGE_SIZES, [20, 50, 100]);
      assert.equal(DEFAULT_AUDIT_LOG_PAGE_SIZE, 20);
      assert.equal(GLOBAL_AUDIT_TARGET_TYPES.length, 4);
      assert.equal(KNOWN_GLOBAL_AUDIT_ACTIONS.length, 14);
    });
  });

  describe('2. UUID, action, and UTC inclusive date boundary validation', () => {
    it('Validates UUIDs and action length bounds strictly before submitting', () => {
      assert.equal(isValidUuid('11111111-1111-4111-8111-111111111111'), true);
      assert.equal(isValidUuid('not-a-uuid'), false);

      const invalidDraft = validateAndBuildAuditLogsFilter({
        targetType: 'INVALID_TARGET',
        action: 'X'.repeat(MAX_AUDIT_ACTION_LENGTH + 1),
        targetOrganizationId: 'bad-org-uuid',
        actorUserId: 'bad-actor-uuid',
        fromDate: '2026-02-30',
        toDate: '2026-12-02',
      });

      assert.equal(invalidDraft.ok, false);
      if (!invalidDraft.ok) {
        assert.ok(invalidDraft.fieldErrors.targetType);
        assert.ok(invalidDraft.fieldErrors.action);
        assert.ok(invalidDraft.fieldErrors.targetOrganizationId);
        assert.ok(invalidDraft.fieldErrors.actorUserId);
        assert.ok(invalidDraft.fieldErrors.fromDate);
      }

      const invertedDates = validateAndBuildAuditLogsFilter({
        targetType: '',
        action: '',
        targetOrganizationId: '',
        actorUserId: '',
        fromDate: '2026-12-05',
        toDate: '2026-12-01',
      });
      assert.equal(invertedDates.ok, false);
      if (!invertedDates.ok) {
        assert.ok(invertedDates.fieldErrors.fromDate);
      }
    });

    it('Converts YYYY-MM-DD dates deterministically to UTC calendar day boundaries', () => {
      assert.deepEqual(toUtcDateStartIso('2026-12-02'), {
        ok: true,
        value: '2026-12-02T00:00:00.000Z',
      });
      assert.deepEqual(toUtcDateEndIso('2026-12-02'), {
        ok: true,
        value: '2026-12-02T23:59:59.999Z',
      });
      assert.equal(toUtcDateStartIso('2026-02-29').ok, false); // 2026 is not a leap year

      const sameDayValid = validateAndBuildAuditLogsFilter({
        targetType: 'PLAN',
        action: '  PLAN_CREATED ',
        targetOrganizationId: '44444444-4444-4444-8444-444444444444',
        actorUserId: '22222222-2222-4222-8222-222222222222',
        fromDate: '2026-12-02',
        toDate: '2026-12-02',
      });

      assert.equal(sameDayValid.ok, true);
      if (sameDayValid.ok) {
        assert.deepEqual(sameDayValid.filters, {
          targetType: 'PLAN',
          action: 'PLAN_CREATED',
          targetOrganizationId: '44444444-4444-4444-8444-444444444444',
          actorUserId: '22222222-2222-4222-8222-222222222222',
          from: '2026-12-02T00:00:00.000Z',
          to: '2026-12-02T23:59:59.999Z',
        });
      }
    });
  });

  describe('3. Runtime execution of platformAdminApi.listAuditLogs() with mocked transport', () => {
    it('Calls GET /platform/admin/audit-logs with serialized params and unwraps data + meta cleanly', async () => {
      const sampleLog = makeAuditLog();
      const recordedCalls: Array<{ url: string; params?: Record<string, unknown> }> = [];

      const api = loadPlatformAdminApiWithMockClient({
        get: async (url, config) => {
          recordedCalls.push({ url, params: config?.params });
          return {
            data: {
              success: true,
              statusCode: 200,
              message: 'Global platform audit logs retrieved successfully',
              data: [sampleLog],
              meta: {
                page: 2,
                limit: 50,
                total: 83,
                totalPages: 2,
              },
            },
          };
        },
      });

      const result = await api.listAuditLogs({
        page: 2,
        limit: 50,
        targetType: 'PLAN',
        action: '  PLAN_CREATED ',
        targetOrganizationId: '',
        actorUserId: '   ',
        from: '2026-12-01T00:00:00.000Z',
        to: '2026-12-02T23:59:59.999Z',
      });

      assert.equal(recordedCalls.length, 1);
      assert.equal(recordedCalls[0].url, '/platform/admin/audit-logs');
      assert.deepEqual(recordedCalls[0].params, {
        page: 2,
        limit: 50,
        targetType: 'PLAN',
        action: 'PLAN_CREATED',
        from: '2026-12-01T00:00:00.000Z',
        to: '2026-12-02T23:59:59.999Z',
      });

      assert.equal(result.items.length, 1);
      assert.equal(result.items[0].id, sampleLog.id);
      assert.deepEqual(result.meta, {
        page: 2,
        limit: 50,
        total: 83,
        totalPages: 2,
      });
    });

    it('Propagates backend validation and authorization errors from listAuditLogs without swallowing', async () => {
      const backendError = {
        response: {
          status: 422,
          data: {
            message: 'Request validation failed',
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Request validation failed',
              details: [
                {
                  field: 'from',
                  code: 'custom',
                  message: '"from" date must be earlier than or equal to "to" date',
                },
              ],
            },
          },
        },
      };

      const api = loadPlatformAdminApiWithMockClient({
        get: async () => {
          throw backendError;
        },
      });

      await assert.rejects(() => api.listAuditLogs({ page: 1, limit: 20 }), (err) => {
        const parsed = extractApiError(err);
        assert.equal(parsed.statusCode, 422);
        assert.equal(parsed.fieldErrors.from, '"from" date must be earlier than or equal to "to" date');
        return true;
      });
    });
  });

  describe('4. Safe JSON rendering and missing actor/organization fallbacks', () => {
    it('Formats null, nested, oversized, and unserializable JSON safely without HTML injection', () => {
      assert.equal(formatAuditActorPrimary(makeAuditLog()), 'owner@platform.local');
      assert.equal(
        formatAuditActorPrimary(
          makeAuditLog({ actorEmailSnapshot: null, actorUserId: 'actor-uuid-1' })
        ),
        'actor-uuid-1'
      );
      assert.equal(
        formatAuditActorPrimary(makeAuditLog({ actorEmailSnapshot: null, actorUserId: null })),
        'System / Deleted User'
      );

      assert.deepEqual(formatAuditJsonPreview(null), {
        text: 'null',
        fullText: 'null',
        isNull: true,
        isTruncated: false,
        totalLength: 4,
      });

      const bigPayload = { notes: 'A'.repeat(9000) };
      const compact = formatAuditJsonPreview(bigPayload, { maxChars: 200, expanded: false });
      assert.equal(compact.isTruncated, true);
      assert.ok(compact.text.includes('truncated preview'));

      const expanded = formatAuditJsonPreview(bigPayload, { maxChars: 200, expanded: true });
      assert.equal(expanded.isTruncated, false);
      assert.equal(expanded.text.length, expanded.totalLength);

      const circular: Record<string, unknown> = {};
      circular.self = circular;
      const safeCircular = formatAuditJsonPreview(circular);
      assert.equal(safeCircular.text, '[Unserializable JSON payload]');
    });
  });

  describe('5. React Query key hierarchy under auditLogsRoot()', () => {
    it('Nests normalized auditLogs keys beneath auditLogsRoot() so existing invalidations match all queries', () => {
      const root = platformAdminKeys.auditLogsRoot();
      const filteredKey = platformAdminKeys.auditLogs({
        page: 2,
        limit: 50,
        targetType: 'ORGANIZATION',
      });

      assert.deepEqual(filteredKey.slice(0, root.length), root);
    });
  });

  describe('6. Read-only contract, route guard, and tenant-header exclusion', () => {
    it('Keeps audit logs strictly read-only, gated to PLATFORM_OWNER, and free of x-organization-id', () => {
      const apiSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/services/platformAdminApi.ts'),
        'utf8'
      );
      const hooksSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/hooks/usePlatformAdmin.ts'),
        'utf8'
      );
      const pageSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/pages/PlatformAdminAuditLogsPage.tsx'),
        'utf8'
      );
      const modalSrc = fs.readFileSync(
        path.resolve(__dirname, '../../client/src/features/platform/components/admin/AuditLogDetailModal.tsx'),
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

      // Zero write/delete/export audit log methods or hooks
      assert.equal(/audit-logs['"`]?\s*,/.test(apiSrc) && /\.post<[^>]*audit-logs/i.test(apiSrc), false);
      assert.equal(hooksSrc.includes('useCreateAudit'), false);
      assert.equal(hooksSrc.includes('useDeleteAudit'), false);
      assert.equal(hooksSrc.includes('onMutate'), false);
      assert.equal(hooksSrc.includes('setQueryData'), false);

      assert.equal(pageSrc.includes('dangerouslySetInnerHTML'), false);
      assert.equal(modalSrc.includes('dangerouslySetInnerHTML'), false);

      assert.ok(routesSrc.includes("path: 'platform/admin/audit-logs'"));
      assert.ok(routesSrc.includes('<PlatformAdminAuditLogsPage />'));
      assert.equal((routesSrc.match(/<PlatformOwnerRouteGuard>/g) || []).length, 5);
      assert.ok(
        sidebarSrc.indexOf('ROUTES.PLATFORM_ADMIN_AUDIT_LOGS') >
          sidebarSrc.indexOf('{isPlatformOwner && (')
      );

      const auditUrls: Array<[string, string | undefined]> = [
        ['/platform/admin/audit-logs', undefined],
        ['/platform/admin/audit-logs?page=1&limit=20&targetType=PLAN', undefined],
        ['http://localhost:5000/api/v1/platform/admin/audit-logs', undefined],
        ['/platform/admin/audit-logs', 'https://api.tarunaerp.com/api/v1'],
      ];

      for (const [url, baseURL] of auditUrls) {
        assert.equal(shouldAttachOrganizationHeader(url, baseURL), false);
      }
      assert.equal(shouldAttachOrganizationHeader('/platform/audit-logs'), true);
    });
  });
});
