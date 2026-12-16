/**
 * Strict Original Source resolution for Yueora Score Editor & Recognition Review.
 * Never claims an original source exists from `importId` or a bare label (`PDF`/`Photo`);
 * requires a real readable asset reference (`assetId`, `url`, `dataUrl`, `fileUrl`, or `src`).
 */

function isPdfMimeOrName(mimeType = '', name = '') {
  const mime = String(mimeType || '').toLowerCase();
  const fileName = String(name || '').toLowerCase();
  return mime.includes('pdf') || fileName.endsWith('.pdf');
}

function isImageMimeOrName(mimeType = '', name = '') {
  const mime = String(mimeType || '').toLowerCase();
  const fileName = String(name || '').toLowerCase();
  return mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(fileName);
}

function normalizeCandidateEntry(entry, idx = 0) {
  if (!entry) return null;
  if (typeof entry === 'string') {
    const trimmed = entry.trim();
    if (!trimmed) return null;
    const isPdf = isPdfMimeOrName('', trimmed);
    return {
      id: `orig-${idx}`,
      name: trimmed.split('/').pop() || `Original page ${idx + 1}`,
      mimeType: isPdf ? 'application/pdf' : 'image/png',
      kind: isPdf ? 'pdf' : 'image',
      url: trimmed,
      assetId: null,
      rotated: false,
      size: null,
    };
  }

  if (typeof entry !== 'object') return null;
  const directUrl = entry.url || entry.dataUrl || entry.fileUrl || entry.src || null;
  const assetId = entry.assetId || null;
  if (!directUrl && !assetId) return null;

  const mimeType = entry.mimeType || entry.type || '';
  const name = entry.name || `Page ${idx + 1}`;
  const isPdf = entry.kind === 'pdf' || isPdfMimeOrName(mimeType, name) || isPdfMimeOrName('', directUrl);
  const isImage = entry.kind === 'image' || isImageMimeOrName(mimeType, name);
  if (!isPdf && !isImage && !assetId && !directUrl) return null;

  return {
    id: entry.id || assetId || `orig-${idx}`,
    name,
    mimeType: mimeType || (isPdf ? 'application/pdf' : 'image/png'),
    kind: isPdf ? 'pdf' : 'image',
    url: directUrl,
    assetId,
    rotated: Boolean(entry.rotated),
    size: entry.size ?? null,
  };
}

/**
 * Resolves actual readable original files for a Score / Import pair.
 *
 * @param {object} params
 * @param {any} [params.score]
 * @param {any} [params.importRecord]
 * @returns {{
 *   hasOriginalSource: boolean,
 *   entries: Array<{ id: string, name: string, mimeType: string, kind: 'pdf'|'image', url: string|null, assetId: string|null, rotated: boolean, size: number|null }>,
 *   totalEntries: number,
 *   sourceKind: 'none'|'pdf'|'image'|'mixed'
 * }}
 */
export function resolveOriginalSource({ score = null, importRecord = null } = {}) {
  const candidates = [];

  if (score?.originalSource) {
    if (Array.isArray(score.originalSource)) {
      candidates.push(...score.originalSource);
    } else {
      candidates.push(score.originalSource);
    }
  }

  if (Array.isArray(importRecord?.sourceFiles) && importRecord.sourceFiles.length > 0) {
    candidates.push(...importRecord.sourceFiles);
  } else if (Array.isArray(score?.sourceFiles) && score.sourceFiles.length > 0) {
    candidates.push(...score.sourceFiles);
  }

  const entries = [];
  const seen = new Set();
  candidates.forEach((cand, idx) => {
    const normalized = normalizeCandidateEntry(cand, idx);
    if (!normalized) return;
    const dedupKey = normalized.assetId || normalized.url || normalized.id;
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);
    entries.push(normalized);
  });

  if (entries.length === 0) {
    return {
      hasOriginalSource: false,
      entries: [],
      totalEntries: 0,
      sourceKind: 'none',
    };
  }

  const kinds = new Set(entries.map((e) => e.kind));
  const sourceKind = kinds.size > 1 ? 'mixed' : entries[0].kind;

  return {
    hasOriginalSource: true,
    entries,
    totalEntries: entries.length,
    sourceKind,
  };
}
