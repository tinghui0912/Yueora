/**
 * Score File Name (document identity) helpers.
 *
 * File Name is the name the user manages in Yueora (Editor Header, Library, Score Detail).
 * It is intentionally independent from `doc.metadata.title`, which is the title printed
 * on the score itself. Renaming one never updates the other.
 */

export const SCORE_FILE_NAME_MAX_LENGTH = 120;

// Characters that are unsafe in file names across common platforms, plus control characters.
const ILLEGAL_FILE_NAME_CHARS = /[\\/:*?"<>|\u0000-\u001f]/;

/**
 * @param {unknown} rawValue
 * @returns {{ ok: boolean, value?: string, error?: string }}
 */
export function validateScoreFileName(rawValue) {
  const value = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (!value) {
    return { ok: false, error: 'File name cannot be empty.' };
  }
  if (value.length > SCORE_FILE_NAME_MAX_LENGTH) {
    return { ok: false, error: `File name must be ${SCORE_FILE_NAME_MAX_LENGTH} characters or fewer.` };
  }
  if (ILLEGAL_FILE_NAME_CHARS.test(value)) {
    return { ok: false, error: 'File name cannot contain \\ / : * ? " < > | characters.' };
  }
  return { ok: true, value };
}

/**
 * Resolve the initial File Name for an editor session.
 * Priority: saved editor document fileName -> existing score name (score.title) -> one-time
 * fallback to metadata title (legacy data). The returned string is a copy, never a shared reference.
 *
 * @param {{ storedFileName?: unknown, scoreName?: unknown, metadataTitle?: unknown }} sources
 * @returns {string}
 */
export function resolveInitialFileName({ storedFileName, scoreName, metadataTitle } = {}) {
  for (const candidate of [storedFileName, scoreName, metadataTitle]) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim().slice(0, SCORE_FILE_NAME_MAX_LENGTH);
    }
  }
  return 'Untitled Score';
}
