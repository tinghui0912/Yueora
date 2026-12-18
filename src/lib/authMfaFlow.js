import { base44 } from '@/api/base44Client';
import { appParams } from '@/lib/app-params';

// Authentication MFA/TOTP session & continuation flow:
// /api/apps/<id>/auth/mfa routes. Credentials & challenges remain strictly in memory
// (never written to query params or localStorage).

const PKCE_KEY = () => `app-mfa-pkce:${appParams.appId}`;
const encode = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

export class MfaError extends Error {
  constructor(message, status, retryAfter) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
  get mustSignInAgain() {
    return this.status === 401;
  }
}

export function hasConfiguredLiveAuthBackend() {
  return Boolean(/^[a-f0-9]{24}$/i.test(appParams.appId || '') && appParams.token);
}

function authPath(suffix) {
  if (!/^[a-f0-9]{24}$/i.test(appParams.appId)) throw new Error('Invalid app ID');
  return `/api/apps/${appParams.appId}/auth/${suffix}`;
}

async function request(suffix, { method = 'POST', body = undefined, token = undefined, headers = undefined } = {}) {
  const response = await fetch(authPath(suffix), {
    method,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = result.error?.message || result.detail || 'Something went wrong. Try again.';
    throw new MfaError(message, response.status, Number(response.headers.get('Retry-After')) || null);
  }
  return result;
}

// In-memory handoff for password sign-in requiring TOTP challenge and Settings reauthentication.
let pendingMfaChallenge = null;
let activeManagementSession = null;

export function setPendingMfaChallenge(challenge) {
  pendingMfaChallenge = challenge || null;
}

export function consumePendingMfaChallenge() {
  const current = pendingMfaChallenge;
  pendingMfaChallenge = null;
  return current;
}

export function setActiveManagementSession(session) {
  activeManagementSession = session || null;
}

export function getActiveManagementSession() {
  return activeManagementSession;
}

export function clearActiveManagementSession() {
  activeManagementSession = null;
}

// One MFA/TOTP session credential (sign-in challenge, then management grant) and operations on it.
// Yueora exposes authenticator-app TOTP capabilities only.
export function mfaSession(challenge) {
  let credential = challenge.mfa_session_token || challenge.mfa_management_token;
  const call = async (suffix, body, method) => {
    const result = await request(`mfa/${suffix}`, { method, body, token: credential });
    if (result.mfa_management_token) credential = result.mfa_management_token;
    if (result.access_token) base44.auth.setToken(result.access_token);
    return result;
  };
  return {
    isPrototype: false,
    supportsRememberDevice: true,
    verify: (code, rememberDevice = false) =>
      call('verify', { code, method: 'totp', remember_device: Boolean(rememberDevice) }),
    setupAuthenticator: () => call('totp/setup', {}),
    confirmAuthenticator: (code, rememberDevice = false) =>
      call('totp/verify', { code, remember_device: Boolean(rememberDevice) }),
    status: () => call('status', undefined, 'GET'),
    removeMethod: (_method, code) =>
      call('disable', { method: 'totp', code, verification_method: 'totp' }),
    forgetDevices: (code) => call('trusted-devices/clear', { code, method: 'totp' }),
  };
}

// Password sign-in that preserves MFA challenge payload when TOTP is required.
export async function signInWithPasswordForAuth(email, password) {
  if (!/^[a-f0-9]{24}$/i.test(appParams.appId || '')) {
    const result = await base44.auth.loginViaEmailPassword(email, password);
    return result;
  }
  const result = await request('login', { body: { email, password } });
  if (result?.access_token) {
    base44.auth.setToken(result.access_token);
  }
  return result;
}

// Password sign-in that requests a short-lived TOTP management grant for Settings.
export function signInToManageMfa(email, password) {
  return request('login', { body: { email, password }, headers: { 'X-App-Mfa-Action': 'manage' } });
}

let resumed;

// Picks up the challenge a social or SSO sign-in sends back to /mfa?mfa_code=…
export function resumeMfa() {
  resumed ||= (async () => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('mfa_code');
    if (!code) return null;
    const verifier = sessionStorage.getItem(PKCE_KEY());
    sessionStorage.removeItem(PKCE_KEY());
    params.delete('mfa_code');
    const rest = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${rest ? `?${rest}` : ''}`);
    const result = await request('mfa/exchange', { body: { code, code_verifier: verifier } });
    if (result.access_token) base44.auth.setToken(result.access_token);
    return result;
  })();
  return resumed;
}

const isInAppBrowser = () => /LinkedIn|Twitter/i.test(navigator.userAgent);

// The app's sign-in settings: auth_config holds mfa_policy and the enabled primary sign-in providers.
export async function loadSignInOptions() {
  const response = await fetch(`/api/apps/public/login-info/by-id/${appParams.appId}`);
  if (!response.ok) throw new Error('Unable to load sign-in options');
  return response.json();
}

// provider: 'google' | 'microsoft' | 'facebook' | 'apple' | 'sso'.
// Returns to this app's /mfa page when a TOTP second factor is needed.
export async function signInWithProvider(provider, returnTo, { manage = false } = {}) {
  const info = await loadSignInOptions();
  if (!manage && (info.auth_config?.mfa_policy !== 'required' || provider === 'sso')) {
    return base44.auth.loginWithProvider(provider, returnTo);
  }
  if (isInAppBrowser()) {
    const url = new URL('/auth/mfa', window.location.origin);
    url.search = new URLSearchParams({
      app_id: appParams.appId,
      oauth_start: provider,
      from_url: returnTo,
      ...(manage ? { security: '1' } : {}),
    }).toString();
    window.location.assign(url.href);
    return;
  }
  const verifier = encode(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = encode(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  sessionStorage.setItem(PKCE_KEY(), verifier);
  const workspaceSso = provider === 'sso' && info.auth_config?.use_workspace_sso && info.organization_id;
  const path = provider === 'sso'
    ? (workspaceSso ? `/api/apps/${info.organization_id}/${appParams.appId}/auth/sso/login` : `/api/apps/${appParams.appId}/auth/sso/login`)
    : `/api/apps/auth${provider === 'google' ? '' : `/${provider}`}/login`;
  const url = new URL(path, window.location.origin);
  url.search = new URLSearchParams({
    from_url: new URL(returnTo, window.location.origin).href,
    ...(workspaceSso ? {} : { app_id: appParams.appId }),
    ...(manage ? { app_mfa_action: 'manage' } : {}),
    app_mfa_code_challenge: challenge,
    app_mfa_return: '/mfa',
  }).toString();
  window.location.assign(url.href);
}

// After TOTP challenge: a popup sign-in hands the session to the opener window; otherwise navigate to returnTo.
export function finishSignIn(accessToken, returnTo) {
  if (new URLSearchParams(window.location.search).get('popup') === '1' && window.opener) {
    window.opener.postMessage({ access_token: accessToken }, window.location.origin);
    window.close();
    return;
  }
  window.location.href = returnTo;
}
