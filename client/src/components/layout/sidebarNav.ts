export interface NavPermissionItem {
  permission?: string;
  anyPermission?: string[];
}

/**
 * Filters navigation items strictly fail-closed:
 * - While permissions are loading, returns no restricted items.
 * - When `permission` is defined, requires `hasPermission(permission)`.
 * - When `anyPermission` is defined, requires at least one permission to match.
 * - Users with empty permissions receive no permission-gated items.
 */
export function filterNavItemsByPermission<T extends NavPermissionItem>(
  items: T[],
  options: {
    isLoading: boolean;
    hasPermission: (permissionKey: string) => boolean;
  }
): T[] {
  if (options.isLoading) {
    return [];
  }

  return items.filter((item) => {
    if (item.anyPermission && item.anyPermission.length > 0) {
      return item.anyPermission.some((perm) => options.hasPermission(perm));
    }
    if (!item.permission) return false;
    return options.hasPermission(item.permission);
  });
}

export const CRM_NAV_PERMISSIONS = [
  'crm.dashboard.view',
  'crm.leads.view',
  'crm.opportunities.view',
  'crm.contacts.view',
  'crm.activities.view',
  'crm.followups.view',
] as const;
