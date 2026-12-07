import type {
  GlobalAuditLogItemDto,
  GlobalAuditTargetType,
  ListGlobalAuditLogsQuery,
} from '../types/platformAdmin.types';

export const AUDIT_LOG_PAGE_SIZES = [20, 50, 100] as const;
export const DEFAULT_AUDIT_LOG_PAGE_SIZE = 20;
export const MAX_AUDIT_ACTION_LENGTH = 120;
export const DEFAULT_AUDIT_JSON_PREVIEW_LIMIT = 8000;

export const GLOBAL_AUDIT_TARGET_TYPES: readonly GlobalAuditTargetType[] = [
  'ORGANIZATION',
  'PLAN',
  'SUBSCRIPTION',
  'ENTITLEMENT',
] as const;

export const KNOWN_GLOBAL_AUDIT_ACTIONS: readonly string[] = [
  'ORGANIZATION_SUSPENDED',
  'ORGANIZATION_REACTIVATED',
  'PLAN_CREATED',
  'PLAN_UPDATED',
  'PLAN_ACTIVATED',
  'PLAN_DEACTIVATED',
  'SUBSCRIPTION_ASSIGNED',
  'SUBSCRIPTION_RENEWED',
  'SUBSCRIPTION_CANCELLED',
  'SUBSCRIPTION_CANCELLATION_SCHEDULED',
  'SUBSCRIPTION_SUSPENDED',
  'SUBSCRIPTION_RESTORED',
  'ENTITLEMENT_OVERRIDE_UPDATED',
  'ENTITLEMENT_REVERTED_TO_PLAN',
] as const;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface AuditLogFilterDraft {
  targetType: string;
  action: string;
  targetOrganizationId: string;
  actorUserId: string;
  fromDate: string;
  toDate: string;
}

export type AuditLogFilterValidationResult =
  | {
      ok: true;
      filters: Omit<ListGlobalAuditLogsQuery, 'page' | 'limit'>;
    }
  | {
      ok: false;
      message: string;
      fieldErrors: Partial<Record<keyof AuditLogFilterDraft, string>>;
    };

export interface FormattedAuditJsonResult {
  text: string;
  fullText: string;
  isNull: boolean;
  isTruncated: boolean;
  totalLength: number;
}

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export function toUtcDateStartIso(
  rawDate: string
): { ok: true; value: string } | { ok: false; error: string } {
  return parseUtcCalendarDate(rawDate, 'start');
}

export function toUtcDateEndIso(
  rawDate: string
): { ok: true; value: string } | { ok: false; error: string } {
  return parseUtcCalendarDate(rawDate, 'end');
}

function parseUtcCalendarDate(
  rawDate: string,
  boundary: 'start' | 'end'
): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = (rawDate || '').trim();
  const match = DATE_ONLY_REGEX.exec(trimmed);
  if (!match) {
    return { ok: false, error: 'Date must use YYYY-MM-DD format.' };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const utcCheck = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (
    Number.isNaN(utcCheck.getTime()) ||
    utcCheck.getUTCFullYear() !== year ||
    utcCheck.getUTCMonth() !== month - 1 ||
    utcCheck.getUTCDate() !== day
  ) {
    return { ok: false, error: `"${trimmed}" is not a valid calendar date.` };
  }

  const suffix = boundary === 'start' ? 'T00:00:00.000Z' : 'T23:59:59.999Z';
  return { ok: true, value: `${trimmed}${suffix}` };
}

export function validateAndBuildAuditLogsFilter(
  draft: AuditLogFilterDraft
): AuditLogFilterValidationResult {
  const fieldErrors: Partial<Record<keyof AuditLogFilterDraft, string>> = {};
  const filters: Omit<ListGlobalAuditLogsQuery, 'page' | 'limit'> = {};

  const targetType = draft.targetType.trim();
  if (targetType) {
    if (!GLOBAL_AUDIT_TARGET_TYPES.includes(targetType as GlobalAuditTargetType)) {
      fieldErrors.targetType = 'Unsupported target type selected.';
    } else {
      filters.targetType = targetType as GlobalAuditTargetType;
    }
  }

  const action = draft.action.trim();
  if (action) {
    if (action.length > MAX_AUDIT_ACTION_LENGTH) {
      fieldErrors.action = `Action cannot exceed ${MAX_AUDIT_ACTION_LENGTH} characters.`;
    } else {
      filters.action = action;
    }
  }

  const targetOrganizationId = draft.targetOrganizationId.trim();
  if (targetOrganizationId) {
    if (!isValidUuid(targetOrganizationId)) {
      fieldErrors.targetOrganizationId = 'Organization ID must be a valid UUID.';
    } else {
      filters.targetOrganizationId = targetOrganizationId;
    }
  }

  const actorUserId = draft.actorUserId.trim();
  if (actorUserId) {
    if (!isValidUuid(actorUserId)) {
      fieldErrors.actorUserId = 'Actor User ID must be a valid UUID.';
    } else {
      filters.actorUserId = actorUserId;
    }
  }

  let parsedFromIso: string | undefined;
  const fromDate = draft.fromDate.trim();
  if (fromDate) {
    const res = toUtcDateStartIso(fromDate);
    if (!res.ok) {
      fieldErrors.fromDate = res.error;
    } else {
      parsedFromIso = res.value;
      filters.from = res.value;
    }
  }

  let parsedToIso: string | undefined;
  const toDate = draft.toDate.trim();
  if (toDate) {
    const res = toUtcDateEndIso(toDate);
    if (!res.ok) {
      fieldErrors.toDate = res.error;
    } else {
      parsedToIso = res.value;
      filters.to = res.value;
    }
  }

  if (parsedFromIso && parsedToIso) {
    if (new Date(parsedFromIso).getTime() > new Date(parsedToIso).getTime()) {
      fieldErrors.fromDate = 'From date must not be later than To date.';
    }
  }

  const errorKeys = Object.keys(fieldErrors) as Array<keyof AuditLogFilterDraft>;
  if (errorKeys.length > 0) {
    return {
      ok: false,
      message: fieldErrors[errorKeys[0]] || 'Invalid audit log filter values.',
      fieldErrors,
    };
  }

  return { ok: true, filters };
}

export function buildAuditLogsQueryParams(
  query: ListGlobalAuditLogsQuery = {}
): Record<string, string | number> {
  const rawPage = Number(query.page ?? 1);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.trunc(rawPage) : 1;

  const rawLimit = Number(query.limit ?? DEFAULT_AUDIT_LOG_PAGE_SIZE);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(100, Math.max(1, Math.trunc(rawLimit)))
    : DEFAULT_AUDIT_LOG_PAGE_SIZE;

  const params: Record<string, string | number> = {
    page,
    limit,
  };

  if (query.targetType) {
    params.targetType = query.targetType;
  }

  const targetOrg = query.targetOrganizationId?.trim();
  if (targetOrg) {
    params.targetOrganizationId = targetOrg;
  }

  const actorId = query.actorUserId?.trim();
  if (actorId) {
    params.actorUserId = actorId;
  }

  const action = query.action?.trim();
  if (action) {
    params.action = action;
  }

  const from = query.from?.trim();
  if (from) {
    params.from = from;
  }

  const to = query.to?.trim();
  if (to) {
    params.to = to;
  }

  return params;
}

export function formatAuditActorPrimary(
  log: Pick<GlobalAuditLogItemDto, 'actorEmailSnapshot' | 'actorUserId'>
): string {
  const email = log.actorEmailSnapshot?.trim();
  if (email) {
    return email;
  }
  const userId = log.actorUserId?.trim();
  if (userId) {
    return userId;
  }
  return 'System / Deleted User';
}

export function formatAuditJsonPreview(
  value: Record<string, unknown> | null | undefined,
  options: { maxChars?: number; expanded?: boolean } = {}
): FormattedAuditJsonResult {
  if (value === null || value === undefined) {
    return {
      text: 'null',
      fullText: 'null',
      isNull: true,
      isTruncated: false,
      totalLength: 4,
    };
  }

  const maxChars = options.maxChars ?? DEFAULT_AUDIT_JSON_PREVIEW_LIMIT;
  let fullText: string;
  try {
    fullText = JSON.stringify(value, null, 2) ?? 'null';
  } catch {
    fullText = '[Unserializable JSON payload]';
  }

  if (!options.expanded && fullText.length > maxChars) {
    return {
      text: `${fullText.slice(0, maxChars)}\n... (truncated preview; ${fullText.length} characters total)`,
      fullText,
      isNull: false,
      isTruncated: true,
      totalLength: fullText.length,
    };
  }

  return {
    text: fullText,
    fullText,
    isNull: false,
    isTruncated: false,
    totalLength: fullText.length,
  };
}
