import { eq, and } from 'drizzle-orm';
import { db } from '../../database/db';
import {
  roles,
  permissions,
  rolePermissions,
  RoleEntity,
  PermissionEntity,
} from '../../database/schema';

export const SYSTEM_ROLE_SLUGS = {
  OWNER: 'owner',
  ADMIN: 'admin',
  MEMBER: 'member',
} as const;

export const PRIVILEGED_ROLE_SLUGS = new Set<string>([
  SYSTEM_ROLE_SLUGS.OWNER,
  SYSTEM_ROLE_SLUGS.ADMIN,
]);

/**
 * Least-privilege baseline permissions for the default `Member` role.
 * Excludes sensitive HR/salary, audit logs, purchase, financial, and RBAC admin permissions.
 */
export const MEMBER_DEFAULT_PERMISSION_KEYS = new Set<string>([
  'platform.organization.view',
  'platform.notification.view',
  'platform.notification.update',
  'platform.activity.view',
  'platform.attachment.view',
]);

interface SystemRoleSpec {
  name: string;
  slug: string;
  description: string;
}

const SYSTEM_ROLE_SPECS: SystemRoleSpec[] = [
  {
    name: 'Owner',
    slug: SYSTEM_ROLE_SLUGS.OWNER,
    description: 'Full administrative access and organization management',
  },
  {
    name: 'Admin',
    slug: SYSTEM_ROLE_SLUGS.ADMIN,
    description: 'Broad operational access and member management',
  },
  {
    name: 'Member',
    slug: SYSTEM_ROLE_SLUGS.MEMBER,
    description: 'Standard least-privilege workspace member access',
  },
];

export function selectDefaultPermissionsForSystemRole(
  slug: string,
  allPerms: PermissionEntity[]
): PermissionEntity[] {
  if (slug === SYSTEM_ROLE_SLUGS.OWNER) {
    return allPerms;
  }
  if (slug === SYSTEM_ROLE_SLUGS.ADMIN) {
    return allPerms.filter((p) => !p.key.includes('.delete'));
  }
  if (slug === SYSTEM_ROLE_SLUGS.MEMBER) {
    return allPerms.filter((p) => MEMBER_DEFAULT_PERMISSION_KEYS.has(p.key));
  }
  return [];
}

/**
 * Idempotently provisions the system roles (`Owner`, `Admin`, `Member`) and their default
 * permissions for an organization.
 */
export async function ensureOrganizationSystemRoles(
  organizationId: string,
  tx: any = db,
  options: { syncMissingPermissions?: boolean } = {}
): Promise<Record<string, RoleEntity>> {
  const { syncMissingPermissions = true } = options;
  const allPerms: PermissionEntity[] = syncMissingPermissions
    ? await tx.select().from(permissions)
    : [];

  const roleMap: Record<string, RoleEntity> = {};

  for (const spec of SYSTEM_ROLE_SPECS) {
    const [existing] = await tx
      .select()
      .from(roles)
      .where(and(eq(roles.organizationId, organizationId), eq(roles.slug, spec.slug)))
      .limit(1);

    let role = existing;
    const isNewRole = !role;

    if (!role) {
      await tx
        .insert(roles)
        .values({
          organizationId,
          name: spec.name,
          slug: spec.slug,
          description: spec.description,
          isSystem: true,
        })
        .onConflictDoNothing();

      const [fetched] = await tx
        .select()
        .from(roles)
        .where(and(eq(roles.organizationId, organizationId), eq(roles.slug, spec.slug)))
        .limit(1);

      role = fetched;
    }

    roleMap[spec.slug] = role;

    // Attach default permissions when creating the role, or for Owner/missing grants when syncing idempotently
    if (syncMissingPermissions && allPerms.length > 0 && (isNewRole || spec.slug === SYSTEM_ROLE_SLUGS.OWNER)) {
      const targetPerms = selectDefaultPermissionsForSystemRole(spec.slug, allPerms);
      if (targetPerms.length > 0) {
        await tx
          .insert(rolePermissions)
          .values(
            targetPerms.map((p) => ({
              roleId: role.id,
              permissionId: p.id,
            }))
          )
          .onConflictDoNothing();
      }
    }
  }

  return roleMap;
}
