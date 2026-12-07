import { OrganizationContext } from '../../../../platform/contracts/organization/organization.types';
import {
  getMemberWorkspaceEntitlements,
  MemberWorkspaceEntitlementsDto,
  SubscriptionSummaryOptions,
} from '../../../../platform/subscriptions/subscriptionSummary.service';
import {
  hasTenantPermission,
  isModuleAccessibleInEntitlements,
  resolveSection,
  resolveTenantPermissionsContext,
} from '../../../../common/utils/moduleSummaryHelpers';
import { PurchaseDashboardRepository } from '../repositories/purchaseDashboard.repository';
import { PurchaseDashboardSummaryDto } from '../types/purchaseDashboard.types';

export type EntitlementsResolver = (
  organizationId: string,
  options?: SubscriptionSummaryOptions
) => Promise<MemberWorkspaceEntitlementsDto>;

export class PurchaseDashboardService {
  constructor(
    private repository: PurchaseDashboardRepository = new PurchaseDashboardRepository(),
    private resolveEntitlements: EntitlementsResolver = getMemberWorkspaceEntitlements
  ) {}

  async getSummary(
    context: Pick<OrganizationContext, 'organizationId' | 'roleSlugs' | 'permissions'>,
    options: SubscriptionSummaryOptions = {}
  ): Promise<PurchaseDashboardSummaryDto> {
    const { organizationId } = context;
    const now = options.now ?? new Date();
    const entitlements = await this.resolveEntitlements(organizationId, options);
    const workspaceAccessible = entitlements.workspaceAccessible;
    const moduleAccessible = isModuleAccessibleInEntitlements(entitlements, 'ERP', 'purchase');
    const { isOwner, permissionSet } = resolveTenantPermissionsContext(context);

    const canViewSuppliers = hasTenantPermission(isOwner, permissionSet, 'purchase.supplier.view');
    const canViewRequests = hasTenantPermission(isOwner, permissionSet, 'purchase.request.view');
    const canViewOrders = hasTenantPermission(isOwner, permissionSet, 'purchase.order.view');
    const canViewReceipts = hasTenantPermission(isOwner, permissionSet, 'purchase.receipt.view');
    const canViewBills = hasTenantPermission(isOwner, permissionSet, 'purchase.bill.view');

    const [suppliers, requests, orders, receipts, bills] = await Promise.all([
      resolveSection({
        workspaceAccessible,
        moduleAccessible,
        hasPermission: canViewSuppliers,
        fetchMetrics: () => this.repository.getSuppliersSummary(organizationId),
      }),
      resolveSection({
        workspaceAccessible,
        moduleAccessible,
        hasPermission: canViewRequests,
        fetchMetrics: () => this.repository.getRequestsSummary(organizationId),
      }),
      resolveSection({
        workspaceAccessible,
        moduleAccessible,
        hasPermission: canViewOrders,
        fetchMetrics: () => this.repository.getOrdersSummary(organizationId),
      }),
      resolveSection({
        workspaceAccessible,
        moduleAccessible,
        hasPermission: canViewReceipts,
        fetchMetrics: () => this.repository.getReceiptsSummary(organizationId),
      }),
      resolveSection({
        workspaceAccessible,
        moduleAccessible,
        hasPermission: canViewBills,
        fetchMetrics: () => this.repository.getBillsSummary(organizationId, now),
      }),
    ]);

    return {
      organizationId: entitlements.organizationId,
      enforcementEnabled: entitlements.enforcementEnabled,
      workspaceAccessible,
      effectiveStatus: entitlements.effectiveStatus,
      moduleAccessible,
      sections: {
        suppliers,
        requests,
        orders,
        receipts,
        bills,
      },
    };
  }
}
