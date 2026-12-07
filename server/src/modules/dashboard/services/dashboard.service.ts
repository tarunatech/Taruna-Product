import { OrganizationContext } from '../../../platform/contracts/organization/organization.types';
import {
  getMemberWorkspaceEntitlements,
  MemberModuleEntitlementDto,
  MemberWorkspaceEntitlementsDto,
  SubscriptionSummaryOptions,
} from '../../../platform/subscriptions/subscriptionSummary.service';
import { SYSTEM_ROLE_SLUGS } from '../../../platform/rbac/systemRoles';
import { DashboardRepository } from '../repositories/dashboard.repository';
import {
  DashboardModuleSection,
  DashboardTeamSection,
  HrSummaryMetrics,
  PurchaseSummaryMetrics,
  SalesSummaryMetrics,
  TenantDashboardSummaryDto,
} from '../types/dashboard.types';

export interface DashboardSummaryContext {
  organizationId: string;
  roleSlugs?: string[];
  permissions: string[];
}

export type EntitlementsResolver = (
  organizationId: string,
  options?: SubscriptionSummaryOptions
) => Promise<MemberWorkspaceEntitlementsDto>;

export class DashboardService {
  constructor(
    private repository: DashboardRepository = new DashboardRepository(),
    private resolveEntitlements: EntitlementsResolver = getMemberWorkspaceEntitlements
  ) {}

  private hasPermission(
    isOwner: boolean,
    permissionSet: Set<string>,
    permissionKey: string
  ): boolean {
    return isOwner || permissionSet.has(permissionKey);
  }

  private resolveModuleAccessible(
    entitlements: MemberWorkspaceEntitlementsDto,
    productKey: string,
    moduleKey: string
  ): boolean {
    if (!entitlements.workspaceAccessible) {
      return false;
    }
    const matched = entitlements.modules.find(
      (mod: MemberModuleEntitlementDto) =>
        mod.productKey === productKey && mod.moduleKey === moduleKey
    );
    return Boolean(matched && matched.isAccessible);
  }

  async getSummary(
    context: Pick<OrganizationContext, 'organizationId' | 'roleSlugs' | 'permissions'>,
    options: SubscriptionSummaryOptions = {}
  ): Promise<TenantDashboardSummaryDto> {
    const { organizationId } = context;
    const entitlements = await this.resolveEntitlements(organizationId, options);

    const roleSlugs = context.roleSlugs ?? [];
    const isOwner = roleSlugs.some((slug) => slug === SYSTEM_ROLE_SLUGS.OWNER);
    const permissionSet = new Set(context.permissions ?? []);

    const canAccessSalesModule = this.resolveModuleAccessible(entitlements, 'ERP', 'sales');
    const canAccessPurchaseModule = this.resolveModuleAccessible(entitlements, 'ERP', 'purchase');
    const canAccessHrModule = this.resolveModuleAccessible(entitlements, 'ERP', 'hr');

    const canViewSalesCustomers =
      canAccessSalesModule && this.hasPermission(isOwner, permissionSet, 'sales.customer.view');
    const canViewSalesOrders =
      canAccessSalesModule && this.hasPermission(isOwner, permissionSet, 'sales.order.view');
    const canViewSalesInvoices =
      canAccessSalesModule && this.hasPermission(isOwner, permissionSet, 'sales.invoice.view');
    const hasAnySalesPerm = canViewSalesCustomers || canViewSalesOrders || canViewSalesInvoices;

    const canViewPurchaseSuppliers =
      canAccessPurchaseModule &&
      this.hasPermission(isOwner, permissionSet, 'purchase.supplier.view');
    const canViewPurchaseRequests =
      canAccessPurchaseModule &&
      this.hasPermission(isOwner, permissionSet, 'purchase.request.view');
    const canViewPurchaseOrders =
      canAccessPurchaseModule && this.hasPermission(isOwner, permissionSet, 'purchase.order.view');
    const canViewPurchaseBills =
      canAccessPurchaseModule && this.hasPermission(isOwner, permissionSet, 'purchase.bill.view');
    const hasAnyPurchasePerm =
      canViewPurchaseSuppliers ||
      canViewPurchaseRequests ||
      canViewPurchaseOrders ||
      canViewPurchaseBills;

    const canViewHrEmployees =
      canAccessHrModule && this.hasPermission(isOwner, permissionSet, 'hr.employee.view');
    const canViewHrLeave =
      canAccessHrModule && this.hasPermission(isOwner, permissionSet, 'hr.leave.view');
    const canViewHrExpenses =
      canAccessHrModule && this.hasPermission(isOwner, permissionSet, 'hr.expense.view');
    const hasAnyHrPerm = canViewHrEmployees || canViewHrLeave || canViewHrExpenses;

    const canViewTeam =
      entitlements.workspaceAccessible &&
      this.hasPermission(isOwner, permissionSet, 'platform.member.view');

    const [
      salesCustomers,
      salesOrders,
      salesInvoices,
      purchaseSuppliers,
      purchaseRequests,
      purchaseOrders,
      purchaseBills,
      hrEmployees,
      hrLeave,
      hrExpenses,
      activeMembers,
    ] = await Promise.all([
      canViewSalesCustomers
        ? this.repository.getSalesCustomersSummary(organizationId)
        : Promise.resolve(null),
      canViewSalesOrders
        ? this.repository.getSalesOrdersSummary(organizationId)
        : Promise.resolve(null),
      canViewSalesInvoices
        ? this.repository.getSalesInvoicesSummary(organizationId)
        : Promise.resolve(null),
      canViewPurchaseSuppliers
        ? this.repository.getPurchaseSuppliersSummary(organizationId)
        : Promise.resolve(null),
      canViewPurchaseRequests
        ? this.repository.getPurchaseRequestsSummary(organizationId)
        : Promise.resolve(null),
      canViewPurchaseOrders
        ? this.repository.getPurchaseOrdersSummary(organizationId)
        : Promise.resolve(null),
      canViewPurchaseBills
        ? this.repository.getPurchaseBillsSummary(organizationId)
        : Promise.resolve(null),
      canViewHrEmployees
        ? this.repository.getHrEmployeesSummary(organizationId)
        : Promise.resolve(null),
      canViewHrLeave ? this.repository.getHrLeaveSummary(organizationId) : Promise.resolve(null),
      canViewHrExpenses
        ? this.repository.getHrExpensesSummary(organizationId)
        : Promise.resolve(null),
      canViewTeam
        ? this.repository.getActiveMembersSummary(organizationId)
        : Promise.resolve(null),
    ]);

    const salesSection: DashboardModuleSection<SalesSummaryMetrics> = !entitlements.workspaceAccessible
      ? { availability: 'workspace_restricted', isAccessible: false, metrics: null }
      : !canAccessSalesModule
        ? { availability: 'module_disabled', isAccessible: false, metrics: null }
        : !hasAnySalesPerm
          ? { availability: 'permission_denied', isAccessible: true, metrics: null }
          : {
              availability: 'available',
              isAccessible: true,
              metrics: {
                customers: salesCustomers,
                orders: salesOrders,
                invoices: salesInvoices,
              },
            };

    const purchaseSection: DashboardModuleSection<PurchaseSummaryMetrics> =
      !entitlements.workspaceAccessible
        ? { availability: 'workspace_restricted', isAccessible: false, metrics: null }
        : !canAccessPurchaseModule
          ? { availability: 'module_disabled', isAccessible: false, metrics: null }
          : !hasAnyPurchasePerm
            ? { availability: 'permission_denied', isAccessible: true, metrics: null }
            : {
                availability: 'available',
                isAccessible: true,
                metrics: {
                  suppliers: purchaseSuppliers,
                  requests: purchaseRequests,
                  orders: purchaseOrders,
                  bills: purchaseBills,
                },
              };

    const hrSection: DashboardModuleSection<HrSummaryMetrics> = !entitlements.workspaceAccessible
      ? { availability: 'workspace_restricted', isAccessible: false, metrics: null }
      : !canAccessHrModule
        ? { availability: 'module_disabled', isAccessible: false, metrics: null }
        : !hasAnyHrPerm
          ? { availability: 'permission_denied', isAccessible: true, metrics: null }
          : {
              availability: 'available',
              isAccessible: true,
              metrics: {
                employees: hrEmployees,
                leave: hrLeave,
                expenses: hrExpenses,
              },
            };

    const teamSection: DashboardTeamSection = !entitlements.workspaceAccessible
      ? { availability: 'workspace_restricted', metrics: null }
      : !canViewTeam
        ? { availability: 'permission_denied', metrics: null }
        : { availability: 'available', metrics: activeMembers };

    return {
      organizationId: entitlements.organizationId,
      enforcementEnabled: entitlements.enforcementEnabled,
      workspaceAccessible: entitlements.workspaceAccessible,
      effectiveStatus: entitlements.effectiveStatus,
      modules: {
        sales: salesSection,
        purchase: purchaseSection,
        hr: hrSection,
      },
      team: teamSection,
    };
  }
}
