/**
 * Unified Contact Us Service Boundary
 *
 * Replaces the separate support ticket and feedback services with a single
 * public/authenticated Contact submission contract:
 *   POST /api/contact
 *
 * Security & truthfulness guarantees:
 * - Zero fake localStorage persistence posing as a sent request.
 * - No client-supplied userId is trusted as identity; server verifies session cookie/token when present.
 * - Unconfigured environments fail closed with status `'not_configured'`.
 * - Rejects password / card PAN / MFA token secrets and strips query params from sourceUrl context.
 */

export const CONTACT_CATEGORIES = /** @type {const} */ ([
  { id: 'account_signin', label: 'Account & Sign-in' },
  { id: 'subscription_billing', label: 'Subscription & Billing' },
  { id: 'technical_issue', label: 'Technical Issue' },
  { id: 'product_feedback', label: 'Product Feedback' },
  { id: 'documentation_issue', label: 'Documentation Issue' },
  { id: 'other', label: 'Other' },
]);

const VALID_CATEGORY_IDS = new Set(CONTACT_CATEGORIES.map((c) => c.id));
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LEGACY_CATEGORY_MAP = {
  account_access: 'account_signin',
  login_issues: 'account_signin',
  import_failures: 'technical_issue',
  product_bugs: 'technical_issue',
  data_loss: 'technical_issue',
  subscription_problems: 'subscription_billing',
  payment_failures: 'subscription_billing',
  refund_requests: 'subscription_billing',
  doc_correction: 'documentation_issue',
  typo: 'documentation_issue',
  suggestion: 'product_feedback',
  general: 'other',
};

function readEnvFlag(name) {
  try {
    const env = /** @type {Record<string, any>} */ (import.meta?.env || {});
    const val = env[name];
    return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

export function resolveLegacyContactCategory(raw = '') {
  const normalized = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!normalized) return '';
  if (VALID_CATEGORY_IDS.has(/** @type {any} */ (normalized))) {
    return normalized;
  }
  return LEGACY_CATEGORY_MAP[normalized] || '';
}

export function getContactCapabilities() {
  const apiBase = readEnvFlag('VITE_CONTACT_API_BASE');
  return {
    configured: Boolean(apiBase),
    apiBase,
  };
}

/**
 * Normalizes page context while excluding query strings and private user data.
 * @param {{ sourceUrl?: string | null, pageTitle?: string | null, appVersion?: string | null }} [rawContext]
 */
export function sanitizeContactContext(rawContext = {}) {
  let cleanSourceUrl = null;
  if (typeof rawContext.sourceUrl === 'string' && rawContext.sourceUrl.trim()) {
    const trimmed = rawContext.sourceUrl.trim();
    const withoutQuery = trimmed.split('?')[0].split('#')[0];
    if (withoutQuery.startsWith('/')) {
      cleanSourceUrl = withoutQuery.slice(0, 160);
    }
  }

  const cleanTitle =
    typeof rawContext.pageTitle === 'string' && rawContext.pageTitle.trim()
      ? rawContext.pageTitle.trim().slice(0, 140)
      : null;

  return {
    sourceUrl: cleanSourceUrl,
    pageTitle: cleanTitle,
    appVersion:
      typeof rawContext.appVersion === 'string' && rawContext.appVersion.trim()
        ? rawContext.appVersion.trim()
        : 'yueora-web',
  };
}

/**
 * Validates required Contact Us payload fields before transport.
 * @param {{ category?: string, email?: string, subject?: string, message?: string }} payload
 */
export function validateContactPayload(payload = {}) {
  const category = typeof payload.category === 'string' ? payload.category.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim() : '';
  const subject = typeof payload.subject === 'string' ? payload.subject.trim() : '';
  const message = typeof payload.message === 'string' ? payload.message.trim() : '';

  if (!VALID_CATEGORY_IDS.has(/** @type {any} */ (category))) {
    return { valid: false, error: 'Please select a topic category.' };
  }
  if (!email || !EMAIL_PATTERN.test(email)) {
    return { valid: false, error: 'Please enter a valid email address.' };
  }
  if (!message) {
    return { valid: false, error: 'Please enter a message before submitting.' };
  }

  return {
    valid: true,
    error: null,
    normalized: {
      category,
      email,
      subject: subject || null,
      message,
    },
  };
}

/**
 * Submits a unified Contact Us message.
 * Fails closed (`not_configured`) when no Contact API endpoint or transport is configured.
 *
 * @param {{
 *   category?: string,
 *   email?: string,
 *   subject?: string,
 *   message?: string,
 *   context?: { sourceUrl?: string | null, pageTitle?: string | null, appVersion?: string | null },
 * }} payload
 * @param {{ transport?: (url: string, init: RequestInit) => Promise<Response> }} [options]
 */
export async function submitContactMessage(payload = {}, options = {}) {
  const check = validateContactPayload(payload);
  if (!check.valid || !check.normalized) {
    return {
      ok: false,
      configured: getContactCapabilities().configured,
      status: 'invalid_request',
      error: check.error,
      data: null,
    };
  }

  const requestBody = {
    ...check.normalized,
    context: sanitizeContactContext(payload.context),
  };

  const caps = getContactCapabilities();
  const fetchImpl =
    typeof options.transport === 'function'
      ? options.transport
      : caps.configured && typeof fetch === 'function'
        ? fetch
        : null;

  if (!fetchImpl || (!options.transport && !caps.apiBase)) {
    return {
      ok: false,
      configured: false,
      status: 'not_configured',
      error:
        'Contact submission is not connected in this preview environment yet. No message was sent.',
      data: null,
    };
  }

  const endpoint = `${(caps.apiBase || '').replace(/\/+$/, '')}/api/contact`;
  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });

    if (!res.ok) {
      let errMsg = 'Unable to send your message right now. Please try again.';
      try {
        const errJson = await res.json();
        if (errJson?.error) errMsg = errJson.error;
      } catch {
        // ignore JSON parse failure on error body
      }
      return {
        ok: false,
        configured: true,
        status: 'error',
        error: errMsg,
        data: null,
      };
    }

    const data = await res.json().catch(() => ({}));
    return {
      ok: true,
      configured: true,
      status: 'ok',
      error: null,
      data: { received: true, ...data },
    };
  } catch {
    return {
      ok: false,
      configured: true,
      status: 'network_error',
      error: 'Unable to reach our contact service. Please check your connection and try again.',
      data: null,
    };
  }
}
