import { Request, Response } from 'express';
import { ApiResponse } from '../../../common/responses/apiResponse';
import { UnauthorizedError } from '../../../common/errors/HttpErrors';
import {
  globalAuditService,
  GlobalAuditLogQuery,
} from '../services/globalAudit.service';
import { platformOrganizationAdminService } from '../services/platformOrganizationAdmin.service';
import { platformOverviewService } from '../services/platformOverview.service';
import { platformPlanAdminService } from '../services/platformPlanAdmin.service';
import { platformSubscriptionAdminService } from '../services/platformSubscriptionAdmin.service';
import { platformEntitlementAdminService } from '../services/platformEntitlementAdmin.service';

export class PlatformAdminController {
  private getAuditRequestMetadata(req: Request) {
    if (!req.auth?.userId) {
      throw new UnauthorizedError('Authenticated Platform Owner identity is required');
    }

    return {
      actor: {
        userId: req.auth.userId,
        email: req.auth.email,
        platformRole: req.auth.platformRole,
      },
      correlationId: req.id ?? null,
      ipAddress: req.ip ?? null,
      userAgent: req.get('user-agent') ?? null,
    };
  }

  getOverview = async (_req: Request, res: Response) => {
    const overview = await platformOverviewService.getOverview();
    return ApiResponse.success(
      res,
      overview,
      'Global platform overview retrieved successfully'
    );
  };

  getOrganizationDetail = async (req: Request, res: Response) => {
    const { organizationId } = req.params;
    const detail = await platformOrganizationAdminService.getOrganizationDetail(organizationId);
    return ApiResponse.success(
      res,
      detail,
      'Global platform organization detail retrieved successfully'
    );
  };

  updateOrganizationStatus = async (req: Request, res: Response) => {
    const meta = this.getAuditRequestMetadata(req);
    const { id } = req.params;
    const { status, reason } = req.body;

    const updated = await platformOrganizationAdminService.updateOrganizationStatus({
      organizationId: id,
      status,
      reason,
      ...meta,
    });

    return ApiResponse.success(res, updated, 'Organization status updated successfully');
  };

  listAuditLogs = async (req: Request, res: Response) => {
    const query = req.query as unknown as GlobalAuditLogQuery;
    const result = await globalAuditService.list({
      page: query.page,
      limit: query.limit,
      targetType: query.targetType,
      targetOrganizationId: query.targetOrganizationId,
      actorUserId: query.actorUserId,
      action: query.action,
      from: query.from,
      to: query.to,
    });

    return ApiResponse.list(
      res,
      result.items,
      result.meta,
      'Global platform audit logs retrieved successfully'
    );
  };

  listAuditLogsPreview = async (req: Request, res: Response) => {
    const query = req.query as unknown as { limit?: number };
    const items = await globalAuditService.listPreview({ limit: query.limit });
    return ApiResponse.success(
      res,
      items,
      'Recent global platform audit preview retrieved successfully'
    );
  };

  listPlans = async (req: Request, res: Response) => {
    const q = req.query as unknown as {
      page?: number;
      limit?: number;
      isActive?: 'true' | 'false';
      isPublic?: 'true' | 'false';
      search?: string;
    };

    const result = await platformPlanAdminService.listPlans({
      page: q.page,
      limit: q.limit,
      isActive: q.isActive === undefined ? undefined : q.isActive === 'true',
      isPublic: q.isPublic === undefined ? undefined : q.isPublic === 'true',
      search: q.search,
    });

    return ApiResponse.list(
      res,
      result.items,
      result.meta,
      'Subscription plans retrieved successfully'
    );
  };

  getPlanById = async (req: Request, res: Response) => {
    const { planId } = req.params;
    const plan = await platformPlanAdminService.getPlanById(planId);
    return ApiResponse.success(res, plan, 'Subscription plan retrieved successfully');
  };

  createPlan = async (req: Request, res: Response) => {
    const meta = this.getAuditRequestMetadata(req);
    const created = await platformPlanAdminService.createPlan({
      ...req.body,
      ...meta,
    });

    return ApiResponse.created(res, created, 'Subscription plan created successfully');
  };

  updatePlan = async (req: Request, res: Response) => {
    const meta = this.getAuditRequestMetadata(req);
    const { planId } = req.params;
    const updated = await platformPlanAdminService.updatePlan({
      planId,
      ...req.body,
      ...meta,
    });

    return ApiResponse.success(res, updated, 'Subscription plan updated successfully');
  };

  activatePlan = async (req: Request, res: Response) => {
    const meta = this.getAuditRequestMetadata(req);
    const { planId } = req.params;
    const { reason } = req.body;

    const updated = await platformPlanAdminService.activatePlan({
      planId,
      reason,
      ...meta,
    });

    return ApiResponse.success(res, updated, 'Subscription plan activated successfully');
  };

  deactivatePlan = async (req: Request, res: Response) => {
    const meta = this.getAuditRequestMetadata(req);
    const { planId } = req.params;
    const { reason } = req.body;

    const updated = await platformPlanAdminService.deactivatePlan({
      planId,
      reason,
      ...meta,
    });

    return ApiResponse.success(res, updated, 'Subscription plan deactivated successfully');
  };

  getOrganizationSubscriptions = async (req: Request, res: Response) => {
    const { organizationId } = req.params;
    const query = req.query as unknown as {
      page?: number;
      limit?: number;
    };

    const result = await platformSubscriptionAdminService.getOrganizationSubscriptions(
      organizationId,
      {
        page: query.page,
        limit: query.limit,
      }
    );

    return ApiResponse.success(
      res,
      result.data,
      'Organization subscriptions retrieved successfully',
      200,
      result.meta
    );
  };

  assignPlan = async (req: Request, res: Response) => {
    const meta = this.getAuditRequestMetadata(req);
    const { organizationId } = req.params;
    const { planId, billingCycle, startAt, periodEnd, trialDays, reason } = req.body;

    const result = await platformSubscriptionAdminService.assignPlan({
      organizationId,
      planId,
      billingCycle,
      startAt,
      periodEnd,
      trialDays,
      reason,
      ...meta,
    });

    return ApiResponse.success(res, result, 'Subscription plan assigned successfully');
  };

  renewSubscription = async (req: Request, res: Response) => {
    const meta = this.getAuditRequestMetadata(req);
    const { organizationId } = req.params;
    const { planId, billingCycle, startAt, periodEnd, reason } = req.body;

    const result = await platformSubscriptionAdminService.renewSubscription({
      organizationId,
      planId,
      billingCycle,
      startAt,
      periodEnd,
      reason,
      ...meta,
    });

    return ApiResponse.success(res, result, 'Subscription renewed successfully');
  };

  cancelSubscription = async (req: Request, res: Response) => {
    const meta = this.getAuditRequestMetadata(req);
    const { organizationId } = req.params;
    const { reason } = req.body;

    const result = await platformSubscriptionAdminService.cancelSubscriptionImmediately({
      organizationId,
      reason,
      ...meta,
    });

    return ApiResponse.success(res, result, 'Subscription cancelled immediately');
  };

  scheduleSubscriptionCancellation = async (req: Request, res: Response) => {
    const meta = this.getAuditRequestMetadata(req);
    const { organizationId } = req.params;
    const { reason } = req.body;

    const result = await platformSubscriptionAdminService.scheduleSubscriptionCancellation({
      organizationId,
      reason,
      ...meta,
    });

    return ApiResponse.success(res, result, 'Subscription cancellation scheduled at period end');
  };

  suspendSubscription = async (req: Request, res: Response) => {
    const meta = this.getAuditRequestMetadata(req);
    const { organizationId } = req.params;
    const { reason } = req.body;

    const result = await platformSubscriptionAdminService.suspendSubscription({
      organizationId,
      reason,
      ...meta,
    });

    return ApiResponse.success(res, result, 'Subscription suspended successfully');
  };

  restoreSubscription = async (req: Request, res: Response) => {
    const meta = this.getAuditRequestMetadata(req);
    const { organizationId } = req.params;
    const { reason } = req.body;

    const result = await platformSubscriptionAdminService.restoreSubscription({
      organizationId,
      reason,
      ...meta,
    });

    return ApiResponse.success(res, result, 'Subscription restored successfully');
  };

  overrideOrganizationEntitlement = async (req: Request, res: Response) => {
    const meta = this.getAuditRequestMetadata(req);
    const { organizationId } = req.params;
    const { productKey, moduleKey, isEnabled, reason } = req.body;

    const result = await platformEntitlementAdminService.overrideEntitlement({
      organizationId,
      productKey,
      moduleKey,
      isEnabled,
      reason,
      ...meta,
    });

    const message = result.accessNotice
      ? 'Entitlement override updated; workspace access remains blocked until an active subscription and organization status are restored'
      : 'Organization entitlement override updated successfully';

    return ApiResponse.success(res, result, message);
  };

  resetOrganizationEntitlement = async (req: Request, res: Response) => {
    const meta = this.getAuditRequestMetadata(req);
    const { organizationId } = req.params;
    const { productKey, moduleKey, reason } = req.body;

    const result = await platformEntitlementAdminService.resetEntitlementToPlanBaseline({
      organizationId,
      productKey,
      moduleKey,
      reason,
      ...meta,
    });

    const message = result.accessNotice
      ? 'Entitlement reverted to subscription baseline; workspace access remains blocked until an active subscription and organization status are restored'
      : 'Organization entitlement reverted to subscription baseline successfully';

    return ApiResponse.success(res, result, message);
  };
}
