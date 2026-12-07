import { pool } from './db';
import { logger } from '../common/utils/logger';
import { MEMBER_DEFAULT_PERMISSION_KEYS } from '../platform/rbac/systemRoles';

export interface MemberReconciliationOrgReport {
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  roleId: string;
  excessiveCount: number;
  removedPermissionKeys: string[];
}

export interface MemberReconciliationResult {
  dryRun: boolean;
  affectedOrganizationsCount: number;
  totalExcessiveRows: number;
  deletedRows: number;
  organizations: MemberReconciliationOrgReport[];
}

/**
 * Safely reconciles historical system `member` roles (`is_system = true AND slug = 'member'`)
 * by removing permissions outside `MEMBER_DEFAULT_PERMISSION_KEYS`.
 *
 * - Preserves all custom roles (`is_system = false`).
 * - Never touches `owner` or `admin` roles.
 * - Preserves `organization_membership_roles` and organization relationships.
 * - Idempotent: safe to run repeatedly.
 */
export async function reconcileHistoricalMemberPermissions(
  options: { dryRun?: boolean } = {}
): Promise<MemberReconciliationResult> {
  const { dryRun = true } = options;
  const allowlist = Array.from(MEMBER_DEFAULT_PERMISSION_KEYS);

  const client = await pool.connect();
  try {
    const inspectQuery = `
      SELECT
        o.id AS organization_id,
        o.name AS organization_name,
        o.slug AS organization_slug,
        r.id AS role_id,
        count(rp.id)::int AS excessive_count,
        array_agg(p.key ORDER BY p.key) AS removed_keys
      FROM role_permissions rp
      JOIN roles r ON r.id = rp.role_id
      JOIN organizations o ON o.id = r.organization_id
      JOIN permissions p ON p.id = rp.permission_id
      WHERE r.is_system = true
        AND r.slug = 'member'
        AND p.key <> ALL($1::text[])
      GROUP BY o.id, o.name, o.slug, r.id
      ORDER BY o.name ASC
    `;

    const preview = await client.query(inspectQuery, [allowlist]);
    const organizations: MemberReconciliationOrgReport[] = preview.rows.map((row) => ({
      organizationId: row.organization_id,
      organizationName: row.organization_name,
      organizationSlug: row.organization_slug,
      roleId: row.role_id,
      excessiveCount: Number(row.excessive_count),
      removedPermissionKeys: row.removed_keys || [],
    }));

    const totalExcessiveRows = organizations.reduce((sum, item) => sum + item.excessiveCount, 0);

    if (dryRun) {
      return {
        dryRun: true,
        affectedOrganizationsCount: organizations.length,
        totalExcessiveRows,
        deletedRows: 0,
        organizations,
      };
    }

    await client.query('BEGIN');
    const deleteRes = await client.query(
      `
      DELETE FROM role_permissions rp
      USING roles r, permissions p
      WHERE rp.role_id = r.id
        AND rp.permission_id = p.id
        AND r.is_system = true
        AND r.slug = 'member'
        AND p.key <> ALL($1::text[])
      `,
      [allowlist]
    );
    await client.query('COMMIT');

    return {
      dryRun: false,
      affectedOrganizationsCount: organizations.length,
      totalExcessiveRows,
      deletedRows: deleteRes.rowCount || 0,
      organizations,
    };
  } catch (error) {
    if (!dryRun) {
      await client.query('ROLLBACK').catch(() => {});
    }
    throw error;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  const execute = process.argv.includes('--execute');
  reconcileHistoricalMemberPermissions({ dryRun: !execute })
    .then((report) => {
      logger.info(
        `[ReconcileMemberPermissions] Mode=${report.dryRun ? 'DRY_RUN' : 'EXECUTE'} | Affected Orgs=${report.affectedOrganizationsCount} | Excessive Grants=${report.totalExcessiveRows} | Deleted=${report.deletedRows}`
      );
      console.log(JSON.stringify(report, null, 2));
    })
    .catch((err) => {
      logger.error('[ReconcileMemberPermissions] Failed:', { error: err?.message });
      process.exitCode = 1;
    })
    .finally(async () => {
      await pool.end();
    });
}
