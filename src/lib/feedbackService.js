/**
 * Product & Documentation Feedback Service Boundary
 *
 * Feedback is intentionally public and lightweight (no login or reply email required).
 * It handles documentation corrections, typos, product suggestions, and general feedback,
 * strictly separated from Support Tickets (/support/new).
 *
 * Future backend API contract:
 *   GET  /api/feedback/capabilities
 *   POST /api/feedback
 *
 * Security & truthfulness guarantees:
 * - Zero fake localStorage persistence posing as submitted server feedback.
 * - Unconfigured environments fail closed with status `'not_configured'`.
 * - API errors surface cleanly so users never see false confirmation.
 */

export const FEEDBACK_TYPES = /** @type {const} */ ([
  { id: 'doc_correction', label: 'Documentation correction' },
  { id: 'typo', label: 'Typographical error' },
  { id: 'suggestion', label: 'Product suggestion' },
  { id: 'general', label: 'General feedback' },
]);

const VALID_TYPE_IDS = new Set(FEEDBACK_TYPES.map((t) => t.id));
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let customFeedbackAdapter = null;

function readEnvFlag(name) {
  try {
    const env = /** @type {Record<string, any>} */ (import.meta?.env || {});
    const val = env[name];
    return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

export function setFeedbackServiceAdapter(adapter) {
  customFeedbackAdapter = adapter || null;
}

export function getFeedbackCapabilities() {
  if (customFeedbackAdapter && typeof customFeedbackAdapter.getCapabilities === 'function') {
    return customFeedbackAdapter.getCapabilities();
  }
  const apiBase = readEnvFlag('VITE_FEEDBACK_API_BASE');
  return {
    configured: Boolean(apiBase),
    attachmentsSupported: false,
    apiBase,
  };
}

/**
 * Validates public feedback submission fields before transport.
 * Email is optional; when provided, it must be formatted validly.
 * Whitespace-only descriptions are rejected.
 *
 * @param {{ type?: string, description?: string, email?: string }} payload
 */
export function validateFeedbackPayload(payload = {}) {
  const type = typeof payload.type === 'string' ? payload.type.trim() : '';
  const description = typeof payload.description === 'string' ? payload.description.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim() : '';

  if (!VALID_TYPE_IDS.has(/** @type {any} */ (type))) {
    return { valid: false, error: 'Please select a feedback type.' };
  }
  if (!description) {
    return { valid: false, error: 'Please enter feedback details before submitting.' };
  }
  if (email && !EMAIL_PATTERN.test(email)) {
    return { valid: false, error: 'Please enter a valid email address or leave email blank.' };
  }
  return {
    valid: true,
    error: null,
    normalized: { type, description, email: email || null },
  };
}

/**
 * Submits lightweight product or documentation feedback.
 * Fails closed (`not_configured`) when no server feedback endpoint is available.
 *
 * @param {{
 *   type?: string,
 *   description?: string,
 *   email?: string,
 *   sourceUrl?: string | null,
 *   pageTitle?: string | null,
 *   appVersion?: string | null,
 * }} payload
 */
export async function createFeedback(payload = {}) {
  const check = validateFeedbackPayload(payload);
  if (!check.valid || !check.normalized) {
    return {
      ok: false,
      configured: getFeedbackCapabilities().configured,
      status: 'invalid_request',
      error: check.error,
      data: null,
    };
  }

  const record = {
    type: check.normalized.type,
    description: check.normalized.description,
    email: check.normalized.email,
    sourceUrl: typeof payload.sourceUrl === 'string' && payload.sourceUrl.trim()
      ? payload.sourceUrl.trim()
      : null,
    pageTitle: typeof payload.pageTitle === 'string' && payload.pageTitle.trim()
      ? payload.pageTitle.trim()
      : null,
    submittedAt: new Date().toISOString(),
    appVersion: payload.appVersion || 'yueora-web',
  };

  if (customFeedbackAdapter && typeof customFeedbackAdapter.createFeedback === 'function') {
    return customFeedbackAdapter.createFeedback(record);
  }

  const caps = getFeedbackCapabilities();
  if (!caps.configured || !caps.apiBase) {
    return {
      ok: false,
      configured: false,
      status: 'not_configured',
      error: 'Feedback submission backend is not connected in this environment yet. Nothing was sent or stored.',
      data: null,
    };
  }

  const base = caps.apiBase.replace(/\/+$/, '');
  try {
    const res = await fetch(`${base}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (!res.ok) {
      return {
        ok: false,
        configured: true,
        status: 'error',
        error: data?.error || `Feedback service returned HTTP ${res.status}.`,
        data: null,
      };
    }
    return {
      ok: true,
      configured: true,
      status: 'ok',
      error: null,
      data: {
        id: data?.id || null,
        submittedAt: data?.submittedAt || record.submittedAt,
      },
    };
  } catch {
    return {
      ok: false,
      configured: true,
      status: 'error',
      error: 'Unable to reach the feedback service right now. Please try again.',
      data: null,
    };
  }
}
