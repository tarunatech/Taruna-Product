import { db } from '../../database/db';
import { permissions, PermissionEntity } from '../../database/schema';
import { PermissionDefinition } from '../contracts/rbac/rbac.types';
import { logger } from '../../common/utils/logger';

export class PermissionRegistry {
  private static registeredPermissions: Map<string, PermissionDefinition> = new Map();

  /**
   * Registers one or more permission definitions in the in-memory registry
   */
  static register(defs: PermissionDefinition[]): void {
    for (const def of defs) {
      if (this.registeredPermissions.has(def.key)) {
        logger.debug(`Permission ${def.key} already registered; updating metadata.`);
      }
      this.registeredPermissions.set(def.key, def);
    }
  }

  /**
   * Retrieves all currently registered permission definitions in memory
   */
  static getRegistered(): PermissionDefinition[] {
    return Array.from(this.registeredPermissions.values());
  }

  /**
   * Checks if a permission key is known in the registry
   */
  static has(key: string): boolean {
    return this.registeredPermissions.has(key);
  }

  /**
   * Synchronizes all registered in-memory permissions into the PostgreSQL database table
   * idempotently while preserving existing permission IDs and keys.
   */
  static async syncToDatabase(): Promise<void> {
    const allDefs = this.getRegistered();
    if (allDefs.length === 0) return;

    const rows = allDefs.map((def) => ({
      key: def.key,
      name: def.name,
      description: def.description,
      module: def.module,
      resource: def.group || def.key.split('.')[1] || 'general',
      action: def.key.split('.')[2] || 'manage',
    }));

    await db
      .insert(permissions)
      .values(rows)
      .onConflictDoNothing({ target: permissions.key });
  }
}

// Initial Platform Core Permission Definitions
export const PLATFORM_PERMISSIONS: PermissionDefinition[] = [
  {
    key: 'platform.role.view',
    name: 'View Roles',
    description: 'Allows viewing organization roles and assigned permissions',
    group: 'Roles',
    module: 'platform',
  },
  {
    key: 'platform.role.create',
    name: 'Create Role',
    description: 'Allows creating custom roles within the organization',
    group: 'Roles',
    module: 'platform',
  },
  {
    key: 'platform.role.update',
    name: 'Update Role',
    description: 'Allows editing custom role details and names',
    group: 'Roles',
    module: 'platform',
  },
  {
    key: 'platform.role.delete',
    name: 'Delete Role',
    description: 'Allows deleting custom organization roles',
    group: 'Roles',
    module: 'platform',
  },
  {
    key: 'platform.role.assign',
    name: 'Assign Role Permissions',
    description: 'Allows modifying permission sets associated with a role',
    group: 'Roles',
    module: 'platform',
  },
  {
    key: 'platform.member.view',
    name: 'View Members',
    description: 'Allows viewing organization members and their role assignments',
    group: 'Members',
    module: 'platform',
  },
  {
    key: 'platform.member.assign_role',
    name: 'Assign Member Role',
    description: 'Allows assigning roles to organization members',
    group: 'Members',
    module: 'platform',
  },
  {
    key: 'platform.member.remove_role',
    name: 'Remove Member Role',
    description: 'Allows revoking roles from organization members',
    group: 'Members',
    module: 'platform',
  },
  {
    key: 'platform.organization.view',
    name: 'View Organization',
    description: 'Allows viewing organization profile and metadata',
    group: 'Organization',
    module: 'platform',
  },
  {
    key: 'platform.organization.update',
    name: 'Update Organization',
    description: 'Allows updating organization settings, currency, and timezone',
    group: 'Organization',
    module: 'platform',
  },
  {
    key: 'platform.audit.view',
    name: 'View Audit Logs',
    description: 'Allows viewing organization audit and compliance logs',
    group: 'Audit',
    module: 'platform',
  },
  {
    key: 'platform.settings.view',
    name: 'View Settings',
    description: 'Allows viewing organization configuration settings',
    group: 'Settings',
    module: 'platform',
  },
  {
    key: 'platform.settings.update',
    name: 'Update Settings',
    description: 'Allows editing organization configuration settings',
    group: 'Settings',
    module: 'platform',
  },
  {
    key: 'platform.notification.view',
    name: 'View Notifications',
    description: 'Allows viewing in-app notifications and alerts',
    group: 'Notifications',
    module: 'platform',
  },
  {
    key: 'platform.notification.update',
    name: 'Manage Notifications',
    description: 'Allows marking notifications as read or dismissed',
    group: 'Notifications',
    module: 'platform',
  },
  {
    key: 'platform.attachment.view',
    name: 'View Attachments',
    description: 'Allows viewing and downloading file attachments',
    group: 'Attachments',
    module: 'platform',
  },
  {
    key: 'platform.attachment.create',
    name: 'Create Attachment',
    description: 'Allows uploading file attachments',
    group: 'Attachments',
    module: 'platform',
  },
  {
    key: 'platform.attachment.delete',
    name: 'Delete Attachment',
    description: 'Allows deleting file attachments',
    group: 'Attachments',
    module: 'platform',
  },
  {
    key: 'platform.activity.view',
    name: 'View Activities',
    description: 'Allows viewing entity activity timelines and interaction history',
    group: 'Activities',
    module: 'platform',
  },
];

// Register platform permissions on module load
PermissionRegistry.register(PLATFORM_PERMISSIONS);
