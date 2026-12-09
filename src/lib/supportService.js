/**
 * Formal Support Ticket Service Boundary
 *
 * Dedicated API boundary for authenticated Customer Support tickets and verified
 * guest account-access recovery requests, cleanly separated from Feedback (/feedback).
 *
 * Prepared server API contract:
 *   GET  /api/support/capabilities
 *   POST /api/support/tickets
 *   GET  /api/support/tickets
 *   GET  /api/support/tickets/:id
 *   POST /api/support/tickets/:id/replies
 *   POST /api/support/attachments
 *   POST /api/support/access-recovery
 *
 * Security & truthfulness guarantees:
 * - Server controls ticket IDs, conversation records, ownership checks, and lifecycle statuses.
 * - Zero fake localStorage persistence posing as a ticket system.
 * - Zero client-side ticket status mutation.
 * - Unconfigured environments fail closed with status `'not_configured'`.
 */

export const TICKET_CATEGORIES = /** @type {const} */ ([
  { id: 'account_access', label: 'Account access' },
  { id: 'login_issues', label: 'Login issues' },
  { id: 'import_failures', label: 'Import failures' },
  { id: 'product_bugs', label: 'Product bugs' },
  { id: 'data_loss', label: 'Data loss' },
  { id: 'subscription_problems', label: 'Subscription problems' },
  { id: 'payment_failures', label: 'Payment failures' },
  { id: 'refund_requests', label: 'Refund requests' },
]);

export const TICKET_STATUSES = {
  submitted: { id: 'submitted', label: 'Submitted', variant: 'secondary' },
  in_progress: { id: 'in_progress', label: 'In Progress', variant: 'default' },
  waiting_for_user: { id: 'waiting_for_user', label: 'Waiting for your reply', variant: 'outline' },
  resolved: { id: 'resolved', label: 'Resolved', variant: 'secondary' },
  closed: { id: 'closed', label: 'Closed', variant: 'outline' },
};

export const SUPPORT_NOTIFICATION_EVENTS = /** @type {const} */ ([
  'ticket_created',
  'support_replied',
  'waiting_for_user',
  'ticket_resolved',
]);

export const MAX_ATTACHMENTS = 3;
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_ATTACHMENT_EXTS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.pdf',
  '.xml',
  '.musicxml',
  '.mxl',
  '.txt',
  '.json',
]);
const VALID_CATEGORY_IDS = new Set(TICKET_CATEGORIES.map((c) => c.id));
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let customSupportAdapter = null;

function readEnvFlag(name) {
  try {
    const env = /** @type {Record<string, any>} */ (import.meta?.env || {});
    const val = env[name];
    return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

export function setSupportServiceAdapter(adapter) {
  customSupportAdapter = adapter || null;
}

export function getSupportCapabilities() {
  if (customSupportAdapter && typeof customSupportAdapter.getCapabilities === 'function') {
    return customSupportAdapter.getCapabilities();
  }
  const apiBase = readEnvFlag('VITE_SUPPORT_API_BASE');
  return {
    configured: Boolean(apiBase),
    attachmentsSupported: Boolean(apiBase),
    emailNotificationsEnabled: Boolean(apiBase),
    guestRecoveryEnabled: Boolean(apiBase),
    apiBase,
  };
}

export function getTicketStatusMeta(status) {
  const key = typeof status === 'string' ? status.trim().toLowerCase() : 'submitted';
  return TICKET_STATUSES[key] || TICKET_STATUSES.submitted;
}

/**
 * Validates file type and size before upload to support attachment storage.
 * @param {{ name?: string, size?: number }} file
 */
export function validateAttachment(file) {
  if (!file || typeof file.name !== 'string') {
    return { valid: false, error: 'Invalid attachment file.' };
  }
  const dotIdx = file.name.lastIndexOf('.');
  const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : '';
  if (!ALLOWED_ATTACHMENT_EXTS.has(ext)) {
    return {
      valid: false,
      error: `${file.name}: unsupported format. Allowed: images, PDF, MusicXML, TXT, or JSON.`,
    };
  }
  if (typeof file.size === 'number' && file.size > MAX_ATTACHMENT_BYTES) {
    return { valid: false, error: `${file.name}: exceeds 10 MB limit.` };
  }
  return { valid: true, error: null };
}

/**
 * Strips any private score/recording fields so support tickets only receive safe metadata.
 * @param {Record<string, any>} [ctx]
 */
export function buildSafeSupportContext(ctx = {}) {
  return {
    userId: ctx.userId || null,
    accountEmail: ctx.accountEmail || null,
    currentPlan: ctx.currentPlan || null,
    appVersion: ctx.appVersion || 'yueora-web',
    currentUrl: ctx.currentUrl || null,
    relatedImportId: ctx.relatedImportId || null,
    relatedScoreId: ctx.relatedScoreId || null,
  };
}

async function callSupportApi(path, options = {}) {
  const caps = getSupportCapabilities();
  if (!caps.configured || !caps.apiBase) {
    return {
      ok: false,
      configured: false,
      status: 'not_configured',
      error: 'Support ticket backend is not connected in this environment yet.',
      data: null,
    };
  }
  const base = caps.apiBase.replace(/\/+$/, '');
  try {
    const res = await fetch(`${base}${path}`, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
    let payload = null;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }
    if (!res.ok) {
      return {
        ok: false,
        configured: true,
        status: res.status === 403 ? 'forbidden' : res.status === 404 ? 'not_found' : 'error',
        error: payload?.error || `Support service returned HTTP ${res.status}.`,
        data: null,
      };
    }
    return {
      ok: true,
      configured: true,
      status: 'ok',
      error: null,
      data: payload,
    };
  } catch {
    return {
      ok: false,
      configured: true,
      status: 'error',
      error: 'Unable to reach support service right now. Please try again.',
      data: null,
    };
  }
}

export async function createTicket(payload = {}) {
  const category = typeof payload.category === 'string' ? payload.category.trim() : '';
  const subject = typeof payload.subject === 'string' ? payload.subject.trim() : '';
  const description = typeof payload.description === 'string' ? payload.description.trim() : '';
  const attachments = Array.isArray(payload.attachments) ? payload.attachments : [];

  if (!VALID_CATEGORY_IDS.has(/** @type {any} */ (category))) {
    return { ok: false, configured: getSupportCapabilities().configured, status: 'invalid_request', error: 'Please choose an issue category.', data: null };
  }
  if (!subject) {
    return { ok: false, configured: getSupportCapabilities().configured, status: 'invalid_request', error: 'Please provide a concise subject.', data: null };
  }
  if (!description) {
    return { ok: false, configured: getSupportCapabilities().configured, status: 'invalid_request', error: 'Please describe the problem you are experiencing.', data: null };
  }
  if (attachments.length > MAX_ATTACHMENTS) {
    return { ok: false, configured: getSupportCapabilities().configured, status: 'invalid_request', error: `You can attach up to ${MAX_ATTACHMENTS} files per request.`, data: null };
  }
  for (const file of attachments) {
    const check = validateAttachment(file);
    if (!check.valid) {
      return { ok: false, configured: getSupportCapabilities().configured, status: 'invalid_request', error: check.error, data: null };
    }
  }

  const requestBody = {
    category,
    subject,
    description,
    attachments: attachments.map((f) => ({ name: f.name, size: f.size || 0, type: f.type || '' })),
    context: buildSafeSupportContext(payload.context),
  };

  if (customSupportAdapter && typeof customSupportAdapter.createTicket === 'function') {
    return customSupportAdapter.createTicket(requestBody);
  }
  const caps = getSupportCapabilities();
  if (!caps.configured) {
    return {
      ok: false,
      configured: false,
      status: 'not_configured',
      error: 'Support ticket backend is not connected in this environment yet. No request ID was created.',
      data: null,
    };
  }
  return callSupportApi('/tickets', { method: 'POST', body: JSON.stringify(requestBody) });
}

export async function listMyTickets({ userId = null, status = 'all' } = {}) {
  if (customSupportAdapter && typeof customSupportAdapter.listMyTickets === 'function') {
    return customSupportAdapter.listMyTickets({ userId, status });
  }
  const caps = getSupportCapabilities();
  if (!caps.configured) {
    return {
      ok: false,
      configured: false,
      status: 'not_configured',
      error: 'Support request history awaits server-side Support Ticket integration.',
      data: { tickets: [] },
    };
  }
  const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
  return callSupportApi(`/tickets${qs}`, { method: 'GET' });
}

export async function getTicket(ticketId, { userId = null } = {}) {
  if (!ticketId || typeof ticketId !== 'string') {
    return { ok: false, configured: getSupportCapabilities().configured, status: 'not_found', error: 'Support request ID is missing.', data: null };
  }
  if (customSupportAdapter && typeof customSupportAdapter.getTicket === 'function') {
    const res = await customSupportAdapter.getTicket(ticketId, { userId });
    if (res?.ok && res.data?.ownerId && userId && res.data.ownerId !== userId) {
      return {
        ok: false,
        configured: true,
        status: 'forbidden',
        error: 'You do not have permission to view this support request.',
        data: null,
      };
    }
    return res;
  }
  const caps = getSupportCapabilities();
  if (!caps.configured) {
    return {
      ok: false,
      configured: false,
      status: 'not_configured',
      error: 'Support request details require connected server-side ticket storage.',
      data: null,
    };
  }
  return callSupportApi(`/tickets/${encodeURIComponent(ticketId)}`, { method: 'GET' });
}

export async function replyTicket(ticketId, { message = '', attachments = [], userId = null } = {}) {
  const trimmed = typeof message === 'string' ? message.trim() : '';
  if (!trimmed) {
    return { ok: false, configured: getSupportCapabilities().configured, status: 'invalid_request', error: 'Please enter a reply before sending.', data: null };
  }
  if (customSupportAdapter && typeof customSupportAdapter.replyTicket === 'function') {
    return customSupportAdapter.replyTicket(ticketId, { message: trimmed, attachments, userId });
  }
  const caps = getSupportCapabilities();
  if (!caps.configured) {
    return {
      ok: false,
      configured: false,
      status: 'not_configured',
      error: 'Ticket replies require connected server-side support integration.',
      data: null,
    };
  }
  return callSupportApi(`/tickets/${encodeURIComponent(ticketId)}/replies`, {
    method: 'POST',
    body: JSON.stringify({ message: trimmed, attachments }),
  });
}

export async function uploadAttachment(file) {
  const check = validateAttachment(file);
  if (!check.valid) {
    return { ok: false, configured: getSupportCapabilities().configured, status: 'invalid_request', error: check.error, data: null };
  }
  if (customSupportAdapter && typeof customSupportAdapter.uploadAttachment === 'function') {
    return customSupportAdapter.uploadAttachment(file);
  }
  const caps = getSupportCapabilities();
  if (!caps.configured) {
    return {
      ok: false,
      configured: false,
      status: 'not_configured',
      error: 'Attachment upload storage is not connected yet.',
      data: null,
    };
  }
  return callSupportApi('/attachments', { method: 'POST', body: JSON.stringify({ name: file.name, size: file.size || 0 }) });
}

export async function submitGuestAccessRequest(payload = {}) {
  const issueType = typeof payload.issueType === 'string' ? payload.issueType.trim() : '';
  const contactEmail = typeof payload.contactEmail === 'string' ? payload.contactEmail.trim() : '';
  const accountIdentifier = typeof payload.accountIdentifier === 'string' ? payload.accountIdentifier.trim() : '';
  const description = typeof payload.description === 'string' ? payload.description.trim() : '';

  if (!issueType) {
    return { ok: false, configured: getSupportCapabilities().configured, status: 'invalid_request', error: 'Please select an account access issue.', data: null };
  }
  if (!EMAIL_PATTERN.test(contactEmail)) {
    return { ok: false, configured: getSupportCapabilities().configured, status: 'invalid_request', error: 'Please enter a valid reachable email address.', data: null };
  }
  if (!description) {
    return { ok: false, configured: getSupportCapabilities().configured, status: 'invalid_request', error: 'Please describe your sign-in issue.', data: null };
  }

  const reqBody = {
    issueType,
    contactEmail,
    accountIdentifier: accountIdentifier || null,
    description,
    submittedAt: new Date().toISOString(),
  };

  if (customSupportAdapter && typeof customSupportAdapter.submitGuestAccessRequest === 'function') {
    return customSupportAdapter.submitGuestAccessRequest(reqBody);
  }
  const caps = getSupportCapabilities();
  if (!caps.configured) {
    return {
      ok: false,
      configured: false,
      status: 'not_configured',
      error: 'Account recovery intake backend is not enabled in this environment yet.',
      data: null,
    };
  }
  return callSupportApi('/access-recovery', { method: 'POST', body: JSON.stringify(reqBody) });
}
