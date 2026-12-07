import type { ApiFieldError } from '../types/common';

export interface ExtractedApiError {
  statusCode: number | null;
  code: string | null;
  message: string;
  details: ApiFieldError[];
  fieldErrors: Record<string, string>;
  isNetworkError: boolean;
}

interface AxiosLikeError {
  message?: unknown;
  code?: unknown;
  request?: unknown;
  response?: {
    status?: unknown;
    data?: {
      message?: unknown;
      code?: unknown;
      error?: {
        code?: unknown;
        message?: unknown;
        details?: unknown;
      };
      errors?: unknown;
    };
  };
}

function normalizeDetails(rawDetails: unknown): ApiFieldError[] {
  if (!Array.isArray(rawDetails)) {
    return [];
  }

  return rawDetails
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      field: typeof item.field === 'string' && item.field.trim() ? item.field.trim() : undefined,
      message:
        typeof item.message === 'string' && item.message.trim()
          ? item.message.trim()
          : 'Invalid value',
      code: typeof item.code === 'string' && item.code.trim() ? item.code.trim() : undefined,
    }));
}

export function extractApiError(
  error: unknown,
  fallbackMessage = 'An unexpected error occurred'
): ExtractedApiError {
  if (!error || typeof error !== 'object') {
    return {
      statusCode: null,
      code: null,
      message: typeof error === 'string' && error.trim() ? error.trim() : fallbackMessage,
      details: [],
      fieldErrors: {},
      isNetworkError: false,
    };
  }

  const errObj = error as AxiosLikeError;
  const response = errObj.response;
  const data = response?.data;

  const statusCode =
    typeof response?.status === 'number' && Number.isFinite(response.status)
      ? response.status
      : null;

  const code =
    typeof data?.error?.code === 'string' && data.error.code.trim()
      ? data.error.code.trim()
      : typeof data?.code === 'string' && data.code.trim()
      ? data.code.trim()
      : typeof errObj.code === 'string' && errObj.code.trim()
      ? errObj.code.trim()
      : null;

  const detailsFromError = normalizeDetails(data?.error?.details);
  const details =
    detailsFromError.length > 0 ? detailsFromError : normalizeDetails(data?.errors);

  const fieldErrors: Record<string, string> = {};
  for (const detail of details) {
    if (detail.field && !fieldErrors[detail.field]) {
      fieldErrors[detail.field] = detail.message;
    }
  }

  const isNetworkError =
    statusCode === null &&
    (Boolean(errObj.request) ||
      code === 'ERR_NETWORK' ||
      code === 'ECONNABORTED' ||
      code === 'ETIMEDOUT');

  let message = fallbackMessage;
  if (typeof data?.error?.message === 'string' && data.error.message.trim()) {
    message = data.error.message.trim();
  } else if (typeof data?.message === 'string' && data.message.trim()) {
    message = data.message.trim();
  } else if (isNetworkError) {
    message = 'Network error: unable to reach the server. Please check your connection.';
  } else if (typeof errObj.message === 'string' && errObj.message.trim()) {
    message = errObj.message.trim();
  }

  return {
    statusCode,
    code,
    message,
    details,
    fieldErrors,
    isNetworkError,
  };
}

export type DashboardApiErrorKind =
  | 'unauthenticated'
  | 'forbidden'
  | 'server'
  | 'network'
  | 'unknown';

export interface ClassifiedDashboardError {
  kind: DashboardApiErrorKind;
  statusCode: number | null;
  userMessage: string;
  shortLabel: string;
  canRetry: boolean;
}

/**
 * Classifies dashboard API errors into safe user-facing categories without exposing raw server diagnostics.
 */
export function classifyDashboardApiError(
  error: unknown,
  fallbackMessage = 'Unable to load dashboard data. Please try again.'
): ClassifiedDashboardError {
  const extracted = extractApiError(error, fallbackMessage);

  if (extracted.statusCode === 401) {
    return {
      kind: 'unauthenticated',
      statusCode: 401,
      userMessage: 'Your session is unauthenticated or expired. Please sign in again.',
      shortLabel: 'Sign in required',
      canRetry: false,
    };
  }

  if (extracted.statusCode === 403 || extracted.code === 'FORBIDDEN') {
    return {
      kind: 'forbidden',
      statusCode: 403,
      userMessage: 'Access denied or restricted by workspace permissions or subscription.',
      shortLabel: 'Restricted',
      canRetry: false,
    };
  }

  if (extracted.isNetworkError) {
    return {
      kind: 'network',
      statusCode: null,
      userMessage: 'Network error while reaching the server. Check your connection and retry.',
      shortLabel: 'Network error',
      canRetry: true,
    };
  }

  if (extracted.statusCode !== null && extracted.statusCode >= 500) {
    return {
      kind: 'server',
      statusCode: extracted.statusCode,
      userMessage: 'A server error occurred while loading metrics. Please retry shortly.',
      shortLabel: 'Unavailable',
      canRetry: true,
    };
  }

  return {
    kind: 'unknown',
    statusCode: extracted.statusCode,
    userMessage: fallbackMessage,
    shortLabel: 'Unavailable',
    canRetry: true,
  };
}
