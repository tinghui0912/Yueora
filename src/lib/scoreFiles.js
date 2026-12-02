/**
 * Client-side sheet music file validation and metadata inspection.
 * Operates strictly on real browser File/Blob objects selected by the user.
 */

export const MAX_SCORE_FILE_BYTES = 50 * 1024 * 1024; // 50 MB

export const SOURCE_FILE_RULES = {
  pdf: {
    accept: '.pdf,application/pdf',
    multiple: true,
    extensions: ['pdf'],
    mimePrefixes: ['application/pdf'],
    label: 'PDF (.pdf)',
  },
  images: {
    accept: '.png,.jpg,.jpeg,image/png,image/jpeg',
    multiple: true,
    extensions: ['png', 'jpg', 'jpeg'],
    mimePrefixes: ['image/png', 'image/jpeg'],
    label: 'PNG or JPG (.png, .jpg)',
  },
  camera: {
    accept: '.png,.jpg,.jpeg,image/png,image/jpeg',
    multiple: true,
    extensions: ['png', 'jpg', 'jpeg'],
    mimePrefixes: ['image/png', 'image/jpeg'],
    label: 'Camera photo (.jpg, .png)',
  },
  musicxml: {
    accept: '.musicxml,.xml,.mxl,application/vnd.recordare.musicxml+xml,application/xml,text/xml',
    multiple: false,
    extensions: ['musicxml', 'xml', 'mxl'],
    mimePrefixes: [
      'application/vnd.recordare.musicxml+xml',
      'application/vnd.recordare.musicxml',
      'application/xml',
      'text/xml',
    ],
    label: 'MusicXML (.musicxml, .xml, .mxl)',
  },
};

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 10 ? 1 : 2)} MB`;
}

export function stripFileExtension(filename = '') {
  return filename
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getFileExtension(name = '') {
  const parts = String(name).toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() : '';
}

export function isSupportedScoreFile(file, sourceId = 'pdf') {
  if (!file) return false;
  const rules = SOURCE_FILE_RULES[sourceId] || SOURCE_FILE_RULES.pdf;
  const ext = getFileExtension(file.name);
  const type = String(file.type || '').toLowerCase();
  if (rules.extensions.includes(ext)) return true;
  if (type && rules.mimePrefixes.some((prefix) => type === prefix || type.startsWith(prefix))) {
    return true;
  }
  return false;
}

/**
 * Validates selected File objects against format, size, and existing duplicates.
 * @param {FileList | File[]} rawFiles
 * @param {'pdf' | 'images' | 'camera' | 'musicxml'} sourceId
 * @param {Array<{ name: string, size?: number }>} [existingFiles=[]]
 * @returns {{ accepted: Array<Object>, errors: string[] }}
 */
export function validateSelectedFiles(rawFiles, sourceId = 'pdf', existingFiles = []) {
  const list = Array.from(rawFiles || []);
  const rules = SOURCE_FILE_RULES[sourceId] || SOURCE_FILE_RULES.pdf;
  const accepted = [];
  const errors = [];

  for (const file of list) {
    if (!isSupportedScoreFile(file, sourceId)) {
      errors.push(`"${file.name}" is not a supported ${rules.label} file.`);
      continue;
    }
    if (file.size === 0) {
      errors.push(`"${file.name}" is empty (0 bytes). Please choose a valid file.`);
      continue;
    }
    if (file.size > MAX_SCORE_FILE_BYTES) {
      errors.push(`"${file.name}" exceeds the ${formatFileSize(MAX_SCORE_FILE_BYTES)} limit (${formatFileSize(file.size)}).`);
      continue;
    }

    const isDupExisting = existingFiles.some(
      (f) => f.name === file.name && (f.size === undefined || f.size === file.size)
    );
    const isDupBatch = accepted.some((f) => f.name === file.name && f.size === file.size);
    if (isDupExisting || isDupBatch) {
      errors.push(`"${file.name}" is already in the file list.`);
      continue;
    }

    const isImage = String(file.type || '').startsWith('image/') || ['png', 'jpg', 'jpeg'].includes(getFileExtension(file.name));
    let previewUrl = null;
    try {
      if (isImage && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        previewUrl = URL.createObjectURL(file);
      }
    } catch {
      previewUrl = null;
    }

    accepted.push({
      id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      size: file.size,
      type: file.type || getFileExtension(file.name).toUpperCase(),
      rotated: false,
      previewUrl,
      file,
    });
  }

  return { accepted, errors };
}

/**
 * Inspects plain-text MusicXML/XML files to read real embedded title/composer if present.
 * Returns null fields if binary (.mxl) or tags are absent (never fabricates composer/title).
 * @param {File} file
 */
export async function readMusicXmlMetadata(file) {
  if (!file) return { title: '', composer: '', formatLabel: 'MusicXML', measureCount: null };
  const ext = getFileExtension(file.name);
  const fallbackTitle = stripFileExtension(file.name);
  if (ext === 'mxl' || typeof file.text !== 'function') {
    return {
      title: fallbackTitle,
      composer: '',
      formatLabel: ext === 'mxl' ? 'Compressed MusicXML (.mxl)' : 'MusicXML',
      measureCount: null,
    };
  }

  try {
    const text = await file.text();
    const workTitleMatch = text.match(/<work-title>([^<]+)<\/work-title>/i);
    const movementTitleMatch = text.match(/<movement-title>([^<]+)<\/movement-title>/i);
    const composerMatch =
      text.match(/<creator[^>]*type=["']composer["'][^>]*>([^<]+)<\/creator>/i) ||
      text.match(/<creator[^>]*>([^<]+)<\/creator>/i);
    const measureMatches = text.match(/<measure\b/gi);

    return {
      title: (workTitleMatch?.[1] || movementTitleMatch?.[1] || fallbackTitle).trim(),
      composer: (composerMatch?.[1] || '').trim(),
      formatLabel: 'MusicXML (local XML check)',
      measureCount: measureMatches ? measureMatches.length : null,
    };
  } catch {
    return {
      title: fallbackTitle,
      composer: '',
      formatLabel: 'MusicXML',
      measureCount: null,
    };
  }
}
