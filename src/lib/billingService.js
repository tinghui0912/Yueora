import { INTERVALS } from './commercial.js';

/**
 * Stripe Billing Service Boundary (Frontend Integration Layer)
 *
 * Prepared API contract matching future server-side Stripe Billing integration:
 *   GET  /api/billing/overview
 *   POST /api/billing/checkout-session
 *   POST /api/billing/portal-session
 *   GET  /api/billing/invoices
 *   POST /api/billing/subscription-change
 *
 * Security & correctness guarantees:
 * - Zero Stripe secret keys, webhook secrets, or card PAN/CVC collection on client.
 * - Unconfigured environments fail closed with structured `not_configured` status
 *   instead of simulating payment success or fabricating card/invoice records.
 * - Custom adapter injection is intended strictly for authenticated backend clients
 *   or automated verification harnesses.
 */

let customBillingAdapter = null;

function readEnvFlag(name) {
  try {
    const env = /** @type {Record<string, any>} */ (import.meta?.env || {});
    const val = env[name];
    return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

export function getBillingCapabilities() {
  if (customBillingAdapter && typeof customBillingAdapter.getCapabilities === 'function') {
    return customBillingAdapter.getCapabilities();
  }
  const publishableKey = readEnvFlag('VITE_STRIPE_PUBLISHABLE_KEY');
  const apiBase = readEnvFlag('VITE_BILLING_API_BASE');
  const stripeEnabled = Boolean(publishableKey && apiBase);
  return {
    provider: 'stripe',
    configured: stripeEnabled,
    stripeEnabled,
    customerPortalEnabled: stripeEnabled,
    apiBase,
  };
}

/**
 * Registers an optional billing transport adapter (e.g., authenticated backend transport or unit test double).
 * Passing null restores default unconfigured fail-closed behavior.
 *
 * @param {Record<string, any> | null} adapter
 */
export function setBillingServiceAdapter(adapter) {
  customBillingAdapter = adapter || null;
}

function sanitizeReturnPath(returnPath) {
  if (typeof returnPath !== 'string' || !returnPath.startsWith('/') || returnPath.startsWith('//') || returnPath.includes('\\')) {
    return '/settings/billing';
  }
  return returnPath;
}

function notConfiguredResult(message, extra = {}) {
  return {
    ok: false,
    configured: false,
    status: 'not_configured',
    error: message,
    data: null,
    ...extra,
  };
}

async function callBillingApi(path, options = {}) {
  const caps = getBillingCapabilities();
  if (!caps.configured || !caps.apiBase) {
    return notConfiguredResult('Stripe billing integration is not enabled in this environment.');
  }
  const base = caps.apiBase.replace(/\/+$/, '');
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
      status: 'error',
      error: payload?.error || `Billing service returned HTTP ${res.status}.`,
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
}

export async function getBillingOverview() {
  if (customBillingAdapter && typeof customBillingAdapter.getBillingOverview === 'function') {
    return customBillingAdapter.getBillingOverview();
  }
  const caps = getBillingCapabilities();
  if (!caps.configured) {
    return notConfiguredResult(
      'Stripe billing is not connected yet. Connect your Stripe account on the server to display live billing details.'
    );
  }
  return callBillingApi('/overview', { method: 'GET' });
}

export async function getSubscription() {
  if (customBillingAdapter && typeof customBillingAdapter.getSubscription === 'function') {
    return customBillingAdapter.getSubscription();
  }
  const caps = getBillingCapabilities();
  if (!caps.configured) {
    return notConfiguredResult('Subscription sync awaits backend Stripe webhook integration.');
  }
  return callBillingApi('/subscription', { method: 'GET' });
}

export async function getInvoices() {
  if (customBillingAdapter && typeof customBillingAdapter.getInvoices === 'function') {
    return customBillingAdapter.getInvoices();
  }
  const caps = getBillingCapabilities();
  if (!caps.configured) {
    return notConfiguredResult(
      'Invoices will appear after your first subscription purchase via Stripe.',
      { invoices: [] }
    );
  }
  return callBillingApi('/invoices', { method: 'GET' });
}

/**
 * Requests a server-created Stripe Hosted Checkout Session.
 * Never processes cards client-side and never grants entitlements before webhook confirmation.
 *
 * @param {string} planId
 * @param {'monthly' | 'yearly'} interval
 * @param {{ idempotencyKey?: string }} [options]
 */
export async function createCheckoutSession(planId, interval, options = {}) {
  if (!planId || planId === 'free') {
    return {
      ok: false,
      configured: getBillingCapabilities().configured,
      status: 'invalid_request',
      error: 'The Free plan does not require a Checkout session.',
      url: null,
      sessionId: null,
    };
  }
  if (!INTERVALS.includes(interval)) {
    return {
      ok: false,
      configured: getBillingCapabilities().configured,
      status: 'invalid_request',
      error: 'Selected billing interval is invalid.',
      url: null,
      sessionId: null,
    };
  }

  if (customBillingAdapter && typeof customBillingAdapter.createCheckoutSession === 'function') {
    return customBillingAdapter.createCheckoutSession(planId, interval, options);
  }

  const caps = getBillingCapabilities();
  if (!caps.configured) {
    return notConfiguredResult(
      'Stripe Checkout is not enabled in this environment. Payment collection is disabled until backend Stripe configuration is provided.',
      { url: null, sessionId: null }
    );
  }

  const res = await callBillingApi('/checkout-session', {
    method: 'POST',
    body: JSON.stringify({
      planId,
      interval,
      idempotencyKey: options.idempotencyKey || null,
    }),
  });
  return {
    ...res,
    url: res.data?.url || null,
    sessionId: res.data?.sessionId || null,
  };
}

/**
 * Requests a short-lived Stripe Customer Portal Session for the authenticated user.
 *
 * @param {string} [returnPath='/settings/billing']
 */
export async function createCustomerPortalSession(returnPath = '/settings/billing') {
  const safeReturnPath = sanitizeReturnPath(returnPath);
  if (customBillingAdapter && typeof customBillingAdapter.createCustomerPortalSession === 'function') {
    return customBillingAdapter.createCustomerPortalSession(safeReturnPath);
  }

  const caps = getBillingCapabilities();
  if (!caps.configured) {
    return notConfiguredResult(
      'Stripe Customer Portal is unavailable until server-side billing integration is connected.',
      { url: null }
    );
  }

  const res = await callBillingApi('/portal-session', {
    method: 'POST',
    body: JSON.stringify({ returnPath: safeReturnPath }),
  });
  return {
    ...res,
    url: res.data?.url || null,
  };
}

/**
 * Requests an existing paid subscription update (upgrade/downgrade/interval switch)
 * through authenticated backend Stripe Subscription APIs.
 *
 * @param {string} planId
 * @param {'monthly' | 'yearly'} interval
 */
export async function requestSubscriptionChange(planId, interval) {
  if (!planId || !INTERVALS.includes(interval)) {
    return {
      ok: false,
      configured: getBillingCapabilities().configured,
      status: 'invalid_request',
      error: 'A valid target plan and billing interval are required.',
    };
  }
  if (customBillingAdapter && typeof customBillingAdapter.requestSubscriptionChange === 'function') {
    return customBillingAdapter.requestSubscriptionChange(planId, interval);
  }
  const caps = getBillingCapabilities();
  if (!caps.configured) {
    return notConfiguredResult(
      'Plan changes for active subscriptions require connected server-side Stripe billing.'
    );
  }
  return callBillingApi('/subscription-change', {
    method: 'POST',
    body: JSON.stringify({ planId, interval }),
  });
}

/**
 * Fetches an authoritative proration, tax, and effective-timing quote for a target plan change.
 * Fails closed (`not_configured`) when server-side Stripe billing is not connected so the UI
 * never fabricates tax amounts, proration credits, or charge timing.
 *
 * @param {string} planId
 * @param {'monthly' | 'yearly'} interval
 */
export async function getPlanChangeQuote(planId, interval) {
  if (!planId || !INTERVALS.includes(interval)) {
    return {
      ok: false,
      configured: getBillingCapabilities().configured,
      status: 'invalid_request',
      error: 'A valid target plan and billing interval are required.',
      data: null,
    };
  }
  if (customBillingAdapter && typeof customBillingAdapter.getPlanChangeQuote === 'function') {
    return customBillingAdapter.getPlanChangeQuote(planId, interval);
  }
  const caps = getBillingCapabilities();
  if (!caps.configured) {
    return notConfiguredResult(
      'Exact proration, taxes, and charge timing are confirmed once server-side Stripe billing is connected.'
    );
  }
  return callBillingApi('/plan-change-quote', {
    method: 'POST',
    body: JSON.stringify({ planId, interval }),
  });
}
