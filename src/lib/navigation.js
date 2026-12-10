/**
 * Maps any authenticated application pathname to the active primary workspace.
 * Single source of truth shared between Desktop Sidebar and Mobile Navigation.
 *
 * Primary workspaces:
 * - 'practice'     -> /practice, /practice/*, /score/:scoreId/setup
 * - 'repertoire'   -> /library, /library/*, /score/:scoreId
 * - 'imports'      -> /imports, /imports/:importId
 * - 'performances' -> /performances, /performances/*
 * - null           -> secondary routes (/add-score, /notifications, /settings/*)
 *
 * @param {string} pathname
 * @returns {'practice' | 'repertoire' | 'imports' | 'performances' | null}
 */
export function getActiveWorkspace(pathname = '') {
  if (!pathname) return null;
  if (pathname === '/practice' || pathname.startsWith('/practice/')) return 'practice';
  if (/^\/score\/[^/]+\/setup(?:\/|$)/.test(pathname)) return 'practice';
  if (pathname === '/library' || pathname.startsWith('/library/')) return 'repertoire';
  if (/^\/score\/[^/]+(?:\/|$)/.test(pathname)) return 'repertoire';
  if (pathname === '/imports' || pathname.startsWith('/imports/')) return 'imports';
  if (pathname === '/performances' || pathname.startsWith('/performances/')) return 'performances';
  return null;
}
