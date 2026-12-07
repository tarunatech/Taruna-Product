import { RbacRepository } from '../repositories/rbac.repository';
import {
  CreateRoleDto,
  UpdateRoleDto,
  RoleResponseDto,
  PermissionResponseDto,
  OrganizationMemberResponseDto,
  UserEffectivePermissionsDto,
} from '../dto/rbac.dto';
import {
  ConflictError,
  NotFoundError,
  BadRequestError,
  ForbiddenError,
} from '../../../common/errors/HttpErrors';
import { PermissionRegistry } from '../../../platform/rbac/permissionRegistry';
import { PRIVILEGED_ROLE_SLUGS, SYSTEM_ROLE_SLUGS } from '../../../platform/rbac/systemRoles';
import { db } from '../../../database/db';

export class RbacService {
  constructor(private rbacRepo: RbacRepository = new RbacRepository()) {}

  private slugify(text: string): string {
    return text
      .toString()
      .toLowerCase()
      .trim()
      .replace(/[\s_]+/g, '-')
      .replace(/[^\w-]+/g, '')
      .replace(/--+/g, '-')
      .replace(/^-+/, '')
      .replace(/-+$/, '');
  }

  // ----------------------------------------------------
  // PERMISSIONS
  // ----------------------------------------------------
  async listPermissions(): Promise<PermissionResponseDto[]> {
    // Ensure DB is synchronized with platform registry
    await PermissionRegistry.syncToDatabase();
    const rows = await this.rbacRepo.listAllPermissions();
    return rows.map((p) => ({
      id: p.id,
      key: p.key,
      name: p.name,
      description: p.description,
      module: p.module,
      resource: p.resource,
      action: p.action,
      createdAt: p.createdAt,
    }));
  }

  // ----------------------------------------------------
  // ROLES
  // ----------------------------------------------------
  async createRole(organizationId: string, data: CreateRoleDto): Promise<RoleResponseDto> {
    const slug = data.slug ? this.slugify(data.slug) : this.slugify(data.name);

    if (!slug) {
      throw new BadRequestError('Invalid role name or slug');
    }

    const existing = await this.rbacRepo.findRoleBySlug(slug, organizationId);
    if (existing) {
      throw new ConflictError(`A role with slug '${slug}' already exists in this organization`);
    }

    let permissionIds: string[] = [];
    if (data.permissions && data.permissions.length > 0) {
      await PermissionRegistry.syncToDatabase();
      const perms = await this.rbacRepo.findPermissionsByKeys(data.permissions);
      if (perms.length !== data.permissions.length) {
        const foundKeys = new Set(perms.map((p) => p.key));
        const missingKeys = data.permissions.filter((k) => !foundKeys.has(k));
        throw new BadRequestError(`Invalid permission keys provided: ${missingKeys.join(', ')}`);
      }
      permissionIds = perms.map((p) => p.id);
    }

    const createdRole = await db.transaction(async (tx) => {
      const role = await this.rbacRepo.createRole(
        {
          organizationId,
          name: data.name.trim(),
          slug,
          description: data.description,
          isSystem: false,
        },
        tx
      );

      if (permissionIds.length > 0) {
        await this.rbacRepo.setRolePermissions(role.id, permissionIds, tx);
      }

      return role;
    });

    const assignedKeys = await this.rbacRepo.getRolePermissionKeys(createdRole.id);

    return {
      id: createdRole.id,
      organizationId: createdRole.organizationId,
      name: createdRole.name,
      slug: createdRole.slug,
      description: createdRole.description,
      isSystem: createdRole.isSystem,
      permissions: assignedKeys,
      createdAt: createdRole.createdAt,
      updatedAt: createdRole.updatedAt,
    };
  }

  async listRoles(organizationId: string): Promise<RoleResponseDto[]> {
    const roleRows = await this.rbacRepo.listRolesByOrganization(organizationId);

    const result: RoleResponseDto[] = [];
    for (const role of roleRows) {
      const perms = await this.rbacRepo.getRolePermissionKeys(role.id);
      result.push({
        id: role.id,
        organizationId: role.organizationId,
        name: role.name,
        slug: role.slug,
        description: role.description,
        isSystem: role.isSystem,
        permissions: perms,
        createdAt: role.createdAt,
        updatedAt: role.updatedAt,
      });
    }

    return result;
  }

  async getRole(id: string, organizationId: string): Promise<RoleResponseDto> {
    const role = await this.rbacRepo.findRoleById(id, organizationId);
    if (!role) {
      throw new NotFoundError('Role not found in this organization');
    }

    const perms = await this.rbacRepo.getRolePermissionKeys(role.id);
    return {
      id: role.id,
      organizationId: role.organizationId,
      name: role.name,
      slug: role.slug,
      description: role.description,
      isSystem: role.isSystem,
      permissions: perms,
      createdAt: role.createdAt,
      updatedAt: role.updatedAt,
    };
  }

  private async isActorOwner(
    actorUserId: string | undefined,
    organizationId: string
  ): Promise<boolean> {
    if (!actorUserId) return false;
    const actorRoles = await this.rbacRepo.getUserRoles(actorUserId, organizationId);
    return actorRoles.some((r) => r.slug === SYSTEM_ROLE_SLUGS.OWNER);
  }

  async updateRole(
    id: string,
    organizationId: string,
    data: UpdateRoleDto,
    actorUserId?: string
  ): Promise<RoleResponseDto> {
    const role = await this.rbacRepo.findRoleById(id, organizationId);
    if (!role) {
      throw new NotFoundError('Role not found in this organization');
    }

    if (role.isSystem) {
      if (actorUserId && !(await this.isActorOwner(actorUserId, organizationId))) {
        throw new ForbiddenError('Only an organization Owner can modify system roles');
      }
      if (data.name && data.name !== role.name) {
        throw new BadRequestError('System role names cannot be modified');
      }
    }

    const updated = await this.rbacRepo.updateRole(id, organizationId, {
      name: data.name ? data.name.trim() : role.name,
      description: data.description !== undefined ? data.description : role.description,
    });

    if (!updated) {
      throw new NotFoundError('Role update failed');
    }

    const perms = await this.rbacRepo.getRolePermissionKeys(updated.id);
    return {
      id: updated.id,
      organizationId: updated.organizationId,
      name: updated.name,
      slug: updated.slug,
      description: updated.description,
      isSystem: updated.isSystem,
      permissions: perms,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };
  }

  async deleteRole(id: string, organizationId: string): Promise<void> {
    const role = await this.rbacRepo.findRoleById(id, organizationId);
    if (!role) {
      throw new NotFoundError('Role not found in this organization');
    }

    if (role.isSystem) {
      throw new BadRequestError('System roles (Owner, Admin, Member) cannot be deleted');
    }

    const assignedCount = await this.rbacRepo.countAssignedMembers(id);
    if (assignedCount > 0) {
      throw new ConflictError(
        `Cannot delete role '${role.name}' because it is currently assigned to ${assignedCount} member(s). Please unassign the role first.`
      );
    }

    await this.rbacRepo.deleteRole(id, organizationId);
  }

  async setRolePermissions(
    roleId: string,
    organizationId: string,
    permissionKeys: string[],
    actorUserId?: string
  ): Promise<RoleResponseDto> {
    const role = await this.rbacRepo.findRoleById(roleId, organizationId);
    if (!role) {
      throw new NotFoundError('Role not found in this organization');
    }

    if (role.slug === SYSTEM_ROLE_SLUGS.OWNER) {
      throw new ForbiddenError('Owner system role permissions cannot be modified');
    }

    if (role.isSystem && !(await this.isActorOwner(actorUserId, organizationId))) {
      throw new ForbiddenError('Only an organization Owner can modify system role permissions');
    }

    await PermissionRegistry.syncToDatabase();
    const perms = await this.rbacRepo.findPermissionsByKeys(permissionKeys);

    if (perms.length !== permissionKeys.length) {
      const foundKeys = new Set(perms.map((p) => p.key));
      const missingKeys = permissionKeys.filter((k) => !foundKeys.has(k));
      throw new BadRequestError(`Invalid permission keys provided: ${missingKeys.join(', ')}`);
    }

    await this.rbacRepo.setRolePermissions(
      roleId,
      perms.map((p) => p.id)
    );

    const updatedKeys = await this.rbacRepo.getRolePermissionKeys(roleId);

    return {
      id: role.id,
      organizationId: role.organizationId,
      name: role.name,
      slug: role.slug,
      description: role.description,
      isSystem: role.isSystem,
      permissions: updatedKeys,
      createdAt: role.createdAt,
      updatedAt: role.updatedAt,
    };
  }

  // ----------------------------------------------------
  // MEMBERSHIP ROLE ASSIGNMENT
  // ----------------------------------------------------
  async listMembers(organizationId: string): Promise<OrganizationMemberResponseDto[]> {
    const members = await this.rbacRepo.listOrganizationMembers(organizationId);

    const result: OrganizationMemberResponseDto[] = [];
    for (const m of members) {
      const roles = await this.rbacRepo.getMemberRoleSummaries(m.id);
      result.push({
        id: m.id,
        organizationId: m.organizationId,
        userId: m.userId,
        status: m.status,
        joinedAt: m.joinedAt,
        user: {
          id: m.userId,
          email: m.userEmail,
          firstName: m.userFirstName,
          lastName: m.userLastName,
        },
        roles,
      });
    }

    return result;
  }

  async getMember(membershipId: string, organizationId: string): Promise<OrganizationMemberResponseDto> {
    const m = await this.rbacRepo.findMembershipById(membershipId, organizationId);
    if (!m) {
      throw new NotFoundError('Organization membership not found');
    }

    const roles = await this.rbacRepo.getMemberRoleSummaries(m.id);
    return {
      id: m.id,
      organizationId: m.organizationId,
      userId: m.userId,
      status: m.status,
      joinedAt: m.joinedAt,
      user: {
        id: m.userId,
        email: m.userEmail,
        firstName: m.userFirstName,
        lastName: m.userLastName,
      },
      roles,
    };
  }

  async assignRoleToMember(
    membershipId: string,
    roleId: string,
    organizationId: string,
    actorUserId?: string
  ): Promise<OrganizationMemberResponseDto> {
    const membership = await this.rbacRepo.findMembershipById(membershipId, organizationId);
    if (!membership) {
      throw new NotFoundError('Membership not found in this organization');
    }

    const role = await this.rbacRepo.findRoleById(roleId, organizationId);
    if (!role) {
      throw new BadRequestError('Role not found or does not belong to this organization');
    }

    if (PRIVILEGED_ROLE_SLUGS.has(role.slug)) {
      const owner = await this.isActorOwner(actorUserId, organizationId);
      if (!owner) {
        throw new ForbiddenError(`Only an organization Owner can assign the ${role.name} role`);
      }
    }

    await this.rbacRepo.assignRoleToMember(membershipId, roleId);
    return this.getMember(membershipId, organizationId);
  }

  async removeRoleFromMember(
    membershipId: string,
    roleId: string,
    organizationId: string,
    actorUserId?: string
  ): Promise<OrganizationMemberResponseDto> {
    const membership = await this.rbacRepo.findMembershipById(membershipId, organizationId);
    if (!membership) {
      throw new NotFoundError('Membership not found in this organization');
    }

    const role = await this.rbacRepo.findRoleById(roleId, organizationId);
    if (!role) {
      throw new BadRequestError('Role not found or does not belong to this organization');
    }

    if (PRIVILEGED_ROLE_SLUGS.has(role.slug)) {
      const owner = await this.isActorOwner(actorUserId, organizationId);
      if (!owner) {
        throw new ForbiddenError(`Only an organization Owner can remove the ${role.name} role`);
      }
    }

    // Owner Protection Rule: Cannot remove the last active Owner role from the organization
    if (role.slug === SYSTEM_ROLE_SLUGS.OWNER) {
      const activeOwners = await this.rbacRepo.countActiveOwners(organizationId);
      if (activeOwners <= 1) {
        throw new BadRequestError(
          'Cannot remove Owner role: Organization must have at least one active Owner to prevent lockout.'
        );
      }
    }

    await this.rbacRepo.removeRoleFromMember(membershipId, roleId);
    return this.getMember(membershipId, organizationId);
  }

  // ----------------------------------------------------
  // EFFECTIVE PERMISSIONS RESOLUTION
  // ----------------------------------------------------
  async getEffectivePermissions(userId: string, organizationId: string): Promise<string[]> {
    return this.rbacRepo.getEffectivePermissions(userId, organizationId);
  }

  async getUserEffectivePermissions(
    userId: string,
    organizationId: string
  ): Promise<UserEffectivePermissionsDto> {
    const [userRoles, permissions] = await Promise.all([
      this.rbacRepo.getUserRoles(userId, organizationId),
      this.rbacRepo.getEffectivePermissions(userId, organizationId),
    ]);

    return {
      userId,
      organizationId,
      roles: userRoles.map((r) => r.name),
      roleSlugs: userRoles.map((r) => r.slug),
      permissions,
    };
  }
}
