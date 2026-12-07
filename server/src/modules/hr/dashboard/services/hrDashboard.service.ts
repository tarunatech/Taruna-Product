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
import { HrDashboardRepository } from '../repositories/hrDashboard.repository';
import { HrDashboardSummaryDto } from '../types/hrDashboard.types';

export type EntitlementsResolver = (
  organizationId: string,
  options?: SubscriptionSummaryOptions
) => Promise<MemberWorkspaceEntitlementsDto>;

export class HrDashboardService {
  constructor(
    private repository: HrDashboardRepository = new HrDashboardRepository(),
    private resolveEntitlements: EntitlementsResolver = getMemberWorkspaceEntitlements
  ) {}

  async getSummary(
    context: Pick<OrganizationContext, 'organizationId' | 'roleSlugs' | 'permissions'>,
    options: SubscriptionSummaryOptions = {}
  ): Promise<HrDashboardSummaryDto> {
    const { organizationId } = context;
    const now = options.now ?? new Date();
    const entitlements = await this.resolveEntitlements(organizationId, options);
    const workspaceAccessible = entitlements.workspaceAccessible;
    const moduleAccessible = isModuleAccessibleInEntitlements(entitlements, 'ERP', 'hr');
    const { isOwner, permissionSet } = resolveTenantPermissionsContext(context);

    const canViewEmployees = hasTenantPermission(isOwner, permissionSet, 'hr.employee.view');
    const canViewDepartments = hasTenantPermission(isOwner, permissionSet, 'hr.department.view');
    const canViewAttendance = hasTenantPermission(isOwner, permissionSet, 'hr.attendance.view');
    const canViewLeave = hasTenantPermission(isOwner, permissionSet, 'hr.leave.view');
    const canViewExpenses = hasTenantPermission(isOwner, permissionSet, 'hr.expense.view');

    const [employees, departments, attendance, leave, expenses] = await Promise.all([
      resolveSection({
        workspaceAccessible,
        moduleAccessible,
        hasPermission: canViewEmployees,
        fetchMetrics: () => this.repository.getEmployeesSummary(organizationId),
      }),
      resolveSection({
        workspaceAccessible,
        moduleAccessible,
        hasPermission: canViewDepartments,
        fetchMetrics: () => this.repository.getDepartmentsSummary(organizationId),
      }),
      resolveSection({
        workspaceAccessible,
        moduleAccessible,
        hasPermission: canViewAttendance,
        fetchMetrics: () => this.repository.getTodayAttendanceSummary(organizationId, now),
      }),
      resolveSection({
        workspaceAccessible,
        moduleAccessible,
        hasPermission: canViewLeave,
        fetchMetrics: () => this.repository.getLeaveSummary(organizationId),
      }),
      resolveSection({
        workspaceAccessible,
        moduleAccessible,
        hasPermission: canViewExpenses,
        fetchMetrics: () => this.repository.getExpensesSummary(organizationId),
      }),
    ]);

    return {
      organizationId: entitlements.organizationId,
      enforcementEnabled: entitlements.enforcementEnabled,
      workspaceAccessible,
      effectiveStatus: entitlements.effectiveStatus,
      moduleAccessible,
      sections: {
        employees,
        departments,
        attendance,
        leave,
        expenses,
      },
    };
  }
}
