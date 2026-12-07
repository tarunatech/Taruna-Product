import { Router, Request, Response } from 'express';
import { count, desc, eq, ilike, inArray, or, and, sql } from 'drizzle-orm';
import { db } from '../../../database/db';
import {
  organizations,
  organizationEntitlements,
  organizationMemberships,
  SUPPORTED_ENTITLEMENT_CATALOG,
  users,
} from '../../../database/schema';
import { ApiResponse } from '../../../common/responses/apiResponse';
import { asyncHandler } from '../../../common/utils/asyncHandler';
import { requireAuth } from '../../../common/middleware/auth.middleware';
import { requirePlatformRole } from '../../../common/middleware/platformRole.middleware';
import { validateRequest } from '../../../common/middleware/validation.middleware';
import { platformModuleRegistry } from '../../modules/registry/moduleRegistry';
import { PlatformAdminController } from '../controllers/platformAdmin.controller';
import {
  assignPlanSchema,
  createPlanSchema,
  listGlobalAuditLogsQuerySchema,
  listGlobalAuditPreviewQuerySchema,
  listOrgSubscriptionsQuerySchema,
  listPlansQuerySchema,
  organizationIdParamSchema,
  organizationStatusIdParamSchema,
  planIdParamSchema,
  planLifecycleActionSchema,
  renewSubscriptionSchema,
  resetEntitlementSchema,
  subscriptionReasonActionSchema,
  updateEntitlementSchema,
  updateOrganizationStatusSchema,
  updatePlanSchema,
} from '../validators/platformAdmin.validator';

const router = Router();
const controller = new PlatformAdminController();

// Strictly global SaaS Platform Owner endpoints (no tenant organization context required)
router.use(requireAuth);
router.use(requirePlatformRole('PLATFORM_OWNER'));

/**
 * GET /api/v1/platform/admin/overview
 * Global SaaS platform telemetry summary across all tenants, users, subscriptions, plans, and contract MRR.
 */
router.get('/overview', asyncHandler(controller.getOverview));

/**
 * GET /api/v1/platform/admin/organizations
 * Lists all tenant organizations across the entire SaaS platform.
 */
router.get(
  '/organizations',
  asyncHandler(async (req: Request, res: Response) => {
    const page = Math.max(1, parseInt((req.query.page as string) || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '20', 10) || 20));
    const offset = (page - 1) * limit;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const statusParam = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    const conditions = [];
    if (search) {
      conditions.push(or(ilike(organizations.name, `%${search}%`), ilike(organizations.slug, `%${search}%`)));
    }
    if (statusParam === 'ACTIVE' || statusParam === 'SUSPENDED') {
      conditions.push(eq(organizations.status, statusParam));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [{ total }] = await db
      .select({ total: count() })
      .from(organizations)
      .where(whereClause);

    const rows = await db
      .select({
        id: organizations.id,
        name: organizations.name,
        slug: organizations.slug,
        currency: organizations.currency,
        timezone: organizations.timezone,
        status: organizations.status,
        createdAt: organizations.createdAt,
        updatedAt: organizations.updatedAt,
        memberCount: sql<number>`count(${organizationMemberships.id})::int`,
      })
      .from(organizations)
      .leftJoin(
        organizationMemberships,
        eq(organizationMemberships.organizationId, organizations.id)
      )
      .where(whereClause)
      .groupBy(organizations.id)
      .orderBy(desc(organizations.createdAt))
      .limit(limit)
      .offset(offset);

    const orgIds = rows.map((row) => row.id);
    const activeModulesByOrg = new Map<string, Array<{ productKey: string; moduleKey: string }>>();

    if (orgIds.length > 0) {
      const enabledEnts = await db
        .select({
          organizationId: organizationEntitlements.organizationId,
          productKey: organizationEntitlements.productKey,
          moduleKey: organizationEntitlements.moduleKey,
        })
        .from(organizationEntitlements)
        .where(
          and(
            inArray(organizationEntitlements.organizationId, orgIds),
            eq(organizationEntitlements.isEnabled, true)
          )
        );

      const catalogOrder = new Map<string, number>(
        SUPPORTED_ENTITLEMENT_CATALOG.map((pair, idx) => [`${pair.productKey}:${pair.moduleKey}`, idx])
      );

      for (const ent of enabledEnts) {
        const list = activeModulesByOrg.get(ent.organizationId) || [];
        list.push({ productKey: ent.productKey, moduleKey: ent.moduleKey });
        activeModulesByOrg.set(ent.organizationId, list);
      }

      for (const [orgId, list] of activeModulesByOrg.entries()) {
        list.sort((a, b) => {
          const idxA = catalogOrder.get(`${a.productKey}:${a.moduleKey}`) ?? Number.MAX_SAFE_INTEGER;
          const idxB = catalogOrder.get(`${b.productKey}:${b.moduleKey}`) ?? Number.MAX_SAFE_INTEGER;
          return idxA - idxB;
        });
        activeModulesByOrg.set(orgId, list);
      }
    }

    const enrichedRows = rows.map((row) => ({
      ...row,
      activeModules: activeModulesByOrg.get(row.id) || [],
    }));

    const totalCount = Number(total || 0);
    return ApiResponse.list(
      res,
      enrichedRows,
      {
        page,
        limit,
        total: totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      },
      'Global platform organizations retrieved successfully'
    );
  })
);

/**
 * GET /api/v1/platform/admin/organizations/:organizationId
 * Global organization detail inspection including members, subscription integrity, entitlements,
 * subscription history, and recent global audit records.
 */
router.get(
  '/organizations/:organizationId',
  validateRequest({ params: organizationIdParamSchema }),
  asyncHandler(controller.getOrganizationDetail)
);

/**
 * PATCH /api/v1/platform/admin/organizations/:id/status
 * Updates organization operational status globally with mandatory reason, row lock, and audit log.
 */
router.patch(
  '/organizations/:id/status',
  validateRequest({
    params: organizationStatusIdParamSchema,
    body: updateOrganizationStatusSchema,
  }),
  asyncHandler(controller.updateOrganizationStatus)
);

/**
 * GET /api/v1/platform/admin/organizations/:organizationId/subscriptions
 * Global read-only inspection of current subscription, evaluated effective status,
 * integrity diagnostics, and paginated historical subscription records.
 */
router.get(
  '/organizations/:organizationId/subscriptions',
  validateRequest({
    params: organizationIdParamSchema,
    query: listOrgSubscriptionsQuerySchema,
  }),
  asyncHandler(controller.getOrganizationSubscriptions)
);

/**
 * POST /api/v1/platform/admin/organizations/:organizationId/subscription/assign-plan
 * Assigns a plan (PAID or TRIAL) to an organization, superseding any existing current row
 * and syncing base subscription entitlements while preserving overrides/addons.
 */
router.post(
  '/organizations/:organizationId/subscription/assign-plan',
  validateRequest({
    params: organizationIdParamSchema,
    body: assignPlanSchema,
  }),
  asyncHandler(controller.assignPlan)
);

/**
 * POST /api/v1/platform/admin/organizations/:organizationId/subscription/renew
 * Renews an eligible non-suspended, non-system subscription into a new paid period.
 */
router.post(
  '/organizations/:organizationId/subscription/renew',
  validateRequest({
    params: organizationIdParamSchema,
    body: renewSubscriptionSchema,
  }),
  asyncHandler(controller.renewSubscription)
);

/**
 * POST /api/v1/platform/admin/organizations/:organizationId/subscription/cancel
 * Immediately cancels an organization's current subscription with mandatory reason.
 */
router.post(
  '/organizations/:organizationId/subscription/cancel',
  validateRequest({
    params: organizationIdParamSchema,
    body: subscriptionReasonActionSchema,
  }),
  asyncHandler(controller.cancelSubscription)
);

/**
 * POST /api/v1/platform/admin/organizations/:organizationId/subscription/schedule-cancel
 * Schedules end-of-period cancellation for an eligible TRIALING or ACTIVE subscription.
 */
router.post(
  '/organizations/:organizationId/subscription/schedule-cancel',
  validateRequest({
    params: organizationIdParamSchema,
    body: subscriptionReasonActionSchema,
  }),
  asyncHandler(controller.scheduleSubscriptionCancellation)
);

/**
 * POST /api/v1/platform/admin/organizations/:organizationId/subscription/suspend
 * Suspends an eligible TRIALING or ACTIVE subscription while preserving pre-suspension status.
 */
router.post(
  '/organizations/:organizationId/subscription/suspend',
  validateRequest({
    params: organizationIdParamSchema,
    body: subscriptionReasonActionSchema,
  }),
  asyncHandler(controller.suspendSubscription)
);

/**
 * POST /api/v1/platform/admin/organizations/:organizationId/subscription/restore
 * Restores a SUSPENDED subscription back to its pre-suspension status or terminal state
 * if its expiry or scheduled cancellation timestamp has already passed.
 */
router.post(
  '/organizations/:organizationId/subscription/restore',
  validateRequest({
    params: organizationIdParamSchema,
    body: subscriptionReasonActionSchema,
  }),
  asyncHandler(controller.restoreSubscription)
);

/**
 * PATCH /api/v1/platform/admin/organizations/:organizationId/entitlements
 * Sets a manual override (MANUAL_OVERRIDE) for a single canonical product/module entitlement
 * with mandatory audit reason and atomic integrity verification.
 */
router.patch(
  '/organizations/:organizationId/entitlements',
  validateRequest({
    params: organizationIdParamSchema,
    body: updateEntitlementSchema,
  }),
  asyncHandler(controller.overrideOrganizationEntitlement)
);

/**
 * POST /api/v1/platform/admin/organizations/:organizationId/entitlements/reset
 * Reverts a MANUAL_OVERRIDE or ADDON entitlement row back to the active subscription's
 * persisted baseline (TRIAL or PLAN) and clears overrideReason.
 */
router.post(
  '/organizations/:organizationId/entitlements/reset',
  validateRequest({
    params: organizationIdParamSchema,
    body: resetEntitlementSchema,
  }),
  asyncHandler(controller.resetOrganizationEntitlement)
);

/**
 * GET /api/v1/platform/admin/audit-logs/preview
 * Minimal recent global platform audit activity preview for dashboard overview.
 */
router.get(
  '/audit-logs/preview',
  validateRequest({ query: listGlobalAuditPreviewQuerySchema }),
  asyncHandler(controller.listAuditLogsPreview)
);

/**
 * GET /api/v1/platform/admin/audit-logs
 * Paginated, filterable global platform audit log feed.
 */
router.get(
  '/audit-logs',
  validateRequest({ query: listGlobalAuditLogsQuerySchema }),
  asyncHandler(controller.listAuditLogs)
);

/**
 * GET /api/v1/platform/admin/plans
 * Paginated, filterable SaaS subscription plan directory with subscriber counts.
 */
router.get(
  '/plans',
  validateRequest({ query: listPlansQuerySchema }),
  asyncHandler(controller.listPlans)
);

/**
 * GET /api/v1/platform/admin/plans/:planId
 * Single SaaS subscription plan detail with subscriber counts and system-plan indicator.
 */
router.get(
  '/plans/:planId',
  validateRequest({ params: planIdParamSchema }),
  asyncHandler(controller.getPlanById)
);

/**
 * POST /api/v1/platform/admin/plans
 * Creates a new commercial subscription plan with atomic global audit logging.
 */
router.post(
  '/plans',
  validateRequest({ body: createPlanSchema }),
  asyncHandler(controller.createPlan)
);

/**
 * PATCH /api/v1/platform/admin/plans/:planId
 * Updates permitted commercial or safe system-plan metadata with immutable snapshot protection.
 */
router.patch(
  '/plans/:planId',
  validateRequest({
    params: planIdParamSchema,
    body: updatePlanSchema,
  }),
  asyncHandler(controller.updatePlan)
);

/**
 * POST /api/v1/platform/admin/plans/:planId/activate
 * Activates a subscription plan after revalidating runtime currency configuration.
 */
router.post(
  '/plans/:planId/activate',
  validateRequest({
    params: planIdParamSchema,
    body: planLifecycleActionSchema,
  }),
  asyncHandler(controller.activatePlan)
);

/**
 * POST /api/v1/platform/admin/plans/:planId/deactivate
 * Deactivates a commercial subscription plan without disturbing existing subscribers.
 */
router.post(
  '/plans/:planId/deactivate',
  validateRequest({
    params: planIdParamSchema,
    body: planLifecycleActionSchema,
  }),
  asyncHandler(controller.deactivatePlan)
);

/**
 * GET /api/v1/platform/admin/modules
 * Global platform module catalog metadata without requiring tenant organization context.
 */
router.get(
  '/modules',
  asyncHandler(async (_req: Request, res: Response) => {
    const registered = platformModuleRegistry.list().map((mod) => ({
      id: mod.id,
      name: mod.name,
      version: mod.version,
      description: mod.description || '',
      status: platformModuleRegistry.getStatus(mod.id) || 'REGISTERED',
      dependencies: mod.dependencies || [],
      permissionsCount: mod.permissionsCount || 0,
    }));

    return ApiResponse.success(res, registered, 'Global platform module catalog retrieved successfully');
  })
);

/**
 * GET /api/v1/platform/admin/users
 * Read-only global user directory (excludes password hashes and exposes safe identity fields only).
 */
router.get(
  '/users',
  asyncHandler(async (req: Request, res: Response) => {
    const page = Math.max(1, parseInt((req.query.page as string) || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '20', 10) || 20));
    const offset = (page - 1) * limit;

    const [{ total }] = await db.select({ total: count() }).from(users);
    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        status: users.status,
        platformRole: users.platformRole,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(offset);

    const orgIds = rows.map((row) => row.id);
    const activeModulesByOrg = new Map<string, Array<{ productKey: string; moduleKey: string }>>();

    if (orgIds.length > 0) {
      const enabledEnts = await db
        .select({
          organizationId: organizationEntitlements.organizationId,
          productKey: organizationEntitlements.productKey,
          moduleKey: organizationEntitlements.moduleKey,
        })
        .from(organizationEntitlements)
        .where(
          and(
            inArray(organizationEntitlements.organizationId, orgIds),
            eq(organizationEntitlements.isEnabled, true)
          )
        );

      const catalogOrder = new Map<string, number>(
        SUPPORTED_ENTITLEMENT_CATALOG.map((pair, idx) => [`${pair.productKey}:${pair.moduleKey}`, idx])
      );

      for (const ent of enabledEnts) {
        const list = activeModulesByOrg.get(ent.organizationId) || [];
        list.push({ productKey: ent.productKey, moduleKey: ent.moduleKey });
        activeModulesByOrg.set(ent.organizationId, list);
      }

      for (const [orgId, list] of activeModulesByOrg.entries()) {
        list.sort((a, b) => {
          const idxA = catalogOrder.get(`${a.productKey}:${a.moduleKey}`) ?? Number.MAX_SAFE_INTEGER;
          const idxB = catalogOrder.get(`${b.productKey}:${b.moduleKey}`) ?? Number.MAX_SAFE_INTEGER;
          return idxA - idxB;
        });
        activeModulesByOrg.set(orgId, list);
      }
    }

    const enrichedRows = rows.map((row) => ({
      ...row,
      activeModules: activeModulesByOrg.get(row.id) || [],
    }));

    const totalCount = Number(total || 0);
    return ApiResponse.list(
      res,
      enrichedRows,
      {
        page,
        limit,
        total: totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      },
      'Global platform users retrieved successfully'
    );
  })
);

export { router as platformAdminRoutes };
