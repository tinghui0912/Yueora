/**
 * Client-side durable Blob/File asset storage for user-imported score sources
 * (PDF files, PNG/JPG images, camera captures).
 *
 * Keeps an in-memory Blob + objectURL cache for immediate rendering alongside
 * IndexedDB persistence (`yueora-source-assets`) so real uploaded PDFs and
 * images survive page reloads without exceeding localStorage limits.
 */

const DB_NAME = 'yueora-source-assets';
const STORE_NAME = 'assets';
const DB_VERSION = 1;

const memoryBlobs = new Map();
const objectUrlCache = new Map();

function openAssetDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Save a real File or Blob under a stable assetId.
 * Synchronous in-memory registration runs immediately; IndexedDB persistence runs alongside.
 *
 * @param {string} assetId
 * @param {Blob} blob
 */
export async function saveSourceAsset(assetId, blob) {
  if (!assetId || !(blob instanceof Blob)) {
    return { ok: false, error: 'Missing assetId or invalid file blob.' };
  }
  memoryBlobs.set(assetId, blob);

  const prevUrl = objectUrlCache.get(assetId);
  if (prevUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(prevUrl);
    objectUrlCache.delete(assetId);
  }

  const db = await openAssetDb();
  if (!db) {
    return { ok: true, idb: false, assetId };
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put({
        id: assetId,
        blob,
        name: /** @type {any} */ (blob).name || assetId,
        type: blob.type || '',
        size: blob.size,
        savedAt: Date.now(),
      });
      tx.oncomplete = () => resolve({ ok: true, idb: true, assetId });
      tx.onerror = () => resolve({ ok: true, idb: false, assetId });
    } catch {
      resolve({ ok: true, idb: false, assetId });
    }
  });
}

/**
 * Read a persisted Blob from memory cache or IndexedDB.
 * @param {string} assetId
 * @returns {Promise<Blob | null>}
 */
export async function getSourceAssetBlob(assetId) {
  if (!assetId) return null;
  if (memoryBlobs.has(assetId)) {
    return memoryBlobs.get(assetId) || null;
  }

  const db = await openAssetDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(assetId);
      req.onsuccess = () => {
        const record = req.result;
        if (record?.blob instanceof Blob) {
          memoryBlobs.set(assetId, record.blob);
          resolve(record.blob);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Resolves a browser object URL (`blob:...`) for a persisted assetId.
 * Returns null if the asset does not exist or URL APIs are unavailable.
 *
 * @param {string} assetId
 * @returns {Promise<{ url: string, mimeType: string } | null>}
 */
export async function resolveSourceAssetUrl(assetId) {
  if (!assetId || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return null;
  }
  const blob = await getSourceAssetBlob(assetId);
  if (!blob) return null;

  let url = objectUrlCache.get(assetId);
  if (!url) {
    url = URL.createObjectURL(blob);
    objectUrlCache.set(assetId, url);
  }
  return { url, mimeType: blob.type || '' };
}

export async function deleteSourceAsset(assetId) {
  if (!assetId) return;
  memoryBlobs.delete(assetId);
  const prevUrl = objectUrlCache.get(assetId);
  if (prevUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(prevUrl);
    objectUrlCache.delete(assetId);
  }
  const db = await openAssetDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(assetId);
  } catch {
    // ignore cleanup failures
  }
}
