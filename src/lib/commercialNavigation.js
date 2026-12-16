const DEFAULT_COMMERCIAL_RETURN_TO = '/practice';

const DISALLOWED_RETURN_PREFIXES = [
  '/plans',
  '/payment',
  '/checkout',
  '/settings/plan',
];

/**
 * Formats the caller's current React Router location into an internal path string
 * preserving query parameters and hash fragments.
 *
 * @param {{ pathname?: string; search?: string; hash?: string } | null | undefined} location
 * @returns {string}
 */
export function getCurrentInternalLocation(location) {
  if (!location || typeof location.pathname !== 'string' || !location.pathname.trim()) {
    return DEFAULT_COMMERCIAL_RETURN_TO;
  }
  return `${location.pathname}${location.search || ''}${location.hash || ''}`;
}

/**
 * Validates and normalizes `location.state.returnTo` for CommercialFlowShell.
 * Only permits same-origin relative app paths outside the commercial flow loop.
 *
 * @param {unknown} value
 * @param {string} [fallback='/practice']
 * @returns {string}
 */
export function getSafeCommercialReturnTo(value, fallback = DEFAULT_COMMERCIAL_RETURN_TO) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;

  // Reject control characters, backslashes, protocol-relative //, and scheme tricks
  if (
    /[\u0000-\u001F\u007F]/.test(trimmed) ||
    trimmed.includes('\\') ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    /^\/[a-z][a-z0-9+.-]*:/i.test(trimmed) ||
    /%2f|%5c/i.test(trimmed.slice(0, 8))
  ) {
    return fallback;
  }

  let parsed;
  try {
    parsed = new URL(trimmed, 'https://yueora.local');
  } catch {
    return fallback;
  }

  if (parsed.origin !== 'https://yueora.local') {
    return fallback;
  }

  const normalizedPath = parsed.pathname.toLowerCase();
  const isCommercialLoop = DISALLOWED_RETURN_PREFIXES.some(
    (prefix) => normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`)
  );
  if (isCommercialLoop) {
    return fallback;
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}
