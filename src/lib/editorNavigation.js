/**
 * Safe internal return-navigation resolution for Yueora Score Editor.
 * Ensures Save / Back returns cleanly to `/review/:importId?issue=...` when launched from
 * Recognition Review, or `/score/:scoreId` when launched from Score Detail, while blocking
 * external open redirects or self-referential `/edit` loops.
 */

const BLOCKED_SCHEME_PATTERN = /^[a-zA-Z][a-zA-Z\d+\-.]*:/;

/**
 * Validates that a candidate return path is strictly an internal application path.
 * Rejects protocol URLs, protocol-relative URLs (`//...`), and editor self-loops.
 *
 * @param {string | null | undefined} candidate
 * @returns {string | null}
 */
export function sanitizeInternalReturnPath(candidate) {
  if (!candidate || typeof candidate !== 'string') return null;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith('/')) return null;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return null;
  if (BLOCKED_SCHEME_PATTERN.test(trimmed)) return null;
  const pathOnly = trimmed.split(/[?#]/)[0];
  if (pathOnly.endsWith('/edit')) return null;
  return trimmed;
}

/**
 * Resolves the post-Save / Back navigation destination inside Yueora.
 *
 * @param {object} params
 * @param {string | null | undefined} [params.stateReturnTo]
 * @param {string | null | undefined} [params.queryReturnTo]
 * @param {string | null | undefined} [params.importId]
 * @param {string | null | undefined} [params.activeIssueId]
 * @param {string | null | undefined} [params.scoreId]
 * @returns {string}
 */
export function resolveEditorReturnTarget({
  stateReturnTo = null,
  queryReturnTo = null,
  importId = null,
  activeIssueId = null,
  scoreId = null,
} = {}) {
  const safeState = sanitizeInternalReturnPath(stateReturnTo);
  const safeQuery = sanitizeInternalReturnPath(queryReturnTo);
  let target = safeState || safeQuery || null;

  if (!target && importId) {
    target = `/review/${encodeURIComponent(importId)}`;
  }

  if (target && target.startsWith('/review/') && activeIssueId) {
    const [pathname, rawSearch = ''] = target.split('?');
    const params = new URLSearchParams(rawSearch);
    if (!params.get('issue')) {
      params.set('issue', activeIssueId);
    }
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  }

  if (target) return target;
  if (scoreId) return `/score/${encodeURIComponent(scoreId)}`;
  return '/library';
}
