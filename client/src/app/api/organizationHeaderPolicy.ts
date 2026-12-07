const API_PREFIX_REGEX = /^\/api\/v\d+(?=\/|$)/i;

function extractNormalizedPathname(url?: string, baseURL?: string): string {
  const raw = (url || '').trim();
  if (!raw) {
    return '';
  }

  let pathname = raw;

  try {
    if (/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(raw)) {
      pathname = new URL(raw).pathname;
    } else if (baseURL && /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(baseURL.trim())) {
      const normalizedBase = baseURL.trim().endsWith('/') ? baseURL.trim() : `${baseURL.trim()}/`;
      const normalizedRelative = raw.startsWith('/') ? raw.slice(1) : raw;
      pathname = new URL(normalizedRelative, normalizedBase).pathname;
    } else {
      pathname = raw.split(/[?#]/)[0] || '';
    }
  } catch {
    pathname = raw.split(/[?#]/)[0] || '';
  }

  if (!pathname.startsWith('/')) {
    pathname = `/${pathname}`;
  }

  // Strip API version prefix (e.g., /api/v1/platform/admin -> /platform/admin)
  pathname = pathname.replace(API_PREFIX_REGEX, '') || '/';

  return pathname;
}

/**
 * Returns true when an outgoing Axios request should carry tenant `x-organization-id`.
 * Global SaaS `/platform/admin/*` endpoints do not depend on tenant organization context
 * and must never attach `x-organization-id`.
 */
export function shouldAttachOrganizationHeader(url?: string, baseURL?: string): boolean {
  const pathname = extractNormalizedPathname(url, baseURL);
  return !(pathname === '/platform/admin' || pathname.startsWith('/platform/admin/'));
}
