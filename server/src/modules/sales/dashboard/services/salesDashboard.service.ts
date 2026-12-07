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
import { SalesDashboardRepository } from '../repositories/salesDashboard.repository';
import { SalesDashboardSummaryDto } from '../types/salesDashboard.types';

export type EntitlementsResolver = (
  organizationId: string,
  options?: SubscriptionSummaryOptions
) => Promise<MemberWorkspaceEntitlementsDto>;

export class SalesDashboardService {
  constructor(
    private repository: SalesDashboardRepository = new SalesDashboardRepository(),
    private resolveEntitlements: EntitlementsResolver = getMemberWorkspaceEntitlements
  ) {}

  async getSummary(
    context: Pick<OrganizationContext, 'organizationId' | 'roleSlugs' | 'permissions'>,
    options: SubscriptionSummaryOptions = {}
  ): Promise<SalesDashboardSummaryDto> {
    const { organizationId } = context;
    const entitlements = await this.resolveEntitlements(organizationId, options);
    const workspaceAccessible = entitlements.workspaceAccessible;
    const moduleAccessible = isModuleAccessibleInEntitlements(entitlements, 'ERP', 'sales');
    const { isOwner, permissionSet } = resolveTenantPermissionsContext(context);

    const canViewCustomers = hasTenantPermission(isOwner, permissionSet, 'sales.customer.view');
    const canViewQuotations = hasTenantPermission(isOwner, permissionSet, 'sales.order.view');
    const canViewOrders = hasTenantPermission(isOwner, permissionSet, 'sales.order.view');
    const canViewInvoices = hasTenantPermission(isOwner, permissionSet, 'sales.invoice.view');
    const canViewPayments = hasTenantPermission(isOwner, permissionSet, 'sales.payment.view');

    const [customers, quotations, orders, invoices, payments] = await Promise.all([
      resolveSection({
        workspaceAccessible,
        moduleAccessible,
        hasPermission: canViewCustomers,
        fetchMetrics: () => this.repository.getCustomersSummary(organizationId),
      }),
      resolveSection({
        workspaceAccessible,
        moduleAccessible,
        hasPermission: canViewQuotations,
        fetchMetrics: () => this.repository.getQuotationsSummary(organizationId),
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
        hasPermission: canViewInvoices,
        fetchMetrics: () => this.repository.getInvoicesSummary(organizationId),
      }),
      resolveSection({
        workspaceAccessible,
        moduleAccessible,
        hasPermission: canViewPayments,
        fetchMetrics: () => this.repository.getPaymentsSummary(organizationId),
      }),
    ]);

    return {
      organizationId: entitlements.organizationId,
      enforcementEnabled: entitlements.enforcementEnabled,
      workspaceAccessible,
      effectiveStatus: entitlements.effectiveStatus,
      moduleAccessible,
      sections: {
        customers,
        quotations,
        orders,
        invoices,
        payments,
      },
    };
  }
}
