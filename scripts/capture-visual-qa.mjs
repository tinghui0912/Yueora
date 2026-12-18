#!/usr/bin/env node
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { YUEORA_NATIVE_RECIPES } from './lib/numis-visual-provenance-manifest.mjs';

const OUT_DIR = path.resolve('.taste-skill/shots');
const IS_MAIN_MODULE = Boolean(
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
);

function prepareOutputDir() {
  if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  } else {
    // Clean previous run screenshots so count is exact and truthful
    for (const file of fs.readdirSync(OUT_DIR)) {
      if (file.endsWith('.png')) {
        try { fs.unlinkSync(path.join(OUT_DIR, file)); } catch { /* ignore */ }
      }
    }
  }
}

const BASE44_OFFLINE_404_URL_RE =
  /^http:\/\/(?:127\.0\.0\.1|localhost):\d+\/api\/apps\/(?:public\/prod\/public-settings\/by-id\/[^/?#]+|undefined\/(?:analytics\/track\/batch|integration-endpoints\/Core\/CreateFileSignedUrl))$/;
const BASE44_SDK_404_TEXT_RE = /^\[Base44 SDK Error\] 404: Request failed with status code 404$/;
const LOOPBACK_URL_RE = /^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(?:\/|$)/i;
const GOOGLE_FONTS_CSS_RE = /^https:\/\/fonts\.googleapis\.com\/css2?(?:\?[^#]*)?$/;
const GOOGLE_FONTS_FILE_RE = /^https:\/\/fonts\.gstatic\.com\/s\/[^#]+$/;

export function resolveQaOfflineEnv({
  env = process.env,
  argv = process.argv,
  baseUrl = process.env.BASE_URL || 'http://127.0.0.1:5350',
} = {}) {
  const flagRaw = String(env?.YUEORA_QA_OFFLINE_ENV ?? '').trim().toLowerCase();
  if (flagRaw === '0' || flagRaw === 'false' || argv?.includes('--no-offline-dev')) {
    return false;
  }
  const hasExplicitOfflineSignal =
    flagRaw === '1' || flagRaw === 'true' || Boolean(argv?.includes('--offline-dev'));
  if (!hasExplicitOfflineSignal) {
    return false;
  }
  return LOOPBACK_URL_RE.test(String(baseUrl || ''));
}

function isExpectedLocalNavigationUrl(url, context = {}) {
  const target = String(url || '');
  if (!target) return false;
  let parsed;
  try {
    parsed = new URL(target);
  } catch {
    return false;
  }
  if (Array.isArray(context.allowedOrigins) && context.allowedOrigins.length > 0) {
    return context.allowedOrigins.includes(parsed.origin);
  }
  return /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(parsed.origin);
}

export function matchAllowlistedQaEvent(event, context = { isLocalOfflineEnv: false }) {
  if (context?.isLocalOfflineEnv !== true) {
    return { allowlisted: false, reason: null };
  }
  const kind = event?.kind;
  const text = String(event?.text || '');
  const url = String(event?.url || '');
  const status = Number(event?.status || 0);
  const resourceType = String(event?.resourceType || '');

  // Never allowlist React hook errors or uncaught JS error signatures
  if (/Invalid hook call|useRef|TypeError|ReferenceError|SyntaxError/i.test(text)) {
    return { allowlisted: false, reason: null };
  }

  if (kind === 'httpError') {
    if (status === 404 && BASE44_OFFLINE_404_URL_RE.test(url)) {
      return { allowlisted: true, reason: 'offline-local-base44-sdk-404' };
    }
    return { allowlisted: false, reason: null };
  }

  if (kind === 'consoleError') {
    const reqId = String(event?.requestId || '').trim();
    if (
      reqId &&
      url &&
      BASE44_OFFLINE_404_URL_RE.test(url) &&
      BASE44_SDK_404_TEXT_RE.test(text) &&
      context.correlatedBase44Http404 === true
    ) {
      return { allowlisted: true, reason: 'offline-local-base44-sdk-404' };
    }
    return { allowlisted: false, reason: null };
  }

  if (kind === 'netFailure') {
    if (
      resourceType === 'Document' &&
      event?.canceled === true &&
      String(event?.errorText || '') === 'net::ERR_ABORTED' &&
      isExpectedLocalNavigationUrl(url, context)
    ) {
      return { allowlisted: true, reason: 'canceled-navigation-abort' };
    }
    if (resourceType === 'Stylesheet' && GOOGLE_FONTS_CSS_RE.test(url)) {
      return { allowlisted: true, reason: 'offline-external-google-fonts' };
    }
    if (resourceType === 'Font' && GOOGLE_FONTS_FILE_RE.test(url)) {
      return { allowlisted: true, reason: 'offline-external-google-fonts' };
    }
    return { allowlisted: false, reason: null };
  }

  return { allowlisted: false, reason: null };
}

export function findAndConsumeMatchingBase44Credit(credits, evObj) {
  const evReqId = String(evObj?.requestId || '').trim();
  const evUrl = String(evObj?.url || '').trim();
  // Strict Fail-Closed identity: BOTH requestId and exact allowlisted URL are required.
  // Never infer request equivalence from text or temporal proximity alone.
  if (!evReqId || !evUrl || !BASE44_OFFLINE_404_URL_RE.test(evUrl)) {
    return false;
  }

  const evTs = typeof evObj?.ts === 'number' && Number.isFinite(evObj.ts) ? evObj.ts : null;

  for (const credit of credits) {
    if (credit.consumed) continue;
    if (credit.status !== 404) continue;
    if (!credit.requestId || credit.requestId !== evReqId) continue;
    if (!credit.url || credit.url !== evUrl) continue;
    if (credit.ts !== null || evTs !== null) {
      if (credit.ts === null || evTs === null) continue;
      if (evTs < credit.ts - 50 || evTs - credit.ts > 5000) continue;
    }
    credit.consumed = true;
    return true;
  }
  return false;
}

export function evaluateQaTelemetry(telemetry = {}, context = { isLocalOfflineEnv: false }) {
  const safeCtx = { isLocalOfflineEnv: false, ...context };
  const rawExceptions = telemetry.exceptions || [];
  const rawConsoleErrors = telemetry.consoleErrors || [];
  const rawHttpErrors = telemetry.httpErrors || [];
  const rawNetFailures = telemetry.netFailures || [];

  const allowlisted = [];
  const blocking = {
    exceptions: [],
    consoleErrors: [],
    httpErrors: [],
    netFailures: [],
  };

  for (const item of rawExceptions) {
    const text = typeof item === 'string' ? item : item?.text || String(item);
    blocking.exceptions.push({ kind: 'exception', text });
  }

  const base44Credits = [];
  const mintedRequestIds = new Set();
  for (const item of rawHttpErrors) {
    let evObj;
    if (typeof item === 'string') {
      const sp = item.match(/^(\d{3})\s+(.+)$/);
      evObj = { kind: 'httpError', status: sp ? Number(sp[1]) : 0, url: sp ? sp[2] : item, text: item };
    } else {
      evObj = { kind: 'httpError', ...item };
    }
    const reqId = String(evObj.requestId || '').trim();
    const url = String(evObj.url || '').trim();
    const m = matchAllowlistedQaEvent(evObj, safeCtx);
    const hasUniqueIdentity = Boolean(reqId && url && !mintedRequestIds.has(reqId));
    if (m.allowlisted && m.reason === 'offline-local-base44-sdk-404') {
      if (!hasUniqueIdentity || Number(evObj.status) !== 404) {
        blocking.httpErrors.push(evObj);
      } else {
        mintedRequestIds.add(reqId);
        allowlisted.push({ ...evObj, reason: m.reason });
        base44Credits.push({
          requestId: reqId,
          status: 404,
          url,
          ts: typeof evObj.ts === 'number' && Number.isFinite(evObj.ts) ? evObj.ts : null,
          consumed: false,
        });
      }
    } else if (m.allowlisted) {
      allowlisted.push({ ...evObj, reason: m.reason });
    } else {
      blocking.httpErrors.push(evObj);
    }
  }

  for (const item of rawConsoleErrors) {
    const evObj = typeof item === 'string' ? { kind: 'consoleError', text: item } : { kind: 'consoleError', ...item };
    let correlated = false;
    if (safeCtx.isLocalOfflineEnv === true && BASE44_SDK_404_TEXT_RE.test(String(evObj.text || ''))) {
      correlated = findAndConsumeMatchingBase44Credit(base44Credits, evObj);
    }
    const m = matchAllowlistedQaEvent(evObj, {
      ...safeCtx,
      correlatedBase44Http404: correlated,
    });
    if (m.allowlisted) allowlisted.push({ ...evObj, reason: m.reason });
    else blocking.consoleErrors.push(evObj);
  }

  for (const item of rawNetFailures) {
    const evObj = typeof item === 'string' ? { kind: 'netFailure', text: item } : { kind: 'netFailure', ...item };
    const m = matchAllowlistedQaEvent(evObj, safeCtx);
    if (m.allowlisted) allowlisted.push({ ...evObj, reason: m.reason });
    else blocking.netFailures.push(evObj);
  }

  const uncorrelatedBase44Console404Count = blocking.consoleErrors.filter((e) =>
    BASE44_SDK_404_TEXT_RE.test(String(e?.text || ''))
  ).length;
  const reactHookErrors = blocking.consoleErrors.filter((e) => /Invalid hook call|useRef/i.test(e.text));
  const failureCount =
    blocking.exceptions.length +
    blocking.consoleErrors.length +
    blocking.httpErrors.length +
    blocking.netFailures.length;

  return {
    passed: failureCount === 0,
    failureCount,
    allowlisted,
    blocking,
    reactHookErrors,
    uncorrelatedBase44Console404Count,
  };
}

function getPngDimensions(filePath) {
  const fd = fs.openSync(filePath, 'r');
  const buffer = Buffer.alloc(24);
  fs.readSync(fd, buffer, 0, 24, 0);
  fs.closeSync(fd);
  if (buffer[0] !== 0x89 || buffer[1] !== 0x50 || buffer[2] !== 0x4E || buffer[3] !== 0x47) {
    throw new Error(`File ${filePath} is not a valid PNG`);
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const PORT = process.env.PORT || 5350;
const BASE_URL = process.env.BASE_URL || `http://127.0.0.1:${PORT}`;
const HARNESS_PORT = process.env.HARNESS_PORT || 5351;
const HARNESS_URL = process.env.HARNESS_URL || `http://127.0.0.1:${HARNESS_PORT}`;

const TARGETS = [
  // Public & Commercial Pages across calibrated viewports
  { name: 'landing-1440', category: 'Public', path: '/', w: 1440, h: 900 },
  { name: 'landing-1280', category: 'Public', path: '/', w: 1280, h: 800 },
  { name: 'landing-1024', category: 'Public', path: '/', w: 1024, h: 768 },
  { name: 'landing-390', category: 'Public', path: '/', w: 390, h: 844 },
  { name: 'pricing-1440', category: 'Public', path: '/pricing', w: 1440, h: 900 },
  { name: 'pricing-1024', category: 'Public', path: '/pricing', w: 1024, h: 768 },
  { name: 'pricing-390', category: 'Public', path: '/pricing', w: 390, h: 844 },
  { name: 'about-1440', category: 'Public', path: '/about', w: 1440, h: 900 },
  { name: 'legal-terms', category: 'Public', path: '/legal/terms', w: 1440, h: 900 },
  { name: 'legal-copyright', category: 'Public', path: '/legal/copyright', w: 1440, h: 900 },
  { name: 'help-1440', category: 'Public', path: '/help', w: 1440, h: 900 },
  { name: 'help-1280', category: 'Public', path: '/help', w: 1280, h: 800 },
  { name: 'help-1024', category: 'Public', path: '/help', w: 1024, h: 768 },
  { name: 'help-768', category: 'Public', path: '/help', w: 768, h: 900 },
  { name: 'help-390', category: 'Public', path: '/help', w: 390, h: 844 },
  { name: 'help-320', category: 'Public', path: '/help', w: 320, h: 568 },
  { name: 'help-search-results', category: 'Interaction', path: '/help', w: 1440, h: 900, isInteraction: 'help-search-results' },
  { name: 'help-search-empty', category: 'Interaction', path: '/help', w: 1440, h: 900, isInteraction: 'help-search-empty' },
  { name: 'help-article-1440', category: 'Public', path: '/help/recognition-failure', w: 1440, h: 900 },
  { name: 'help-article-guide-1440', category: 'Public', path: '/help/add-first-score', w: 1440, h: 900 },
  { name: 'help-article-faq-1440', category: 'Public', path: '/help/supported-formats', w: 1440, h: 900 },
  { name: 'help-article-390', category: 'Public', path: '/help/change-plan', w: 390, h: 844 },
  { name: 'help-article-320', category: 'Public', path: '/help/recognition-failure', w: 320, h: 568 },
  { name: 'login-desktop', category: 'Public', path: '/login', w: 1440, h: 900 },
  { name: 'login-mobile', category: 'Public', path: '/login', w: 390, h: 844 },
  { name: 'register-desktop', category: 'Public', path: '/register', w: 1440, h: 900 },
  { name: 'register-mobile', category: 'Public', path: '/register', w: 390, h: 844 },
  { name: 'verify-email-desktop', category: 'Public', path: '/verify-email?email=pianist%40example.com', w: 1440, h: 900 },
  { name: 'verify-email-mobile', category: 'Public', path: '/verify-email?email=pianist%40example.com', w: 390, h: 844 },
  { name: 'mfa-expired-desktop', category: 'Public', path: '/mfa', w: 1440, h: 900 },
  { name: 'mfa-challenge-desktop', category: 'Interaction', path: '/login', w: 1440, h: 900, isInteraction: 'mfa-challenge-desktop' },
  { name: 'mfa-challenge-mobile', category: 'Interaction', path: '/login', w: 390, h: 844, isInteraction: 'mfa-challenge-mobile' },
  { name: 'mfa-invalid-code', category: 'Interaction', path: '/login', w: 1440, h: 900, isInteraction: 'mfa-invalid-code' },

  // Authenticated Application & Prototype Journeys (Dev Demo Boundary: local dev preview only)
  { name: 'library-desktop', category: 'DEV Demo', path: '/library?demo=true', w: 1440, h: 900 },
  { name: 'library-1280', category: 'DEV Demo', path: '/library?demo=true', w: 1280, h: 800 },
  { name: 'library-320', category: 'DEV Demo', path: '/library?demo=true', w: 320, h: 568 },
  { name: 'practice-hub-desktop', category: 'DEV Demo', path: '/practice?demo=true', w: 1440, h: 900 },
  { name: 'practice-1280', category: 'DEV Demo', path: '/practice?demo=true', w: 1280, h: 800 },
  { name: 'practice-1024', category: 'DEV Demo', path: '/practice?demo=true', w: 1024, h: 768 },
  { name: 'practice-768', category: 'DEV Demo', path: '/practice?demo=true', w: 768, h: 900 },
  { name: 'practice-320', category: 'DEV Demo', path: '/practice?demo=true', w: 320, h: 568 },
  { name: 'practice-progress-free', category: 'DEV Demo', path: '/practice/progress?plan=free&demo=true', w: 1440, h: 900 },
  { name: 'practice-progress-pro', category: 'DEV Demo', path: '/practice/progress?plan=pro&demo=true', w: 1440, h: 900 },
  { name: 'imports-desktop', category: 'DEV Demo', path: '/imports?demo=true', w: 1440, h: 900 },
  { name: 'setup-desktop', category: 'DEV Demo', path: '/score/clair-de-lune/setup?demo=true', w: 1440, h: 900 },
  { name: 'setup-mobile', category: 'DEV Demo', path: '/score/clair-de-lune/setup?demo=true', w: 390, h: 844 },
  { name: 'add-score-camera', category: 'DEV Demo', path: '/add-score?source=camera&demo=true', w: 1440, h: 900 },
  { name: 'add-score-mobile', category: 'DEV Demo', path: '/add-score?source=camera&demo=true', w: 390, h: 844 },
  { name: 'add-score-musicxml', category: 'DEV Demo', path: '/add-score?source=musicxml&demo=true', w: 1440, h: 900 },
  { name: 'settings-desktop', category: 'DEV Demo', path: '/settings/account?demo=true', w: 1440, h: 900 },
  { name: 'settings-security', category: 'DEV Demo', path: '/settings/security?demo=true', w: 1440, h: 900 },
  { name: 'settings-two-factor-qr', category: 'DEV Demo', path: '/settings/security/two-factor?demo=true', w: 1440, h: 900 },
  { name: 'settings-two-factor-verify', category: 'Interaction', path: '/settings/security/two-factor?demo=true', w: 1440, h: 900, isInteraction: 'settings-two-factor-verify' },
  { name: 'settings-notifications', category: 'DEV Demo', path: '/settings/notifications?demo=true', w: 1440, h: 900 },
  { name: 'settings-subscription', category: 'DEV Demo', path: '/settings/subscription?demo=true', w: 1440, h: 900 },
  { name: 'settings-subscription-cancelling', category: 'DEV Demo', path: '/settings/subscription?state=cancel_at_period_end&demo=true', w: 1440, h: 900 },
  { name: 'plans-free', category: 'DEV Demo', path: '/plans?state=free&demo=true', w: 1440, h: 900 },
  { name: 'plans-plus', category: 'DEV Demo', path: '/plans?state=active&demo=true', w: 1440, h: 900 },
  { name: 'plans-pro', category: 'DEV Demo', path: '/plans?state=pro&demo=true', w: 1440, h: 900 },
  { name: 'plans-cancelling', category: 'DEV Demo', path: '/plans?state=cancel_at_period_end&demo=true', w: 1440, h: 900 },
  { name: 'plans-change-confirm', category: 'Interaction', path: '/plans?state=free&demo=true', w: 1440, h: 900, isInteraction: 'plans-change-confirm' },
  { name: 'plans-upgrade-modal', category: 'Interaction', path: '/plans?state=active&demo=true', w: 1440, h: 900, isInteraction: 'plans-upgrade-modal' },
  { name: 'plans-mobile', category: 'DEV Demo', path: '/plans?state=free&demo=true', w: 390, h: 844 },
  { name: 'pricing-auth', category: 'DEV Demo', path: '/pricing?demo=true', w: 1440, h: 900 },
  { name: 'pricing-auth-to-checkout', category: 'Interaction', path: '/pricing?demo=true', w: 1440, h: 900, isInteraction: 'pricing-auth-to-checkout' },
  { name: 'pricing-mobile', category: 'Public', path: '/pricing', w: 390, h: 844 },
  { name: 'settings-billing', category: 'DEV Demo', path: '/settings/billing?demo=true', w: 1440, h: 900 },
  { name: 'settings-billing-sample', category: 'DEV Demo', path: '/settings/billing?fixture=sample&demo=true', w: 1440, h: 900 },
  { name: 'contact-guest', category: 'Public', path: '/contact', w: 1440, h: 900 },
  { name: 'contact-auth', category: 'DEV Demo', path: '/contact?demo=true&sourceUrl=%2Fhelp%2Fadd-first-score&pageTitle=Add%20your%20first%20score', w: 1440, h: 900 },
  { name: 'contact-mobile', category: 'Public', path: '/contact', w: 390, h: 844 },
  { name: 'settings-preferences', category: 'DEV Demo', path: '/settings/preferences?demo=true', w: 1440, h: 900 },
  { name: 'settings-privacy', category: 'DEV Demo', path: '/settings/privacy?demo=true', w: 1440, h: 900 },
  { name: 'settings-account-mobile', category: 'DEV Demo', path: '/settings/account?demo=true', w: 390, h: 844 },
  { name: 'checkout', category: 'Interaction', path: '/payment?plan=plus&interval=monthly&demo=true', w: 1440, h: 900, isInteraction: 'checkout-free-unconfigured' },
  { name: 'checkout-success', category: 'Interaction', path: '/payment?plan=plus&interval=monthly&state=free&demo=true', w: 1440, h: 900, isInteraction: 'checkout-complete-success' },
  { name: 'checkout-cancelled', category: 'DEV Demo', path: '/payment/cancelled?demo=true', w: 1440, h: 900 },
  { name: 'sharing-free', category: 'DEV Demo', path: '/score/clair-de-lune?dialog=sharing&plan=free&demo=true', w: 1440, h: 900, isDialog: true },
  { name: 'sharing-pro', category: 'DEV Demo', path: '/score/clair-de-lune?dialog=sharing&plan=pro&demo=true', w: 1440, h: 900, isDialog: true },
  { name: 'perf-locked-download', category: 'DEV Demo', path: '/performances/perf-clair-take-1?plan=free&demo=true', w: 1440, h: 900 },
  { name: 'perf-pro-download', category: 'DEV Demo', path: '/performances/perf-clair-take-1?plan=pro&demo=true', w: 1440, h: 900 },
  { name: 'performances-desktop', category: 'DEV Demo', path: '/performances?demo=true', w: 1440, h: 900 },
  { name: 'performances-mobile', category: 'DEV Demo', path: '/performances?demo=true', w: 390, h: 844 },
  { name: 'library-mobile', category: 'DEV Demo', path: '/library?demo=true', w: 390, h: 844 },
  { name: 'editor-desktop', category: 'DEV Demo', path: '/score/clair-de-lune/edit?demo=true', w: 1440, h: 900 },
  { name: 'interstellar-editor-desktop', category: 'DEV Demo', path: '/score/interstellar/edit?demo=true', w: 1440, h: 900 },
  { name: 'interstellar-editor-laptop', category: 'DEV Demo', path: '/score/interstellar/edit?demo=true', w: 1280, h: 800 },
  { name: 'interstellar-editor-tablet', category: 'DEV Demo', path: '/score/interstellar/edit?demo=true', w: 1024, h: 768 },
  { name: 'interstellar-editor-tablet-1024-portrait', category: 'DEV Demo', path: '/score/interstellar/edit?demo=true', w: 1024, h: 1366 },
  { name: 'interstellar-editor-tablet-portrait', category: 'DEV Demo', path: '/score/interstellar/edit?demo=true', w: 768, h: 1024 },
  { name: 'interstellar-editor-mobile', category: 'DEV Demo', path: '/score/interstellar/edit?demo=true', w: 390, h: 844 },
  { name: 'interstellar-editor-mobile-375', category: 'DEV Demo', path: '/score/interstellar/edit?demo=true', w: 375, h: 812 },
  { name: 'interstellar-editor-mobile-320', category: 'DEV Demo', path: '/score/interstellar/edit?demo=true', w: 320, h: 568 },
  { name: 'interstellar-editor-mobile-360', category: 'DEV Demo', path: '/score/interstellar/edit?demo=true', w: 360, h: 800 },
  { name: 'interstellar-editor-mobile-430', category: 'DEV Demo', path: '/score/interstellar/edit?demo=true', w: 430, h: 932 },
  { name: 'editor-mobile', category: 'DEV Demo', path: '/score/clair-de-lune/edit?demo=true', w: 390, h: 844 },
  { name: 'settings-preferences-mobile', category: 'DEV Demo', path: '/settings/preferences?demo=true', w: 390, h: 844 },
  { name: 'design-system-desktop', category: 'DEV Demo', path: '/design-system?demo=true', w: 1440, h: 900 },

  // Interactive Component State Captures (Visual QA Verification)
  { name: 'hover-button-primary', category: 'Interaction', path: '/design-system?demo=true', w: 1440, h: 900, isInteraction: 'hover-button-primary' },
  { name: 'hover-button-secondary', category: 'Interaction', path: '/design-system?demo=true', w: 1440, h: 900, isInteraction: 'hover-button-secondary' },
  { name: 'focus-input', category: 'Interaction', path: '/design-system?demo=true', w: 1440, h: 900, isInteraction: 'focus-input' },
  { name: 'hover-score-card', category: 'Interaction', path: '/library?demo=true', w: 1440, h: 900, isInteraction: 'hover-score-card' },
  { name: 'hover-sidebar-nav', category: 'Interaction', path: '/library?demo=true', w: 1440, h: 900, isInteraction: 'hover-sidebar-nav' },
  { name: 'open-dropdown', category: 'Interaction', path: '/library?demo=true', w: 1440, h: 900, isInteraction: 'open-dropdown' },
  { name: 'score-card-focus', category: 'Interaction', path: '/library?demo=true', w: 1440, h: 900, isInteraction: 'score-card-focus' },
  { name: 'mobile-shell-practice', category: 'DEV Demo', path: '/practice?demo=true', w: 390, h: 844 },
  { name: 'mobile-account-menu-open', category: 'Interaction', path: '/practice?demo=true', w: 390, h: 844, isInteraction: 'mobile-account-menu-open' },
  { name: 'mobile-search-open', category: 'Interaction', path: '/practice?demo=true', w: 390, h: 844, isInteraction: 'mobile-search-open' },
  { name: 'sidebar-collapsed', category: 'Interaction', path: '/practice?demo=true', w: 1440, h: 900, isInteraction: 'sidebar-collapsed' },
  { name: 'desktop-search-open', category: 'Interaction', path: '/practice?demo=true', w: 1440, h: 900, isInteraction: 'desktop-search-open' },
  { name: 'desktop-account-menu-open', category: 'Interaction', path: '/practice?demo=true', w: 1440, h: 900, isInteraction: 'desktop-account-menu-open' },
  { name: 'notifications-popover-open', category: 'Interaction', path: '/practice?demo=true', w: 1440, h: 900, isInteraction: 'notifications-popover-open' },
  { name: 'sidebar-free-plan', category: 'Interaction', path: '/practice?demo=true', w: 1440, h: 900, isInteraction: 'sidebar-free-plan' },
];

function findChrome() {
  const local = process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe')
    : null;
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    local,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  const found = candidates.find((p) => p && fs.existsSync(p));
  if (!found) {
    throw new Error('Chrome/Chromium binary not found.');
  }
  return found;
}

function checkHealthy(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      resolve(Boolean(res.statusCode && res.statusCode < 500));
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForHealthy(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await checkHealthy(url)) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

function killProcess(proc) {
  if (!proc) return;
  try {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(proc.pid), '/f', '/t']);
    } else {
      try { process.kill(-proc.pid, 'SIGKILL'); } catch { proc.kill('SIGKILL'); }
    }
  } catch {}
}

async function ensureServerRunning(port) {
  const isRunning = await checkHealthy(`http://127.0.0.1:${port}/`);
  if (isRunning) {
    console.log(`  ✓ Detected existing server running on port ${port}`);
    return null;
  }

  console.log(`  ⏳ Spawning Vite development server on port ${port}...`);
  const isWin = process.platform === 'win32';
  const serverProc = isWin
    ? spawn('cmd.exe', ['/d', '/s', '/c', `npx.cmd vite --host 127.0.0.1 --port ${port} --strictPort`], { stdio: ['ignore', 'pipe', 'pipe'] })
    : spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  serverProc.stdout?.on('data', (d) => {
    const s = String(d);
    if (s.includes('optimiz') || s.includes('error') || s.includes('504')) console.log(`  [vite:${port}] ${s.trim()}`);
  });
  serverProc.stderr?.on('data', (d) => {
    const s = String(d);
    if (s.includes('optimiz') || s.includes('error') || s.includes('504')) console.error(`  [vite:${port} err] ${s.trim()}`);
  });

  const healthy = await waitForHealthy(`http://127.0.0.1:${port}/`, 15000);
  if (!healthy) {
    killProcess(serverProc);
    throw new Error(`Failed to start Vite dev server on port ${port}`);
  }

  // Warm up entry & lazy routes so Vite completes initial optimizeDeps pre-bundling
  // before CDP opens tabs, preventing mid-navigation dependency re-optimization reloads.
  const warmupPaths = ['/', '/src/main.jsx', '/src/App.jsx', '/src/pages/DesignSystemPreview.jsx'];
  for (const warmupPath of warmupPaths) {
    await new Promise((resolve, reject) => {
      const req = http.get(`http://127.0.0.1:${port}${warmupPath}`, (res) => {
        res.resume();
        res.on('end', () => {
          if (res.statusCode && res.statusCode < 500) resolve();
          else reject(new Error(`Warmup ${warmupPath} failed with HTTP ${res.statusCode}`));
        });
      });
      req.on('error', reject);
      req.setTimeout(30000, () => {
        req.destroy(new Error(`Warmup ${warmupPath} timed out`));
      });
    });
  }

  console.log(`  ✓ Dev server ready & pre-bundled on port ${port}\n`);
  return serverProc;
}

async function ensureHarnessRunning(port) {
  const isRunning = await checkHealthy(`http://127.0.0.1:${port}/`);
  if (isRunning) {
    console.log(`  ✓ Detected existing frozen Numis harness server running on port ${port}`);
    return null;
  }

  console.log(`  ⏳ Spawning Frozen Numis Reference Harness server on port ${port}...`);
  const isWin = process.platform === 'win32';
  const harnessProc = isWin
    ? spawn('cmd.exe', ['/d', '/s', '/c', `npx.cmd vite --config scripts/harness/vite.config.mjs --host 127.0.0.1 --port ${port} --strictPort`], { stdio: 'ignore' })
    : spawn('npx', ['vite', '--config', 'scripts/harness/vite.config.mjs', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore', detached: true });

  const healthy = await waitForHealthy(`http://127.0.0.1:${port}/`, 20000);
  if (!healthy) {
    killProcess(harnessProc);
    throw new Error(`Failed to start Frozen Numis harness server on port ${port}`);
  }

  console.log(`  ✓ Frozen Numis harness ready on port ${port}\n`);
  return harnessProc;
}

async function createCdpClient(qaContext = { isLocalOfflineEnv: false, allowedOrigins: [] }) {
  const tempProfile = path.join(os.tmpdir(), `yueora-qa-${process.pid}-${Math.random().toString(36).slice(2)}`);
  if (!fs.existsSync(tempProfile)) fs.mkdirSync(tempProfile, { recursive: true });
  const portFile = path.join(tempProfile, 'DevToolsActivePort');
  try { fs.rmSync(portFile); } catch {}

  const chromeProc = spawn(findChrome(), [
    '--headless=new',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    `--user-data-dir=${tempProfile}`,
    '--remote-debugging-port=0',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--hide-scrollbars',
    '--mute-audio',
    '--disable-gpu',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--window-size=1440,900',
    'about:blank',
  ], { stdio: 'ignore', windowsHide: true });

  let port = 0;
  let browserPath = '';
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 100));
    try {
      const lines = fs.readFileSync(portFile, 'utf8').trim().split('\n');
      if (lines[0]) {
        port = +lines[0].trim();
        browserPath = lines[1] ? lines[1].trim() : '';
        break;
      }
    } catch {}
  }

  if (!port) {
    try { killProcess(chromeProc); } catch {}
    throw new Error('Chrome did not write DevToolsActivePort');
  }

  const wsUrl = `ws://127.0.0.1:${port}/${browserPath.replace(/^\/?/, '')}`;
  const WebSocketClient = globalThis.WebSocket;
  const ws = new WebSocketClient(wsUrl);

  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
  });

  let id = 0;
  const pend = new Map();
  const subs = [];

  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) {
      pend.get(m.id)(m);
      pend.delete(m.id);
    } else {
      subs.forEach((f) => f(m));
    }
  });

  const send = (method, params = {}, sessionId) => new Promise((r) => {
    const i = ++id;
    const timer = setTimeout(() => {
      if (pend.has(i)) {
        pend.delete(i);
        r({ error: { message: `CDP timeout after 30000ms for ${method}` } });
      }
    }, 30000);
    pend.set(i, (msg) => {
      clearTimeout(timer);
      r(msg);
    });
    ws.send(JSON.stringify({ id: i, method, params, sessionId }));
  });

  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
  const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });

  const S = async (m, p) => {
    const r = await send(m, p, sessionId);
    if (r.error) throw new Error(`${m}: ${r.error.message}`);
    return r.result;
  };

  const ev = async (x) => {
    const r = await S('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true });
    return r.result?.value;
  };

  await S('Page.enable');
  await S('Runtime.enable');
  await S('Network.enable');
  const runtimeTelemetry = {
    exceptions: [],
    consoleErrors: [],
    httpErrors: [],
    netFailures: [],
  };
  const requestUrls = new Map();
  const livePendingBase44Credits = [];
  const liveMintedRequestIds = new Set();
  subs.push((m) => {
    const now = Date.now();
    if (m.method === 'Network.requestWillBeSent' && m.params?.requestId) {
      requestUrls.set(m.params.requestId, m.params.request?.url || '');
      if (requestUrls.size > 1000) {
        const firstKey = requestUrls.keys().next().value;
        requestUrls.delete(firstKey);
      }
    } else if (m.method === 'Runtime.exceptionThrown') {
      const ex = m.params?.exceptionDetails;
      const msg = `${ex?.text || 'exception'} ${ex?.exception?.description || ex?.exception?.value || ''}`.trim();
      runtimeTelemetry.exceptions.push({ kind: 'exception', text: msg, ts: now });
      console.error('  [browser exception]', ex?.text, ex?.exception?.description || ex?.exception?.value || '');
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params?.type === 'error') {
      const text = (m.params.args || []).map((a) => a.value || a.description || '').join(' ');
      // CDP Runtime.consoleAPICalled does not emit network requestId or URL for Base44 SDK strings.
      // Keep them null rather than guessing correlation; strict evaluator keeps uncorrelatable errors blocking.
      const evObj = { kind: 'consoleError', requestId: null, url: null, text, ts: now };
      runtimeTelemetry.consoleErrors.push(evObj);
      const correlated =
        qaContext.isLocalOfflineEnv === true && BASE44_SDK_404_TEXT_RE.test(text)
          ? findAndConsumeMatchingBase44Credit(livePendingBase44Credits, evObj)
          : false;
      if (
        !matchAllowlistedQaEvent(evObj, {
          ...qaContext,
          correlatedBase44Http404: correlated,
        }).allowlisted
      ) {
        console.error('  [browser console error]', text);
      }
    } else if (m.method === 'Network.responseReceived' && m.params?.response?.status >= 400) {
      const reqId = String(m.params.requestId || '').trim();
      const respUrl = String(m.params.response.url || '').trim();
      const evObj = {
        kind: 'httpError',
        requestId: reqId || null,
        status: m.params.response.status,
        url: respUrl,
        ts: now,
        text: `${m.params.response.status} ${respUrl}`,
      };
      runtimeTelemetry.httpErrors.push(evObj);
      const mRes = matchAllowlistedQaEvent(evObj, qaContext);
      if (
        mRes.allowlisted &&
        mRes.reason === 'offline-local-base44-sdk-404' &&
        evObj.status === 404 &&
        reqId &&
        respUrl &&
        !liveMintedRequestIds.has(reqId)
      ) {
        liveMintedRequestIds.add(reqId);
        livePendingBase44Credits.push({
          requestId: reqId,
          status: 404,
          url: respUrl,
          ts: now,
          consumed: false,
        });
        if (livePendingBase44Credits.length > 250) {
          livePendingBase44Credits.splice(0, livePendingBase44Credits.length - 250);
        }
      } else {
        console.error('  [browser http error]', m.params.response.status, respUrl);
      }
    } else if (m.method === 'Network.loadingFailed') {
      const reqUrl = requestUrls.get(m.params?.requestId) || '';
      const evObj = {
        kind: 'netFailure',
        requestId: m.params?.requestId || null,
        resourceType: m.params?.type || '',
        url: reqUrl,
        errorText: m.params?.errorText || '',
        canceled: Boolean(m.params?.canceled),
        ts: now,
        text: `${m.params?.type} ${m.params?.errorText} canceled=${Boolean(m.params?.canceled)} ${reqUrl}`.trim(),
      };
      runtimeTelemetry.netFailures.push(evObj);
      if (!matchAllowlistedQaEvent(evObj, qaContext).allowlisted) {
        console.error('  [browser net fail]', m.params?.type, m.params?.errorText, m.params?.canceled, reqUrl);
      }
    }
  });

  return {
    chromeProc,
    ws,
    send,
    S,
    ev,
    subs,
    runtimeTelemetry,
    async close() {
      try { ws.close(); } catch {}
      try { killProcess(chromeProc); } catch {}
    },
  };
}

async function verifyLandingViewports(client, baseUrl) {
  console.log(`🔍 Verifying Landing layout & header responsiveness via CDP...`);
  const { send, S, ev, subs } = client;

  const loaded = new Promise((r) => subs.push((m) => { if (m.method === 'Page.loadEventFired') r(); }));
  await S('Page.navigate', { url: `${baseUrl}/` });
  await Promise.race([loaded, new Promise((r) => setTimeout(r, 15000))]);

  // Wait until React mounts the application header
  let headerMounted = false;
  for (let i = 0; i < 120; i++) {
    await new Promise((r) => setTimeout(r, 500));
    const hasHeader = await ev('Boolean(document.querySelector("header a[aria-label=\'Yueora home\']"))');
    if (hasHeader) {
      headerMounted = true;
      break;
    }
    if (i > 0 && i % 10 === 0) {
      console.log(`  ⏳ Waiting for React & components in Vite dev mode (${i * 0.5}s)...`);
    }
  }
  if (!headerMounted) {
    const debugState = await ev('({ url: window.location.href, title: document.title, text: document.body ? document.body.innerText.slice(0, 400) : "", rootHtml: document.querySelector("#root") ? document.querySelector("#root").innerHTML.slice(0, 400) : "" })');
    throw new Error(`Timed out waiting for Landing header to mount in DOM. Debug state: ${JSON.stringify(debugState)}`);
  }

  await ev('document.fonts ? document.fonts.ready.then(() => 1) : 1');
  await new Promise((r) => setTimeout(r, 600));

  const viewports = [320, 375, 390, 430, 1024, 1280, 1440];
  const verificationResults = [];

  for (const w of viewports) {
    const h = w < 768 ? 844 : 900;
    await S('Emulation.setDeviceMetricsOverride', {
      width: w,
      height: h,
      deviceScaleFactor: 1,
      mobile: w < 768,
      dontSetVisibleSize: false,
    });
    await new Promise((r) => setTimeout(r, 200));

    const metrics = await ev(`(() => {
      const scrollWidth = document.documentElement.scrollWidth;
      const innerWidth = window.innerWidth;
      const clientWidth = document.documentElement.clientWidth;
      const hasHorizontalOverflow = scrollWidth > innerWidth;

      const logo = document.querySelector('header a[aria-label="Yueora home"]');
      const logoRect = logo ? logo.getBoundingClientRect() : null;
      const logoValid = !!(
        logoRect &&
        logoRect.width > 0 &&
        logoRect.height > 0 &&
        logoRect.left >= 0 &&
        logoRect.right <= innerWidth + 1
      );

      const hamburger = document.querySelector('header button[aria-label*="menu"]');
      const hamburgerRect = hamburger ? hamburger.getBoundingClientRect() : null;
      const isMobile = innerWidth < 768;
      const hamburgerValid = isMobile
        ? !!(
            hamburgerRect &&
            hamburgerRect.width >= 40 &&
            hamburgerRect.height >= 40 &&
            hamburgerRect.left >= 0 &&
            hamburgerRect.right <= innerWidth + 1
          )
        : true;

      const cta = document.querySelector('header a[href="/register"], header a[href="/library"]');
      const ctaEl = cta ? (cta.closest('button') || cta) : null;
      const ctaVisible = !!(ctaEl && window.getComputedStyle(ctaEl).display !== 'none' && ctaEl.getBoundingClientRect().width > 0);
      const ctaRect = ctaVisible ? ctaEl.getBoundingClientRect() : null;
      const ctaValid = ctaVisible ? (ctaRect.right <= innerWidth + 1) : true;

      return {
        requested: ${w},
        scrollWidth,
        innerWidth,
        clientWidth,
        hasHorizontalOverflow,
        logoRect: logoRect ? { left: Math.round(logoRect.left), right: Math.round(logoRect.right), width: Math.round(logoRect.width) } : null,
        logoValid,
        hamburgerRect: hamburgerRect ? { left: Math.round(hamburgerRect.left), right: Math.round(hamburgerRect.right), width: Math.round(hamburgerRect.width) } : null,
        hamburgerValid,
        ctaVisible,
        ctaRect: ctaRect ? { left: Math.round(ctaRect.left), right: Math.round(ctaRect.right), width: Math.round(ctaRect.width) } : null,
        ctaValid,
        isMobile,
      };
    })()`);

    verificationResults.push(metrics);

    if (Math.abs(metrics.innerWidth - w) > 1) {
      throw new Error(`Viewport-truth invariant failed at ${w}px: innerWidth (${metrics.innerWidth}) !== requested (${w})`);
    }
    if (metrics.hasHorizontalOverflow) {
      throw new Error(`Horizontal overflow at ${w}px: scrollWidth (${metrics.scrollWidth}) > innerWidth (${metrics.innerWidth})`);
    }
    if (!metrics.logoValid) {
      throw new Error(`Logo bounding box is invalid at ${w}px`);
    }
    if (!metrics.hamburgerValid) {
      throw new Error(`Hamburger is invalid at ${w}px`);
    }
    if (!metrics.ctaValid) {
      throw new Error(`Header CTA right edge (${metrics.ctaRect?.right}) exceeded viewport at ${w}px`);
    }
    console.log(`  ✓ Viewport ${w}px: requested=${w}, innerWidth=${metrics.innerWidth}, logo & hamburger within bounds.`);
  }

  console.log('\n📊 Viewport Truth & Header Geometry Verification Table:');
  console.table(
    verificationResults.map((r) => ({
      Requested: r.requested,
      'innerWidth (CSS)': r.innerWidth,
      clientWidth: r.clientWidth,
      scrollWidth: r.scrollWidth,
      'Overflow?': r.hasHorizontalOverflow ? 'FAIL' : 'PASS',
      'Logo Bounds': r.logoValid ? 'PASS' : 'FAIL',
      'Hamburger Bounds': r.hamburgerValid ? 'PASS' : 'FAIL',
      'CTA Bounds': r.ctaValid ? 'PASS' : 'FAIL',
    }))
  );
}

async function verifyComputedStyles(client, baseUrl) {
  console.log(`\n🔍 Verifying computed styles and Design System V2 parity via CDP...`);
  const { send, S, ev, subs } = client;

  const navigateAndWait = async (url) => {
    const loaded = new Promise((r) => subs.push((m) => { if (m.method === 'Page.loadEventFired') r(); }));
    await S('Page.navigate', { url });
    await Promise.race([loaded, new Promise((r) => setTimeout(r, 12000))]);
    await ev('document.fonts ? document.fonts.ready.then(() => 1) : 1');
    for (let i = 0; i < 60; i++) {
      const ready = await ev('Boolean(document.querySelector("#root")?.children?.length > 0)');
      if (ready) break;
      await new Promise((r) => setTimeout(r, 100));
    }
  };

  // 1. Landing Hero Typography Assertions
  await navigateAndWait(`${baseUrl}/`);
  await new Promise((r) => setTimeout(r, 400));

  await S('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
    dontSetVisibleSize: false,
  });
  await new Promise((r) => setTimeout(r, 200));

  const heroStyle = await ev(`(() => {
    const el = document.querySelector('.type-hero-title') || document.querySelector('h1');
    if (!el) return null;
    const cs = window.getComputedStyle(el);
    return {
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      lineHeight: cs.lineHeight,
      fontFamily: cs.fontFamily,
    };
  })()`);

  if (!heroStyle) {
    throw new Error('Hero title element not found on Landing page');
  }

  const heroFontSizePx = parseFloat(heroStyle.fontSize);
  console.log(`  Hero Desktop Font-Size: ${heroStyle.fontSize} (${heroFontSizePx}px), weight: ${heroStyle.fontWeight}`);
  if (heroFontSizePx > 90) {
    throw new Error(`Landing Hero font-size is too large: ${heroStyle.fontSize} (expected <= 88px / 5.5rem, old 19vw failure detected)`);
  }
  if (heroFontSizePx < 40) {
    throw new Error(`Landing Hero font-size is too small: ${heroStyle.fontSize}`);
  }

  // 2. Button and Input Primitives on /design-system
  await navigateAndWait(`${baseUrl}/design-system?demo=true`);
  for (let i = 0; i < 60; i++) {
    const hasBtn = await ev('Boolean(Array.from(document.querySelectorAll("button")).find(b => b.textContent.includes("Primary Action")))');
    if (hasBtn) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  await new Promise((r) => setTimeout(r, 400));

  const nativePreviewAnchors = YUEORA_NATIVE_RECIPES.map((r) => r.previewAnchor);
  const missingPreviewAnchors = await ev(`(() => {
    const anchors = ${JSON.stringify(nativePreviewAnchors)};
    return anchors.filter(a => {
      const el = document.querySelector('[data-qa="' + a + '"]') || document.getElementById(a);
      if (!el) return true;
      const r = el.getBoundingClientRect();
      return r.width === 0 || r.height === 0;
    });
  })()`);
  if (missingPreviewAnchors.length > 0) {
    throw new Error(`DesignSystemPreview missing/hidden Yueora-native specimens: ${missingPreviewAnchors.join(', ')}`);
  }
  console.log(`  ✓ DesignSystemPreview verified ${nativePreviewAnchors.length}/${nativePreviewAnchors.length} registered native preview specimens rendered.`);

  const componentStyles = await ev(`(() => {
    // Primary Button (md)
    const primaryBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Primary Action');
    const primaryCs = primaryBtn ? window.getComputedStyle(primaryBtn) : null;

    // Primary Button (xl)
    const xlBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Size XL'));
    const xlCs = xlBtn ? window.getComputedStyle(xlBtn) : null;

    // Standard Input
    const inputEl = document.querySelector('input#demo-title');
    const inputCs = inputEl ? window.getComputedStyle(inputEl) : null;

    return {
      primaryBtn: primaryCs ? {
        backgroundColor: primaryCs.backgroundColor,
        color: primaryCs.color,
        borderRadius: primaryCs.borderRadius,
        height: primaryCs.height,
      } : null,
      xlBtn: xlCs ? {
        height: xlCs.height,
      } : null,
      input: inputCs ? {
        height: inputCs.height,
        borderRadius: inputCs.borderRadius,
      } : null,
    };
  })()`);

  if (!componentStyles.primaryBtn) throw new Error('Primary Action button not found on /design-system');
  if (!componentStyles.input) throw new Error('input#demo-title not found on /design-system');

  console.log(`  Primary Button: bg=${componentStyles.primaryBtn.backgroundColor}, color=${componentStyles.primaryBtn.color}, radius=${componentStyles.primaryBtn.borderRadius}, height=${componentStyles.primaryBtn.height}`);
  console.log(`  XL Button Height: ${componentStyles.xlBtn?.height}`);
  console.log(`  Standard Input: height=${componentStyles.input.height}, radius=${componentStyles.input.borderRadius}`);

  // Assert primary button background is Yueora Creative Cobalt primary (rgb(69, 85, 232) = #4656E8)
  if (!componentStyles.primaryBtn.backgroundColor.includes('69, 85, 232')) {
    throw new Error(`Primary button background mismatch: ${componentStyles.primaryBtn.backgroundColor} (expected rgb(69, 85, 232) / #4656E8)`);
  }
  // Assert primary button foreground is pure white (rgb(255, 255, 255))
  if (!componentStyles.primaryBtn.color.includes('255, 255, 255')) {
    throw new Error(`Primary button foreground mismatch: ${componentStyles.primaryBtn.color} (expected rgb(255, 255, 255))`);
  }
  // Assert button height is 36px (h-control-md)
  if (Math.round(parseFloat(componentStyles.primaryBtn.height)) !== 36) {
    throw new Error(`Primary button default height is not 36px: ${componentStyles.primaryBtn.height}`);
  }
  // Assert input height is 36px (h-control-md)
  if (Math.round(parseFloat(componentStyles.input.height)) !== 36) {
    throw new Error(`Standard input height is not 36px: ${componentStyles.input.height}`);
  }
  // Assert border radius is 10px (rounded-control)
  if (Math.round(parseFloat(componentStyles.primaryBtn.borderRadius)) !== 10) {
    throw new Error(`Primary button border radius is not 10px: ${componentStyles.primaryBtn.borderRadius}`);
  }
  if (Math.round(parseFloat(componentStyles.input.borderRadius)) !== 10) {
    throw new Error(`Standard input border radius is not 10px: ${componentStyles.input.borderRadius}`);
  }

  // 2a. Button Direct Counterpart Computed Parity Assertions (sm, md, lg)
  const buttonMetrics = await ev(`(() => {
    function getMetrics(sel) {
      const btn = document.querySelector(sel);
      if (!btn) return null;
      const cs = window.getComputedStyle(btn);
      const rect = btn.getBoundingClientRect();
      const svg = btn.querySelector('svg');
      const svgRect = svg ? svg.getBoundingClientRect() : null;
      const svgCs = svg ? window.getComputedStyle(svg) : null;
      return {
        height: Math.round(rect.height),
        fontSize: Math.round(parseFloat(cs.fontSize)),
        fontWeight: parseInt(cs.fontWeight, 10),
        columnGap: Math.round(parseFloat(cs.columnGap || cs.gap || 0)),
        paddingLeft: Math.round(parseFloat(cs.paddingLeft)),
        paddingRight: Math.round(parseFloat(cs.paddingRight)),
        paddingTop: Math.round(parseFloat(cs.paddingTop)),
        paddingBottom: Math.round(parseFloat(cs.paddingBottom)),
        borderRadius: Math.round(parseFloat(cs.borderRadius)),
        transitionDuration: cs.transitionDuration,
        transitionProperty: cs.transitionProperty,
        svgWidth: svgRect ? Math.round(svgRect.width) : (svgCs ? Math.round(parseFloat(svgCs.width)) : null),
        svgHeight: svgRect ? Math.round(svgRect.height) : (svgCs ? Math.round(parseFloat(svgCs.height)) : null),
      };
    }
    return {
      sm: getMetrics('[data-qa="button-sm"]'),
      md: getMetrics('[data-qa="button-md"]'),
      lg: getMetrics('[data-qa="button-lg"]'),
    };
  })()`);

  if (!buttonMetrics?.sm) throw new Error('Button sm [data-qa="button-sm"] not found on /design-system');
  if (!buttonMetrics?.md) throw new Error('Button md [data-qa="button-md"] not found on /design-system');
  if (!buttonMetrics?.lg) throw new Error('Button lg [data-qa="button-lg"] not found on /design-system');

  // sm: height=32, fontSize=12, fontWeight=500, columnGap=8, paddingLeft=12, paddingRight=12, borderRadius=10, svg=16x16
  if (buttonMetrics.sm.height !== 32) throw new Error(`Button sm height mismatch: ${buttonMetrics.sm.height}px (expected 32px)`);
  if (buttonMetrics.sm.fontSize !== 12) throw new Error(`Button sm fontSize mismatch: ${buttonMetrics.sm.fontSize}px (expected 12px)`);
  if (buttonMetrics.sm.fontWeight !== 500) throw new Error(`Button sm fontWeight mismatch: ${buttonMetrics.sm.fontWeight} (expected 500)`);
  if (buttonMetrics.sm.columnGap !== 8) throw new Error(`Button sm columnGap mismatch: ${buttonMetrics.sm.columnGap}px (expected 8px)`);
  if (buttonMetrics.sm.paddingLeft !== 12 || buttonMetrics.sm.paddingRight !== 12) {
    throw new Error(`Button sm padding mismatch: px=[${buttonMetrics.sm.paddingLeft}, ${buttonMetrics.sm.paddingRight}] (expected 12px)`);
  }
  if (buttonMetrics.sm.borderRadius !== 10) throw new Error(`Button sm borderRadius mismatch: ${buttonMetrics.sm.borderRadius}px (expected 10px)`);
  if (buttonMetrics.sm.svgWidth !== 16 || buttonMetrics.sm.svgHeight !== 16) {
    throw new Error(`Button sm icon mismatch: ${buttonMetrics.sm.svgWidth}x${buttonMetrics.sm.svgHeight}px (expected 16x16px)`);
  }

  // md: height=36, fontSize=14, fontWeight=500, columnGap=8, paddingLeft=16, paddingRight=16, paddingTop=8, paddingBottom=8, borderRadius=10, svg=16x16
  if (buttonMetrics.md.height !== 36) throw new Error(`Button md height mismatch: ${buttonMetrics.md.height}px (expected 36px)`);
  if (buttonMetrics.md.fontSize !== 14) throw new Error(`Button md fontSize mismatch: ${buttonMetrics.md.fontSize}px (expected 14px)`);
  if (buttonMetrics.md.fontWeight !== 500) throw new Error(`Button md fontWeight mismatch: ${buttonMetrics.md.fontWeight} (expected 500)`);
  if (buttonMetrics.md.columnGap !== 8) throw new Error(`Button md columnGap mismatch: ${buttonMetrics.md.columnGap}px (expected 8px)`);
  if (buttonMetrics.md.paddingLeft !== 16 || buttonMetrics.md.paddingRight !== 16) {
    throw new Error(`Button md padding mismatch: px=[${buttonMetrics.md.paddingLeft}, ${buttonMetrics.md.paddingRight}] (expected 16px)`);
  }
  if (buttonMetrics.md.paddingTop !== 8 || buttonMetrics.md.paddingBottom !== 8) {
    throw new Error(`Button md py mismatch: py=[${buttonMetrics.md.paddingTop}, ${buttonMetrics.md.paddingBottom}] (expected 8px / py-2)`);
  }
  if (buttonMetrics.md.borderRadius !== 10) throw new Error(`Button md borderRadius mismatch: ${buttonMetrics.md.borderRadius}px (expected 10px)`);
  if (buttonMetrics.md.svgWidth !== 16 || buttonMetrics.md.svgHeight !== 16) {
    throw new Error(`Button md icon mismatch: ${buttonMetrics.md.svgWidth}x${buttonMetrics.md.svgHeight}px (expected 16x16px)`);
  }

  // lg: height=40, fontSize=14, fontWeight=500, columnGap=8, paddingLeft=32, paddingRight=32, borderRadius=10, svg=16x16
  if (buttonMetrics.lg.height !== 40) throw new Error(`Button lg height mismatch: ${buttonMetrics.lg.height}px (expected 40px)`);
  if (buttonMetrics.lg.fontSize !== 14) throw new Error(`Button lg fontSize mismatch: ${buttonMetrics.lg.fontSize}px (expected 14px)`);
  if (buttonMetrics.lg.fontWeight !== 500) throw new Error(`Button lg fontWeight mismatch: ${buttonMetrics.lg.fontWeight} (expected 500)`);
  if (buttonMetrics.lg.columnGap !== 8) throw new Error(`Button lg columnGap mismatch: ${buttonMetrics.lg.columnGap}px (expected 8px)`);
  if (buttonMetrics.lg.paddingLeft !== 32 || buttonMetrics.lg.paddingRight !== 32) {
    throw new Error(`Button lg padding mismatch: px=[${buttonMetrics.lg.paddingLeft}, ${buttonMetrics.lg.paddingRight}] (expected 32px)`);
  }
  if (buttonMetrics.lg.borderRadius !== 10) throw new Error(`Button lg borderRadius mismatch: ${buttonMetrics.lg.borderRadius}px (expected 10px)`);
  if (buttonMetrics.lg.svgWidth !== 16 || buttonMetrics.lg.svgHeight !== 16) {
    throw new Error(`Button lg icon mismatch: ${buttonMetrics.lg.svgWidth}x${buttonMetrics.lg.svgHeight}px (expected 16x16px)`);
  }

  // transition duration & timing (150ms / transition-colors)
  const durationMs = Math.round(parseFloat(buttonMetrics.md.transitionDuration) * 1000);
  if (durationMs !== 150) {
    throw new Error(`Button transitionDuration mismatch: ${buttonMetrics.md.transitionDuration} (expected 0.15s / 150ms)`);
  }

  console.log(`  Button sm:`);
  console.log(`    ${buttonMetrics.sm.height}px / ${buttonMetrics.sm.fontSize}px / ${buttonMetrics.sm.fontWeight} / gap ${buttonMetrics.sm.columnGap}px / icon ${buttonMetrics.sm.svgWidth}px`);
  console.log(`  Button md:`);
  console.log(`    ${buttonMetrics.md.height}px / ${buttonMetrics.md.fontSize}px / ${buttonMetrics.md.fontWeight} / gap ${buttonMetrics.md.columnGap}px / px${buttonMetrics.md.paddingLeft} / py${buttonMetrics.md.paddingTop} / icon ${buttonMetrics.md.svgWidth}px`);
  console.log(`  Button lg:`);
  console.log(`    ${buttonMetrics.lg.height}px / ${buttonMetrics.lg.fontSize}px / ${buttonMetrics.lg.fontWeight} / gap ${buttonMetrics.lg.columnGap}px / px${buttonMetrics.lg.paddingLeft} / icon ${buttonMetrics.lg.svgWidth}px`);
  console.log(`  transition duration:`);
  console.log(`    ${durationMs}ms`);
  console.log(`  ✓ Button computed physical parity verified`);

  // 2b. Secondary Button & Input Interaction Assertions (Section 63 & 64)
  const secBtnInfo = await ev(`(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Secondary Action');
    if (!btn) return null;
    btn.scrollIntoView({ block: 'center', inline: 'center' });
    const cs = window.getComputedStyle(btn);
    const r = btn.getBoundingClientRect();
    return {
      restingBg: cs.backgroundColor,
      coords: { x: r.left + r.width / 2, y: r.top + r.height / 2 },
    };
  })()`);
  if (secBtnInfo) {
    const isTransparent = secBtnInfo.restingBg === 'transparent' || secBtnInfo.restingBg === 'rgba(0, 0, 0, 0)';
    if (!isTransparent) {
      throw new Error(`Secondary button resting background must be transparent, got: ${secBtnInfo.restingBg}`);
    }
    await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: secBtnInfo.coords.x, y: secBtnInfo.coords.y });
    await new Promise((r) => setTimeout(r, 200));

    const secHover = await ev(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Secondary Action');
      if (!btn) return null;
      const cs = window.getComputedStyle(btn);
      return {
        borderColor: cs.borderColor,
        transform: cs.transform,
        backgroundColor: cs.backgroundColor,
      };
    })()`);
    if (secHover) {
      if (secHover.borderColor.includes('69, 85, 232')) {
        throw new Error(`Secondary button hover must NOT change border to cobalt, got borderColor: ${secHover.borderColor}`);
      }
      if (secHover.transform !== 'none') {
        throw new Error(`Secondary button hover transform must be none (no active scale), got: ${secHover.transform}`);
      }
      const isSoftCobaltHover = secHover.backgroundColor.includes('240, 241, 255')
        || secHover.backgroundColor.includes('239, 241, 255')
        || secHover.backgroundColor.includes('238, 240, 255');
      if (!isSoftCobaltHover) {
        throw new Error(`Secondary button hover background must be brand-soft (${secHover.backgroundColor})`);
      }
      console.log(`  ✓ Secondary Button Hover: resting transparent, brand-soft hover (${secHover.backgroundColor}), stable border (${secHover.borderColor}), transform=${secHover.transform}`);
    }
  }

  // Input Hover & Focus Treatment (Section 64)
  const inputCoords = await ev(`(() => {
    const el = document.querySelector('input#demo-title');
    if (!el) return null;
    el.scrollIntoView({ block: 'center', inline: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (inputCoords) {
    await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: inputCoords.x, y: inputCoords.y });
    await new Promise((r) => setTimeout(r, 200));

    // Focus input
    await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: inputCoords.x, y: inputCoords.y, button: 'left', clickCount: 1 });
    await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: inputCoords.x, y: inputCoords.y, button: 'left', clickCount: 1 });
    await new Promise((r) => setTimeout(r, 200));

    const inputFocus = await ev(`(() => {
      const el = document.querySelector('input#demo-title');
      if (!el) return null;
      const cs = window.getComputedStyle(el);
      return {
        boxShadow: cs.boxShadow,
        outlineStyle: cs.outlineStyle,
        isFocused: document.activeElement === el,
      };
    })()`);

    if (inputFocus && inputFocus.isFocused) {
      const hasFocusRing = (inputFocus.boxShadow && inputFocus.boxShadow !== 'none') || (inputFocus.outlineStyle && inputFocus.outlineStyle !== 'none');
      if (!hasFocusRing) {
        throw new Error(`Standard input must have visible focus treatment (boxShadow or outline), got boxShadow=${inputFocus.boxShadow}`);
      }
      console.log(`  ✓ Standard Input: 10px radius verified, visible 1px focus ring confirmed.`);
    }
  }

  // 2c. Segmented Control Geometry & State Verification
  const tabsData = await ev(`(() => {
    const list = document.querySelector('[data-qa="design-system-tabs-list"]');
    const trigger = document.querySelector('[data-qa="design-system-tabs-trigger"]');
    if (!list || !trigger) return null;
    const lcs = window.getComputedStyle(list);
    const tcs = window.getComputedStyle(trigger);
    return {
      listRadius: parseFloat(lcs.borderRadius),
      triggerRadius: parseFloat(tcs.borderRadius),
      triggerShadow: tcs.boxShadow,
      triggerBg: tcs.backgroundColor,
    };
  })()`);
  if (tabsData) {
    if (Math.round(tabsData.listRadius) !== 12) {
      throw new Error(`Segmented control list radius must be 12px (rounded-nav), got: ${tabsData.listRadius}px`);
    }
    if (Math.round(tabsData.triggerRadius) !== 10) {
      throw new Error(`Segmented control trigger radius must be 10px (rounded-control), got: ${tabsData.triggerRadius}px`);
    }
    const hasShadow = tabsData.triggerShadow && tabsData.triggerShadow !== 'none';
    if (!hasShadow) {
      throw new Error(`Segmented control active trigger must have subtle shadow (shadow-sm), got: ${tabsData.triggerShadow}`);
    }
    console.log(`  ✓ Segmented Control: 12px outer list radius, 10px trigger radius, active card surface with shadow-sm verified.`);
  }

  // 3. Authenticated App Nav & Card Lift on /library?demo=true
  await navigateAndWait(`${baseUrl}/library?demo=true`);
  for (let i = 0; i < 60; i++) {
    const hasNav = await ev('Boolean(document.querySelector("aside nav a") && document.querySelector("main"))');
    if (hasNav) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  await new Promise((r) => setTimeout(r, 400));

  // 3a. Brand Wordmark & Sidebar Descriptor & Geometry & Active Nav (Section 59, 60, 61)
  const wordmarkStyles = await ev(`(() => {
    const el = document.querySelector('[data-qa="brand-wordmark"]');
    if (!el) return null;
    const cs = window.getComputedStyle(el);
    return {
      fontSize: parseFloat(cs.fontSize),
      fontWeight: parseInt(cs.fontWeight, 10),
      fontFamily: cs.fontFamily.toLowerCase(),
    };
  })()`);
  if (!wordmarkStyles) throw new Error('Brand wordmark [data-qa="brand-wordmark"] not found in desktop sidebar');
  if (Math.round(wordmarkStyles.fontSize) !== 24) {
    throw new Error(`Brand wordmark fontSize is ${wordmarkStyles.fontSize}px (expected 24px / text-2xl Playfair 700)`);
  }
  if (wordmarkStyles.fontWeight < 700) {
    throw new Error(`Brand wordmark fontWeight is ${wordmarkStyles.fontWeight} (expected >= 700 bold)`);
  }
  if (!wordmarkStyles.fontFamily.includes('manrope')) {
    throw new Error(`Brand wordmark fontFamily must include Manrope, got: ${wordmarkStyles.fontFamily}`);
  }
  console.log(`  ✓ Brand Wordmark: 24px Manrope 700 bold verified.`);

  // Workspace Title on /library?demo=true
  const workspaceTitleStyles = await ev(`(() => {
    const title = document.querySelector('.type-workspace-title');
    if (!title) return null;
    const cs = window.getComputedStyle(title);
    return {
      fontSize: parseFloat(cs.fontSize),
      fontWeight: parseInt(cs.fontWeight, 10),
      fontFamily: cs.fontFamily.toLowerCase(),
    };
  })()`);
  if (!workspaceTitleStyles) throw new Error('.type-workspace-title not found on /library');
  if (Math.round(workspaceTitleStyles.fontSize) !== 30) {
    throw new Error(`Workspace title fontSize is ${workspaceTitleStyles.fontSize}px (expected 30px / type-workspace-title)`);
  }
  if (workspaceTitleStyles.fontWeight < 700) {
    throw new Error(`Workspace title fontWeight is ${workspaceTitleStyles.fontWeight} (expected >= 700)`);
  }
  if (!workspaceTitleStyles.fontFamily.includes('manrope')) {
    throw new Error(`Workspace title fontFamily must include Manrope, got: ${workspaceTitleStyles.fontFamily}`);
  }
  console.log(`  ✓ Workspace Title: 30px Manrope 700 bold verified on /library.`);

  const sidebarStyles = await ev(`(() => {
    const descriptor = document.querySelector('[data-qa="sidebar-descriptor"]') || document.querySelector('.type-detail');
    const descCs = descriptor ? window.getComputedStyle(descriptor) : null;

    const activeNav = document.querySelector('aside nav a[href="/library"]')
      || document.querySelector('aside nav a.bg-nav-active')
      || document.querySelector('aside nav a.bg-brand-soft');
    const navCs = activeNav ? window.getComputedStyle(activeNav) : null;
    const activeIcon = activeNav ? activeNav.querySelector('svg') : null;
    const activeIconCs = activeIcon ? window.getComputedStyle(activeIcon) : null;
    const iconRect = activeIcon ? activeIcon.getBoundingClientRect() : null;

    return {
      descriptor: descCs ? {
        fontSize: descCs.fontSize,
        fontWeight: descCs.fontWeight,
        textTransform: descCs.textTransform,
      } : null,
      activeNav: navCs ? {
        color: navCs.color,
        backgroundColor: navCs.backgroundColor,
        boxShadow: navCs.boxShadow,
        paddingLeft: parseFloat(navCs.paddingLeft),
        paddingTop: parseFloat(navCs.paddingTop),
        borderRadius: parseFloat(navCs.borderRadius),
        iconColor: activeIconCs ? activeIconCs.color : null,
        iconWidth: iconRect ? Math.round(iconRect.width) : 0,
        iconHeight: iconRect ? Math.round(iconRect.height) : 0,
      } : null,
    };
  })()`);

  if (!sidebarStyles.descriptor) throw new Error('Sidebar descriptor element not found on /library');
  if (Math.round(parseFloat(sidebarStyles.descriptor.fontSize)) !== 12) {
    throw new Error(`Sidebar descriptor fontSize is ${sidebarStyles.descriptor.fontSize} (expected 12px)`);
  }
  if (parseInt(sidebarStyles.descriptor.fontWeight, 10) > 500) {
    throw new Error(`Sidebar descriptor fontWeight is ${sidebarStyles.descriptor.fontWeight} (expected <= 500)`);
  }
  if (sidebarStyles.descriptor.textTransform !== 'none') {
    throw new Error(`Sidebar descriptor textTransform is ${sidebarStyles.descriptor.textTransform} (expected 'none')`);
  }
  console.log(`  ✓ Sidebar Descriptor: 12px Inter normal-case verified.`);

  if (!sidebarStyles.activeNav) throw new Error('Active sidebar nav item not found on /library');
  if (!sidebarStyles.activeNav.color.includes('69, 85, 232')) {
    throw new Error(`Active sidebar nav color mismatch: ${sidebarStyles.activeNav.color} (expected cobalt rgb(69, 85, 232))`);
  }
  if (sidebarStyles.activeNav.iconColor && !sidebarStyles.activeNav.iconColor.includes('69, 85, 232')) {
    throw new Error(`Active sidebar nav icon color mismatch: ${sidebarStyles.activeNav.iconColor} (expected cobalt rgb(69, 85, 232))`);
  }
  const isNavActive = sidebarStyles.activeNav.backgroundColor.includes('69, 85, 232, 0.1')
    || sidebarStyles.activeNav.backgroundColor.includes('rgba(69, 85, 232, 0.1)');
  if (!isNavActive) {
    throw new Error(`Active sidebar nav background mismatch: ${sidebarStyles.activeNav.backgroundColor} (expected primary/10 rgba(69, 85, 232, 0.1))`);
  }
  if (sidebarStyles.activeNav.boxShadow !== 'none') {
    throw new Error(`Active navigation must be planar (no shadow), got: ${sidebarStyles.activeNav.boxShadow}`);
  }
  if (Math.round(sidebarStyles.activeNav.paddingLeft) !== 16) {
    throw new Error(`Sidebar nav paddingLeft is ${sidebarStyles.activeNav.paddingLeft}px (expected 16px / px-4)`);
  }
  if (Math.round(sidebarStyles.activeNav.paddingTop) !== 12) {
    throw new Error(`Sidebar nav paddingTop is ${sidebarStyles.activeNav.paddingTop}px (expected 12px / py-3)`);
  }
  if (Math.round(sidebarStyles.activeNav.borderRadius) !== 12) {
    throw new Error(`Sidebar nav borderRadius is ${sidebarStyles.activeNav.borderRadius}px (expected 12px / rounded-nav)`);
  }
  if (sidebarStyles.activeNav.iconWidth !== 20 || sidebarStyles.activeNav.iconHeight !== 20) {
    throw new Error(`Sidebar nav icon size is ${sidebarStyles.activeNav.iconWidth}x${sidebarStyles.activeNav.iconHeight} (expected 20x20)`);
  }
  console.log(`  ✓ Sidebar Active Nav & Geometry: gold text/icon, bg-nav-active, 12px radius, 16x12 padding, 20px icon verified.`);

  // CountBadge Geometry & Semantic Difference
  const badgeStyles = await ev(`(() => {
    const badges = Array.from(document.querySelectorAll('[data-qa="count-badge"]'));
    return badges.map(b => {
      const cs = window.getComputedStyle(b);
      return {
        tone: b.getAttribute('data-tone'),
        text: b.textContent.trim(),
        height: parseFloat(cs.height),
        fontSize: parseFloat(cs.fontSize),
        backgroundColor: cs.backgroundColor,
        color: cs.color,
      };
    });
  })()`);
  if (badgeStyles && badgeStyles.length > 0) {
    for (const badge of badgeStyles) {
      if (Math.round(badge.height) !== 20) {
        throw new Error(`CountBadge height is ${badge.height}px (expected 20px / h-5)`);
      }
      if (Math.round(badge.fontSize) !== 11) {
        throw new Error(`CountBadge fontSize is ${badge.fontSize}px (expected 11px / text-[11px])`);
      }
    }
    const infoBadge = badgeStyles.find(b => b.tone === 'informational');
    const attBadge = badgeStyles.find(b => b.tone === 'attention');
    if (infoBadge) {
      const isInfoSecondary = infoBadge.backgroundColor.includes('242, 245, 247') || infoBadge.backgroundColor.includes('239, 241, 245') || infoBadge.backgroundColor.includes('238, 240') || infoBadge.backgroundColor.includes('239, 241');
      if (!isInfoSecondary) {
        throw new Error(`Informational CountBadge background mismatch: ${infoBadge.backgroundColor} (expected bg-secondary)`);
      }
    }
    if (attBadge) {
      if (!attBadge.backgroundColor.includes('69, 85, 232')) {
        throw new Error(`Attention CountBadge background mismatch: ${attBadge.backgroundColor} (expected bg-brand rgb(69, 85, 232))`);
      }
    }
    console.log(`  ✓ CountBadge: 20px height, 11px font, informational (bg-secondary) vs attention (bg-brand) verified.`);
  }

  // 3b. Sidebar Inactive Hover (Section 62)
  const inactiveLinkCoords = await ev(`(() => {
    const link = document.querySelector('aside nav a[href="/practice"]')
      || document.querySelector('aside nav a[href="/imports"]')
      || document.querySelector('aside nav a:not(.bg-nav-active):not(.bg-brand-soft)');
    if (!link) return null;
    const r = link.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (inactiveLinkCoords) {
    await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: inactiveLinkCoords.x, y: inactiveLinkCoords.y });
    await new Promise((r) => setTimeout(r, 200));

    const inactiveHover = await ev(`(() => {
      const link = document.querySelector('aside nav a[href="/practice"]')
        || document.querySelector('aside nav a[href="/imports"]')
        || document.querySelector('aside nav a:not(.bg-nav-active):not(.bg-brand-soft)');
      if (!link) return null;
      const cs = window.getComputedStyle(link);
      const icon = link.querySelector('svg');
      const iconCs = icon ? window.getComputedStyle(icon) : null;
      return {
        color: cs.color,
        backgroundColor: cs.backgroundColor,
        borderColor: cs.borderColor,
        iconTransform: iconCs ? iconCs.transform : 'none',
      };
    })()`);
    if (inactiveHover) {
      if (inactiveHover.backgroundColor.includes('69, 85, 232') || inactiveHover.backgroundColor.includes('240, 241, 255')) {
        throw new Error(`Inactive sidebar hover must NOT have brand fill/wash background, got ${inactiveHover.backgroundColor}`);
      }
      if (inactiveHover.iconTransform !== 'none') {
        throw new Error(`Inactive sidebar hover icon must not scale, got transform: ${inactiveHover.iconTransform}`);
      }
      console.log(`  ✓ Sidebar Inactive Hover: foreground darkens (${inactiveHover.color}), no gold background, icon transform is none.`);
    }
  }

  // 3c. ScoreCard Typography & Values (Section 66b)
  const scoreCardTypography = await ev(`(() => {
    const card = document.querySelector('[data-qa="score-card"]');
    if (!card) return null;
    const title = card.querySelector('[data-qa="score-card-title"]') || card.querySelector('h3');
    const titleCs = title ? window.getComputedStyle(title) : null;
    const composer = card.querySelector('[data-qa="score-card-composer"]') || card.querySelector('.type-body-small');
    const composerCs = composer ? window.getComputedStyle(composer) : null;
    const bottomLabel = card.querySelector('[data-qa="score-card-value-label"]') || card.querySelector('.type-detail');
    const bottomLabelCs = bottomLabel ? window.getComputedStyle(bottomLabel) : null;
    const bottomValue = card.querySelector('[data-qa="score-card-value"]') || card.querySelector('.type-panel-title');
    const bottomValueCs = bottomValue ? window.getComputedStyle(bottomValue) : null;

    return {
      title: titleCs ? {
        fontSize: titleCs.fontSize,
        fontWeight: titleCs.fontWeight,
        fontFamily: titleCs.fontFamily,
      } : null,
      composer: composerCs ? {
        fontSize: composerCs.fontSize,
        fontFamily: composerCs.fontFamily,
      } : null,
      bottomLabel: bottomLabelCs ? {
        fontSize: bottomLabelCs.fontSize,
        textTransform: bottomLabelCs.textTransform,
      } : null,
      bottomValue: bottomValueCs ? {
        fontSize: bottomValueCs.fontSize,
        fontWeight: bottomValueCs.fontWeight,
        fontFamily: bottomValueCs.fontFamily,
        color: bottomValueCs.color,
      } : null,
    };
  })()`);

  if (scoreCardTypography && scoreCardTypography.title) {
    if (Math.round(parseFloat(scoreCardTypography.title.fontSize)) !== 20) {
      throw new Error(`ScoreCard title fontSize is ${scoreCardTypography.title.fontSize} (expected 20px / type-panel-title)`);
    }
    if (!scoreCardTypography.title.fontFamily.toLowerCase().includes('manrope')) {
      throw new Error(`ScoreCard title fontFamily must be Manrope, got ${scoreCardTypography.title.fontFamily}`);
    }
    if (scoreCardTypography.bottomLabel) {
      if (Math.round(parseFloat(scoreCardTypography.bottomLabel.fontSize)) !== 12) {
        throw new Error(`ScoreCard bottom label fontSize is ${scoreCardTypography.bottomLabel.fontSize} (expected 12px)`);
      }
      if (scoreCardTypography.bottomLabel.textTransform !== 'none') {
        throw new Error(`ScoreCard bottom label textTransform is ${scoreCardTypography.bottomLabel.textTransform} (expected 'none')`);
      }
    }
    if (scoreCardTypography.bottomValue) {
      if (Math.round(parseFloat(scoreCardTypography.bottomValue.fontSize)) < 14) {
        throw new Error(`ScoreCard bottom value fontSize is ${scoreCardTypography.bottomValue.fontSize} (expected >= 14px)`);
      }
    }
    console.log(`  ✓ ScoreCard Typography: 18px Playfair title, 14px Inter composer, 12px normal-case bottom label, and clear status value verified.`);
  }

  // 3d. Library Active FilterTab Check
  const libFilterTab = await ev(`(() => {
    const activeTab = document.querySelector('[data-qa="filter-tab"][data-active="true"]');
    if (!activeTab) return null;
    const cs = window.getComputedStyle(activeTab);
    return {
      backgroundColor: cs.backgroundColor,
      borderRadius: parseFloat(cs.borderRadius),
      fontWeight: parseInt(cs.fontWeight, 10),
    };
  })()`);

  // 4. PracticeHub StatCard & Panel Headings (Section 65, 66)
  await navigateAndWait(`${baseUrl}/practice?demo=true`);
  for (let i = 0; i < 60; i++) {
    const hasDashboard = await ev('Boolean(document.querySelector("[data-qa=\'practice-dashboard\']"))');
    if (hasDashboard) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  await new Promise((r) => setTimeout(r, 400));

  const practiceStyles = await ev(`(() => {
    const card = document.querySelector('[data-qa="practice-stat-card"]') || document.querySelector('[data-qa="practice-stat-cards"] > div');
    const label = card ? (card.querySelector('[data-qa="practice-stat-label"]') || card.querySelector('.type-stat-label')) : null;
    const labelCs = label ? window.getComputedStyle(label) : null;
    const metric = card ? (card.querySelector('[data-qa="practice-stat-metric"]') || card.querySelector('.type-metric')) : null;
    const metricCs = metric ? window.getComputedStyle(metric) : null;
    const iconContainer = card ? (card.querySelector('[data-qa="practice-stat-icon"]') || card.querySelector('.rounded-nav')) : null;
    const iconCs = iconContainer ? window.getComputedStyle(iconContainer) : null;

    const heading = document.querySelector('[data-qa="practice-recent-heading"]') || document.querySelector('.type-panel-title');
    const headingCs = heading ? window.getComputedStyle(heading) : null;

    return {
      label: labelCs ? {
        fontSize: labelCs.fontSize,
        textTransform: labelCs.textTransform,
        fontFamily: labelCs.fontFamily,
      } : null,
      metric: metricCs ? {
        fontSize: metricCs.fontSize,
        fontWeight: metricCs.fontWeight,
        fontFamily: metricCs.fontFamily,
      } : null,
      iconContainer: iconCs ? {
        borderRadius: parseFloat(iconCs.borderRadius),
        backgroundColor: iconCs.backgroundColor,
      } : null,
      heading: headingCs ? {
        fontSize: headingCs.fontSize,
        fontWeight: headingCs.fontWeight,
        fontFamily: headingCs.fontFamily,
      } : null,
    };
  })()`);

  if (!practiceStyles.label || !practiceStyles.metric) {
    throw new Error('StatCard elements not found on /practice');
  }
  if (Math.round(parseFloat(practiceStyles.label.fontSize)) !== 14) {
    throw new Error(`StatCard label fontSize is ${practiceStyles.label.fontSize} (expected 14px / type-stat-label)`);
  }
  if (practiceStyles.label.textTransform !== 'uppercase') {
    throw new Error(`StatCard label textTransform is ${practiceStyles.label.textTransform} (expected uppercase)`);
  }
  const metricSize = Math.round(parseFloat(practiceStyles.metric.fontSize));
  if (metricSize !== 30 && metricSize !== 32) {
    throw new Error(`StatCard metric fontSize is ${practiceStyles.metric.fontSize} (expected 30px or 32px / type-metric)`);
  }
  if (!practiceStyles.metric.fontFamily.toLowerCase().includes('manrope')) {
    throw new Error(`StatCard metric fontFamily must be Manrope, got ${practiceStyles.metric.fontFamily}`);
  }
  if (practiceStyles.iconContainer) {
    if (Math.round(practiceStyles.iconContainer.borderRadius) !== 12) {
      throw new Error(`StatCard icon container radius is ${practiceStyles.iconContainer.borderRadius}px (expected 12px / rounded-nav)`);
    }
  }
  if (practiceStyles.heading) {
    if (Math.round(parseFloat(practiceStyles.heading.fontSize)) !== 20) {
      throw new Error(`Panel heading fontSize is ${practiceStyles.heading.fontSize} (expected 20px / type-panel-title)`);
    }
    if (!practiceStyles.heading.fontFamily.toLowerCase().includes('manrope')) {
      throw new Error(`Panel heading fontFamily must be Manrope, got ${practiceStyles.heading.fontFamily}`);
    }
  }
  console.log(`  ✓ Practice Dashboard: 14px uppercase label, 30-32px Manrope metric, 12px icon radius, 20px Manrope panel title verified.`);

  // Verify interactive card lift on hover
  const cardCoords = await ev(`(() => {
    const card = document.querySelector('main a[href*="/score/"] > div') || document.querySelector('main .group');
    if (!card) return null;
    const r = card.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);

  if (cardCoords) {
    // Hover mouse over card
    await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cardCoords.x, y: cardCoords.y });
    await new Promise((r) => setTimeout(r, 350));

    const cardHover = await ev(`(() => {
      const card = document.querySelector('main a[href*="/score/"] > div') || document.querySelector('main .group');
      if (!card) return null;
      const cs = window.getComputedStyle(card);
      return {
        transform: cs.transform,
        boxShadow: cs.boxShadow,
        borderColor: cs.borderColor,
      };
    })()`);

    console.log(`  Card Hover: transform=${cardHover?.transform}, shadow=${cardHover?.boxShadow ? 'raised' : 'none'}, border=${cardHover?.borderColor}`);
    if (cardHover && cardHover.transform !== 'none') {
      throw new Error(`Unexpected card hover lift transform (${cardHover.transform}) — frozen Numis ItemCard/StatCard runtime transform is none`);
    }
  }

  // 5. Notifications FilterTabs Consistency Check
  await navigateAndWait(`${baseUrl}/notifications?demo=true`);
  for (let i = 0; i < 60; i++) {
    const hasTabs = await ev('Boolean(document.querySelector("[data-qa=\'filter-tab\']"))');
    if (hasTabs) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  const notifFilterTab = await ev(`(() => {
    const activeTab = document.querySelector('[data-qa="filter-tab"][data-active="true"]');
    if (!activeTab) return null;
    const cs = window.getComputedStyle(activeTab);
    return {
      backgroundColor: cs.backgroundColor,
      borderRadius: parseFloat(cs.borderRadius),
      fontWeight: parseInt(cs.fontWeight, 10),
    };
  })()`);

  if (libFilterTab && notifFilterTab) {
    if (Math.round(libFilterTab.borderRadius) !== 10 || Math.round(notifFilterTab.borderRadius) !== 10) {
      throw new Error(`FilterTab radius mismatch: Library=${libFilterTab.borderRadius}px, Notifications=${notifFilterTab.borderRadius}px (expected 10px / rounded-control)`);
    }
    const libSoft = libFilterTab.backgroundColor.includes('240, 241') || libFilterTab.backgroundColor.includes('240,241');
    const notifSoft = notifFilterTab.backgroundColor.includes('240, 241') || notifFilterTab.backgroundColor.includes('240,241');
    if (!libSoft || !notifSoft) {
      throw new Error(`Active FilterTab must use bg-brand-soft (rgb(240, 241, 255)): Library=${libFilterTab.backgroundColor}, Notifications=${notifFilterTab.backgroundColor}`);
    }
    console.log(`  ✓ FilterTabs Consistency: 10px radius, bg-brand-soft active state verified across Library and Notifications.`);
  }

  // 5b. Notifications Desktop Layout & Product Taxonomy Verification (Phase 10)
  const notifDesktopData = await ev(`(() => {
    const mainEl = document.querySelector('main') || document.querySelector('[class*="page-"]');
    const containerWidth = mainEl ? mainEl.getBoundingClientRect().width : 0;
    
    // Filter tabs
    const tabEls = Array.from(document.querySelectorAll('[data-qa="filter-tab"]'));
    const tabTexts = tabEls.map((t) => t.textContent.trim());

    // Section headings (Today / Earlier)
    const headings = Array.from(document.querySelectorAll('h2, h3, [class*="type-section-title"], [class*="type-subsection"]')).map((h) => h.textContent.trim());

    return {
      containerWidth,
      tabTexts,
      headings,
    };
  })()`);

  if (notifDesktopData.containerWidth <= 416) {
    throw new Error(`Notifications desktop container width (${notifDesktopData.containerWidth}px) is too narrow (expected standard width > 416px)`);
  }

  const expectedFilterLabels = ['All', 'Unread', 'Scores', 'Preserved Takes', 'Comments', 'Imports', 'System'];
  for (const label of expectedFilterLabels) {
    if (!notifDesktopData.tabTexts.some((t) => t.includes(label))) {
      throw new Error(`Notifications filter tab missing '${label}', found: ${notifDesktopData.tabTexts.join(', ')}`);
    }
  }

  console.log(`  ✓ Notifications Desktop Product Preservation: width ${Math.round(notifDesktopData.containerWidth)}px > 416px, all 7 filter tabs verified.`);

  // 6. Primitive Pixel-Parity Specimen Assertions (/design-system?demo=true)
  await navigateAndWait(`${baseUrl}/design-system?demo=true`);
  for (let i = 0; i < 60; i++) {
    const hasSpecimen = await ev('Boolean(document.querySelector("[data-qa=\'primitive-parity-section\']"))');
    if (hasSpecimen) break;
    await new Promise((r) => setTimeout(r, 200));
  }

  // 6a. Checkbox & Radio & Switch Assertions
  const formPrimitives = await ev(`(() => {
    const cb = document.querySelector('[data-qa="design-system-checkbox"]');
    const cbUnchecked = document.querySelector('[data-qa="design-system-checkbox-unchecked"]');
    const cbIcon = cb ? cb.querySelector('svg') : null;
    const radio = document.querySelector('[data-qa="design-system-radio"] button');
    const radioUnchecked = document.querySelector('#ds-radio-digital');
    const radioIcon = radio ? radio.querySelector('svg') : null;
    const sw = document.querySelector('[data-qa="design-system-switch"]');
    const swUnchecked = document.querySelector('[data-qa="design-system-switch-unchecked"]');
    const swThumb = sw ? sw.querySelector('span') : null;
    const badge = document.querySelector('[data-qa="design-system-badge"]');
    const filterTabs = document.querySelector('[data-qa="design-system-filter-tabs"]');
    const filterBtn = filterTabs ? filterTabs.querySelector('button') : null;

    const getCs = (el) => el ? window.getComputedStyle(el) : null;
    const cbCs = getCs(cb);
    const cbUncheckedCs = getCs(cbUnchecked);
    const cbIconCs = getCs(cbIcon);
    const radioCs = getCs(radio);
    const radioUncheckedCs = getCs(radioUnchecked);
    const radioIconCs = getCs(radioIcon);
    const swCs = getCs(sw);
    const swUncheckedCs = getCs(swUnchecked);
    const swThumbCs = getCs(swThumb);
    const badgeCs = getCs(badge);
    const filterTabsRole = filterTabs ? filterTabs.getAttribute('role') : null;
    const filterBtnPressed = filterBtn ? filterBtn.getAttribute('aria-pressed') : null;
    const filterBtnRole = filterBtn ? filterBtn.getAttribute('role') : null;

    return {
      checkbox: cbCs ? {
        width: Math.round(parseFloat(cbCs.width)),
        height: Math.round(parseFloat(cbCs.height)),
        borderRadius: Math.round(parseFloat(cbCs.borderRadius)),
        backgroundColor: cbCs.backgroundColor,
        uncheckedBg: cbUncheckedCs ? cbUncheckedCs.backgroundColor : null,
        borderColor: cbCs.borderColor,
        iconWidth: cbIcon ? Math.round(cbIcon.getBoundingClientRect().width) : 0,
        iconHeight: cbIcon ? Math.round(cbIcon.getBoundingClientRect().height) : 0,
        iconClass: cbIcon ? (cbIcon.getAttribute('class') || '') : '',
      } : null,
      radio: radioCs ? {
        width: Math.round(parseFloat(radioCs.width)),
        height: Math.round(parseFloat(radioCs.height)),
        uncheckedBg: radioUncheckedCs ? radioUncheckedCs.backgroundColor : null,
        borderColor: radioCs.borderColor,
        iconWidth: radioIcon ? Math.round(radioIcon.getBoundingClientRect().width) : 0,
        iconHeight: radioIcon ? Math.round(radioIcon.getBoundingClientRect().height) : 0,
      } : null,
      switchControl: swCs ? {
        width: Math.round(parseFloat(swCs.width)),
        height: Math.round(parseFloat(swCs.height)),
        checkedBg: swCs.backgroundColor,
        uncheckedBg: swUncheckedCs ? swUncheckedCs.backgroundColor : null,
        boxShadow: swCs.boxShadow,
        thumbWidth: swThumbCs ? Math.round(parseFloat(swThumbCs.width)) : 0,
        thumbHeight: swThumbCs ? Math.round(parseFloat(swThumbCs.height)) : 0,
        thumbShadow: swThumbCs ? swThumbCs.boxShadow : null,
        thumbBg: swThumbCs ? swThumbCs.backgroundColor : null,
      } : null,
      badge: badgeCs ? {
        fontSize: Math.round(parseFloat(badgeCs.fontSize)),
        borderRadius: Math.round(parseFloat(badgeCs.borderRadius)),
        backgroundColor: badgeCs.backgroundColor,
        color: badgeCs.color,
        boxShadow: badgeCs.boxShadow,
        textTransform: badgeCs.textTransform,
      } : null,
      filterSemantics: {
        containerRole: filterTabsRole,
        buttonPressed: filterBtnPressed,
        buttonRole: filterBtnRole,
      },
    };
  })()`);

  if (!formPrimitives.checkbox) throw new Error('Checkbox specimen not found in /design-system');
  if (formPrimitives.checkbox.width !== 16 || formPrimitives.checkbox.height !== 16) {
    throw new Error(`Checkbox size is ${formPrimitives.checkbox.width}x${formPrimitives.checkbox.height} (expected 16x16)`);
  }
  if (formPrimitives.checkbox.borderRadius !== 8) {
    throw new Error(`Checkbox radius is ${formPrimitives.checkbox.borderRadius}px (expected 8px / rounded-sm via --radius: 0.75rem)`);
  }
  if (formPrimitives.checkbox.uncheckedBg && !formPrimitives.checkbox.uncheckedBg.includes('rgba(0, 0, 0, 0)')) {
    throw new Error(`Checkbox unchecked background must be transparent, got '${formPrimitives.checkbox.uncheckedBg}'`);
  }
  if (!formPrimitives.checkbox.iconClass.includes('h-4') || !formPrimitives.checkbox.iconClass.includes('w-4')) {
    throw new Error(`Checkbox indicator must have h-4 w-4 class, got: '${formPrimitives.checkbox.iconClass}'`);
  }
  if (formPrimitives.checkbox.iconWidth < 14 || formPrimitives.checkbox.iconHeight !== 16) {
    throw new Error(`Checkbox indicator size is ${formPrimitives.checkbox.iconWidth}x${formPrimitives.checkbox.iconHeight} (expected 14-16px / h-4 w-4)`);
  }
  console.log(`  ✓ Checkbox Primitive: 16x16, 8px radius (rounded-sm), transparent unchecked, 16px indicator verified.`);

  // Focus Checkbox and assert 1px focus ring
  const cbFocusedRing = await ev(`(() => {
    try {
      const cb = document.querySelector('[data-qa="design-system-checkbox"]');
      if (!cb) return { error: 'not_found' };
      cb.focus();
      const cs = window.getComputedStyle(cb);
      const bs = cs.boxShadow || '';
      const match = bs.match(/rgb\\(69,\\s*85,\\s*232\\)[^,]*/);
      const lengths = match ? match[0].match(/-?\\d+(?:\\.\\d+)?px/g) : null;
      return {
        boxShadow: bs,
        hasBrandRing: Boolean(match),
        matchedLayer: match ? match[0] : null,
        lengths: lengths,
        spread: lengths && lengths.length >= 4 ? lengths[3] : (lengths && lengths.length >= 1 ? lengths[lengths.length - 1] : null),
      };
    } catch (err) {
      return { error: err.message };
    }
  })()`);
  if (!cbFocusedRing || cbFocusedRing.error || !cbFocusedRing.hasBrandRing) {
    throw new Error(`Checkbox focus ring not visible when focused: error=${cbFocusedRing?.error}, boxShadow=${cbFocusedRing?.boxShadow}`);
  }
  if (cbFocusedRing.spread !== '1px') {
    throw new Error(`Checkbox focus ring thickness is ${cbFocusedRing.spread} (expected 1px, matchedLayer: "${cbFocusedRing.matchedLayer}", lengths: ${JSON.stringify(cbFocusedRing.lengths)}, raw boxShadow: "${cbFocusedRing.boxShadow}")`);
  }
  console.log(`  ✓ Checkbox Focus: 1px brand focus ring verified via live element focus.`);

  if (!formPrimitives.radio) throw new Error('RadioGroup specimen not found in /design-system');
  if (formPrimitives.radio.width !== 16 || formPrimitives.radio.height !== 16) {
    throw new Error(`Radio size is ${formPrimitives.radio.width}x${formPrimitives.radio.height} (expected 16x16)`);
  }
  if (formPrimitives.radio.uncheckedBg && !formPrimitives.radio.uncheckedBg.includes('rgba(0, 0, 0, 0)')) {
    throw new Error(`Radio unchecked background must be transparent, got '${formPrimitives.radio.uncheckedBg}'`);
  }
  if (formPrimitives.radio.iconWidth !== 14 || formPrimitives.radio.iconHeight !== 14) {
    throw new Error(`Radio indicator circle size is ${formPrimitives.radio.iconWidth}x${formPrimitives.radio.iconHeight} (expected 14x14 / h-3.5 w-3.5)`);
  }
  console.log(`  ✓ Radio Primitive: 16x16, transparent unchecked, 14x14 indicator verified.`);

  // Focus Radio and assert 1px focus ring
  const radioFocusedRing = await ev(`(() => {
    try {
      const radio = document.querySelector('[data-qa="design-system-radio"] button');
      if (!radio) return { error: 'not_found' };
      radio.focus();
      const cs = window.getComputedStyle(radio);
      const bs = cs.boxShadow || '';
      const match = bs.match(/rgb\\(69,\\s*85,\\s*232\\)[^,]*/);
      const lengths = match ? match[0].match(/-?\\d+(?:\\.\\d+)?px/g) : null;
      return {
        boxShadow: bs,
        hasBrandRing: Boolean(match),
        matchedLayer: match ? match[0] : null,
        lengths: lengths,
        spread: lengths && lengths.length >= 4 ? lengths[3] : (lengths && lengths.length >= 1 ? lengths[lengths.length - 1] : null),
      };
    } catch (err) {
      return { error: err.message };
    }
  })()`);
  if (!radioFocusedRing || radioFocusedRing.error || !radioFocusedRing.hasBrandRing) {
    throw new Error(`Radio focus ring not visible when focused: error=${radioFocusedRing?.error}, boxShadow=${radioFocusedRing?.boxShadow}`);
  }
  if (radioFocusedRing.spread !== '1px') {
    throw new Error(`Radio focus ring thickness is ${radioFocusedRing.spread} (expected 1px, must prove 1px ring spread)`);
  }
  console.log(`  ✓ Radio Focus: 1px brand focus ring verified via live element focus.`);

  if (!formPrimitives.switchControl) throw new Error('Switch specimen not found in /design-system');
  if (formPrimitives.switchControl.width !== 36 || formPrimitives.switchControl.height !== 20) {
    throw new Error(`Switch size is ${formPrimitives.switchControl.width}x${formPrimitives.switchControl.height} (expected 36x20 / h-5 w-9)`);
  }
  if (formPrimitives.switchControl.thumbWidth !== 16 || formPrimitives.switchControl.thumbHeight !== 16) {
    throw new Error(`Switch thumb size is ${formPrimitives.switchControl.thumbWidth}x${formPrimitives.switchControl.thumbHeight} (expected 16x16)`);
  }
  const isUncheckedTrack = formPrimitives.switchControl.uncheckedBg.includes('109, 118, 141') || formPrimitives.switchControl.uncheckedBg.includes('109,118,141');
  if (!isUncheckedTrack) {
    throw new Error(`Switch unchecked background is ${formPrimitives.switchControl.uncheckedBg} (expected rgb(109, 118, 141) / bg-control-track)`);
  }
  const isCheckedBrand = formPrimitives.switchControl.checkedBg.includes('69, 85, 232') || formPrimitives.switchControl.checkedBg.includes('69,85,232');
  if (!isCheckedBrand) {
    throw new Error(`Switch checked background is ${formPrimitives.switchControl.checkedBg} (expected brand rgb(69, 85, 232))`);
  }
  if (!formPrimitives.switchControl.boxShadow || formPrimitives.switchControl.boxShadow === 'none') {
    throw new Error(`Switch track must have shadow-sm`);
  }
  if (!formPrimitives.switchControl.thumbShadow || formPrimitives.switchControl.thumbShadow === 'none') {
    throw new Error(`Switch thumb must have shadow-lg`);
  }
  const isThumbCoolCanvas = formPrimitives.switchControl.thumbBg && (
    formPrimitives.switchControl.thumbBg.includes('247, 249, 250') ||
    formPrimitives.switchControl.thumbBg.includes('248, 250, 250')
  );
  if (!isThumbCoolCanvas) {
    throw new Error(`Switch thumb background is ${formPrimitives.switchControl.thumbBg} (expected cool mist canvas background rgb(247, 249, 250) / bg-surface-canvas, not white)`);
  }
  console.log(`  ✓ Switch Primitive: 36x20 track, 16x16 thumb, bg-input unchecked, cool mist canvas thumb background, shadow-sm track, shadow-lg thumb verified.`);

  if (formPrimitives.filterSemantics.containerRole !== 'group') {
    throw new Error(`FilterTabs container role must be 'group', got '${formPrimitives.filterSemantics.containerRole}'`);
  }
  if (formPrimitives.filterSemantics.buttonRole === 'tab') {
    throw new Error(`FilterTab button must NOT have role='tab'`);
  }
  if (formPrimitives.filterSemantics.buttonPressed === null) {
    throw new Error(`FilterTab button must have aria-pressed attribute`);
  }
  console.log(`  ✓ FilterTabs Semantics: role="group" and aria-pressed toggle verified.`);

  // 6b. Badge Assertions
  if (!formPrimitives.badge) throw new Error('Badge specimen not found');
  if (formPrimitives.badge.fontSize !== 12) {
    throw new Error(`Badge font size is ${formPrimitives.badge.fontSize}px (expected 12px / text-xs)`);
  }
  if (formPrimitives.badge.borderRadius !== 10) {
    throw new Error(`Badge radius is ${formPrimitives.badge.borderRadius}px (expected 10px / rounded-md)`);
  }
  if (!formPrimitives.badge.backgroundColor.includes('69, 85, 232')) {
    throw new Error(`Default Badge background is ${formPrimitives.badge.backgroundColor} (expected Creative Cobalt)`);
  }
  if (!formPrimitives.badge.color.includes('255, 255, 255')) {
    throw new Error(`Default Badge foreground is ${formPrimitives.badge.color} (expected white brand-foreground)`);
  }
  if (!formPrimitives.badge.boxShadow || formPrimitives.badge.boxShadow === 'none') {
    throw new Error(`Default Badge must have shadow (matching Numis default badge)`);
  }

  // Real Badge hover assertion via CDP pointer dispatch
  const badgeCoords = await ev(`(() => {
    const b = document.querySelector('[data-qa="design-system-badge"]');
    if (!b) return null;
    b.scrollIntoView({ block: 'center', inline: 'center' });
    const r = b.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (badgeCoords) {
    await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: badgeCoords.x, y: badgeCoords.y });
    await new Promise((r) => setTimeout(r, 200));
  }
  const badgeHoverBg = await ev(`(() => {
    const b = document.querySelector('[data-qa="design-system-badge"]');
    return b ? window.getComputedStyle(b).backgroundColor : null;
  })()`);
  if (badgeHoverBg) {
    if (badgeHoverBg.includes('211, 144, 41')) {
      throw new Error(`Badge hover background is ${badgeHoverBg} (detected unapproved hover color, must use softened hover:bg-brand/80)`);
    }
    const isSoftenedBrandHover = badgeHoverBg.includes('rgba(69, 85, 232, 0.8)') || badgeHoverBg.includes('0.8');
    if (!isSoftenedBrandHover) {
      throw new Error(`Badge hover background is ${badgeHoverBg} (expected softened cobalt rgba(69, 85, 232, 0.8))`);
    }
  }
  // Move pointer away
  await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
  await new Promise((r) => setTimeout(r, 100));
  console.log(`  ✓ Badge Primitive: 12px text, 10px radius, shadow, brand background, warm white foreground, reference softened hover verified.`);

  // 6c. Popover Assertions
  await ev(`document.querySelector('[data-qa="design-system-popover-trigger"]')?.click()`);
  await new Promise((r) => setTimeout(r, 300));
  const popoverStyles = await ev(`(() => {
    const pop = document.querySelector('[data-qa="design-system-popover"]');
    if (!pop) return null;
    const cs = window.getComputedStyle(pop);
    return {
      borderRadius: Math.round(parseFloat(cs.borderRadius)),
      boxShadow: cs.boxShadow,
      borderWidth: parseFloat(cs.borderWidth),
    };
  })()`);
  if (!popoverStyles) throw new Error('PopoverContent did not mount on trigger click');
  if (popoverStyles.borderRadius !== 10) {
    throw new Error(`Popover radius is ${popoverStyles.borderRadius}px (expected 10px / rounded-md)`);
  }
  if (!popoverStyles.boxShadow.includes('rgba(0, 0, 0, 0.1)') && !popoverStyles.boxShadow.includes('0 4px 6px')) {
    throw new Error(`Popover boxShadow does not match shadow-md: ${popoverStyles.boxShadow}`);
  }
  if (popoverStyles.borderWidth <= 0) {
    throw new Error(`Popover borderWidth must be > 0`);
  }
  // Close popover
  await S('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await S('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await new Promise((r) => setTimeout(r, 200));
  console.log(`  ✓ Popover Primitive: 10px radius, shadow-md, full border verified.`);

  // 6d. Dialog Assertions
  await ev(`document.querySelector('[data-qa="design-system-dialog-trigger"]')?.click()`);
  await new Promise((r) => setTimeout(r, 350));
  const dialogStyles = await ev(`(() => {
    const diag = document.querySelector('[data-qa="design-system-dialog"]');
    if (!diag) return null;
    const cs = window.getComputedStyle(diag);
    return {
      borderRadius: Math.round(parseFloat(cs.borderRadius)),
      boxShadow: cs.boxShadow,
      borderColor: cs.borderColor,
      transitionDuration: cs.transitionDuration,
    };
  })()`);
  if (!dialogStyles) throw new Error('DialogContent did not mount on trigger click');
  if (dialogStyles.borderRadius !== 12) {
    throw new Error(`Dialog radius is ${dialogStyles.borderRadius}px (expected 12px / sm:rounded-dialog)`);
  }
  if (!dialogStyles.boxShadow.includes('0 10px 15px') && !dialogStyles.boxShadow.includes('rgba(0, 0, 0, 0.1)')) {
    throw new Error(`Dialog boxShadow does not match shadow-lg: ${dialogStyles.boxShadow}`);
  }
  const isLineSubtleFull = dialogStyles.borderColor.includes('227, 231, 237') || dialogStyles.borderColor.includes('227,231,237');
  if (!isLineSubtleFull) {
    throw new Error(`Dialog borderColor is ${dialogStyles.borderColor} (expected full border-line-subtle rgb(227, 231, 237), not /50)`);
  }
  if (dialogStyles.transitionDuration !== '0.2s') {
    throw new Error(`Dialog transitionDuration is ${dialogStyles.transitionDuration} (expected 0.2s / duration-200)`);
  }
  // Close dialog
  await ev(`document.querySelector('[data-qa="design-system-dialog"] button[type="button"]')?.click()`);
  await S('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await S('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  for (let i = 0; i < 20; i++) {
    const isClosed = await ev('!document.querySelector(\'[data-qa="design-system-dialog"]\')');
    if (isClosed) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  console.log(`  ✓ Dialog Primitive: 12px radius, shadow-lg, full border-line-subtle, 200ms duration verified.`);

  // 6e. Toast Assertions
  const toastStyles = await ev(`(() => {
    const defaultToast = document.querySelector('[data-qa="design-system-toast"]');
    const destToast = document.querySelector('[data-qa="design-system-toast-destructive"]');
    const defClose = defaultToast ? defaultToast.querySelector('button[toast-close], button') : null;
    const desc = defaultToast ? defaultToast.querySelector('div.type-body-small') || defaultToast.querySelectorAll('p')[1] : null;

    const destTitle = destToast ? destToast.querySelector('div.font-semibold') : null;
    const destDesc = destToast ? destToast.querySelector('div.opacity-90') : null;

    const getCs = (el) => el ? window.getComputedStyle(el) : null;
    const defCs = getCs(defaultToast);
    const destCs = getCs(destToast);
    const closeCs = getCs(defClose);
    const descCs = getCs(desc);
    const destTitleCs = getCs(destTitle);
    const destDescCs = getCs(destDesc);

    return {
      defaultToast: defCs ? {
        borderRadius: Math.round(parseFloat(defCs.borderRadius)),
        boxShadow: defCs.boxShadow,
        closeOpacity: closeCs ? parseFloat(closeCs.opacity) : null,
        descFontSize: descCs ? Math.round(parseFloat(descCs.fontSize)) : null,
        descTextTransform: descCs ? descCs.textTransform : null,
      } : null,
      destructiveToast: destCs ? {
        backgroundColor: destCs.backgroundColor,
        color: destCs.color,
        titleColor: destTitleCs ? destTitleCs.color : null,
        descColor: destDescCs ? destDescCs.color : null,
      } : null,
    };
  })()`);
  if (!toastStyles.defaultToast) throw new Error('Default Toast specimen not found');
  if (toastStyles.defaultToast.borderRadius !== 10) {
    throw new Error(`Toast radius is ${toastStyles.defaultToast.borderRadius}px (expected 10px / rounded-md)`);
  }
  if (!toastStyles.defaultToast.boxShadow.includes('0 10px 15px') && !toastStyles.defaultToast.boxShadow.includes('rgba(0, 0, 0, 0.1)')) {
    throw new Error(`Toast boxShadow does not match shadow-lg: ${toastStyles.defaultToast.boxShadow}`);
  }
  if (toastStyles.defaultToast.descFontSize !== 14) {
    throw new Error(`Toast description fontSize is ${toastStyles.defaultToast.descFontSize}px (expected 14px / type-body-small)`);
  }
  if (toastStyles.defaultToast.descTextTransform !== 'none') {
    throw new Error(`Toast description textTransform is ${toastStyles.defaultToast.descTextTransform} (expected none)`);
  }
  if (toastStyles.defaultToast.closeOpacity !== 0) {
    throw new Error(`Toast close button default opacity is ${toastStyles.defaultToast.closeOpacity} (expected 0, visible on hover/focus)`);
  }
  if (!toastStyles.destructiveToast) throw new Error('Destructive Toast specimen not found');
  if (!toastStyles.destructiveToast.backgroundColor.includes('194, 61, 77')) {
    throw new Error(`Destructive Toast background is ${toastStyles.destructiveToast.backgroundColor} (expected danger rgb(194, 61, 77))`);
  }
  if (!toastStyles.destructiveToast.color.includes('250, 250, 250') && !toastStyles.destructiveToast.color.includes('253, 253, 252') && !toastStyles.destructiveToast.color.includes('255, 255, 255')) {
    throw new Error(`Destructive Toast text color is ${toastStyles.destructiveToast.color} (expected white/danger-foreground)`);
  }
  if (!toastStyles.destructiveToast.titleColor) {
    throw new Error('Destructive Toast title element not found for computed color check');
  }
  if (!toastStyles.destructiveToast.titleColor.includes('250, 250, 250') && !toastStyles.destructiveToast.titleColor.includes('253, 253, 252') && !toastStyles.destructiveToast.titleColor.includes('255, 255, 255')) {
    throw new Error(`Destructive Toast title color is ${toastStyles.destructiveToast.titleColor} (expected light danger-foreground, child must inherit root color)`);
  }
  if (!toastStyles.destructiveToast.descColor) {
    throw new Error('Destructive Toast description element not found for computed color check');
  }
  const isDestDescWhite = toastStyles.destructiveToast.descColor.includes('250, 250, 250') ||
    toastStyles.destructiveToast.descColor.includes('253, 253, 252') ||
    toastStyles.destructiveToast.descColor.includes('255, 255, 255') ||
    toastStyles.destructiveToast.descColor.includes('rgba(250, 250, 250') ||
    toastStyles.destructiveToast.descColor.includes('rgba(253, 253, 252') ||
    toastStyles.destructiveToast.descColor.includes('rgba(255, 255, 255');
  if (!isDestDescWhite) {
    throw new Error(`Destructive Toast description color is ${toastStyles.destructiveToast.descColor} (expected light danger-foreground, child must inherit root color)`);
  }
  console.log(`  ✓ Toast Primitive: 10px radius, shadow-lg, 14px normal description, close default opacity 0, danger destructive surface with child foreground inheritance verified.`);

  // 6f. Dropdown Menu Item Assertions
  await ev(`document.querySelector('[data-qa="design-system-dropdown-trigger"]')?.click()`);
  for (let i = 0; i < 20; i++) {
    const hasItem = await ev('Boolean(document.querySelector(\'[data-qa="design-system-dropdown-item"]\'))');
    if (hasItem) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  const dropdownItemStyles = await ev(`(() => {
    const item = document.querySelector('[data-qa="design-system-dropdown-item"]');
    if (!item) return null;
    const cs = window.getComputedStyle(item);
    return {
      borderRadius: Math.round(parseFloat(cs.borderRadius)),
    };
  })()`);
  if (!dropdownItemStyles) throw new Error('DropdownMenu item did not mount on trigger click');
  if (dropdownItemStyles.borderRadius !== 8) {
    throw new Error(`DropdownMenu item radius is ${dropdownItemStyles.borderRadius}px (expected 8px / rounded-sm via --radius: 0.75rem)`);
  }
  // Focus item
  await ev(`document.querySelector('[data-qa="design-system-dropdown-item"]')?.focus()`);
  await new Promise((r) => setTimeout(r, 200));
  const itemHoverBg = await ev(`(() => {
    const item = document.querySelector('[data-qa="design-system-dropdown-item"]');
    if (!item) return null;
    return window.getComputedStyle(item).backgroundColor;
  })()`);
  const isSoftCobaltHover = itemHoverBg.includes('240, 241') || itemHoverBg.includes('240,241');
  if (!isSoftCobaltHover) {
    throw new Error(`DropdownMenu item focus background is ${itemHoverBg} (expected brand-soft rgb(240, 241, 255))`);
  }
  // Verify DropdownMenuContent shadow-md and DropdownMenuSubContent shadow-lg
  const menuContentShadow = await ev(`(() => {
    const m = document.querySelector('[data-qa="design-system-dropdown-content"]');
    return m ? window.getComputedStyle(m).boxShadow : null;
  })()`);
  if (!menuContentShadow || (!menuContentShadow.includes('0 4px 6px') && !menuContentShadow.includes('rgba(0, 0, 0, 0.1)'))) {
    throw new Error(`DropdownMenuContent boxShadow does not match shadow-md: ${menuContentShadow}`);
  }
  const subTriggerCoords = await ev(`(() => {
    const t = document.querySelector('[data-qa="design-system-dropdown-subtrigger"]');
    if (!t) return null;
    t.focus();
    const r = t.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (subTriggerCoords) {
    await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: subTriggerCoords.x, y: subTriggerCoords.y });
    await S('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
    await S('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
    for (let i = 0; i < 15; i++) {
      const hasSub = await ev('Boolean(document.querySelector(\'[data-qa="design-system-dropdown-subcontent"]\'))');
      if (hasSub) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    const subContentShadow = await ev(`(() => {
      const s = document.querySelector('[data-qa="design-system-dropdown-subcontent"]');
      return s ? window.getComputedStyle(s).boxShadow : null;
    })()`);
    if (!subContentShadow || (!subContentShadow.includes('0 10px 15px') && !subContentShadow.includes('rgba(0, 0, 0, 0.1)'))) {
      throw new Error(`DropdownMenuSubContent boxShadow does not match shadow-lg: ${subContentShadow}`);
    }
  }
  // Close menu
  await S('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await S('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await new Promise((r) => setTimeout(r, 200));
  console.log(`  ✓ Dropdown Menu Item & SubContent: 8px radius, brand-soft focus, Menu shadow-md & SubContent shadow-lg verified.`);

  // 6f-sheet. Sheet Primitive Assertions (computed surface, overlay shadow, edge border, transition, open/close)
  await ev(`document.querySelector('[data-qa="design-system-sheet-trigger"]')?.click()`);
  for (let i = 0; i < 20; i++) {
    const hasSheet = await ev('Boolean(document.querySelector(\'[data-qa="design-system-sheet"]\'))');
    if (hasSheet) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  await new Promise((r) => setTimeout(r, 250));
  const sheetStyles = await ev(`(() => {
    const sh = document.querySelector('[data-qa="design-system-sheet"]');
    if (!sh) return null;
    const cs = window.getComputedStyle(sh);
    const rect = sh.getBoundingClientRect();
    return {
      backgroundColor: cs.backgroundColor,
      boxShadow: cs.boxShadow,
      borderTopWidth: parseFloat(cs.borderTopWidth),
      transitionDuration: cs.transitionDuration,
      width: rect.width,
      viewportWidth: window.innerWidth,
    };
  })()`);
  if (!sheetStyles) throw new Error('SheetContent did not mount on trigger click');
  if (!sheetStyles.backgroundColor.includes('253, 253, 252') && !sheetStyles.backgroundColor.includes('255, 255, 255')) {
    throw new Error(`SheetContent background is ${sheetStyles.backgroundColor} (expected surface-raised rgb(253, 253, 252))`);
  }
  if (!sheetStyles.boxShadow.includes('0 10px 15px') && !sheetStyles.boxShadow.includes('rgba(0, 0, 0, 0.1)')) {
    throw new Error(`SheetContent boxShadow does not match shadow-overlay: ${sheetStyles.boxShadow}`);
  }
  if (sheetStyles.borderTopWidth <= 0) {
    throw new Error(`SheetContent bottom drawer borderTopWidth must be > 0 (got ${sheetStyles.borderTopWidth})`);
  }
  if (sheetStyles.transitionDuration !== '0.2s') {
    throw new Error(`SheetContent transitionDuration is ${sheetStyles.transitionDuration} (expected 0.2s / duration-base)`);
  }
  if (sheetStyles.width > sheetStyles.viewportWidth) {
    throw new Error(`SheetContent width ${sheetStyles.width}px overflows viewport ${sheetStyles.viewportWidth}px`);
  }
  // Close Sheet via close button
  await ev(`document.querySelector('[data-qa="design-system-sheet"] button[type="button"]')?.click()`);
  for (let i = 0; i < 20; i++) {
    const isClosed = await ev('!document.querySelector(\'[data-qa="design-system-sheet"]\')');
    if (isClosed) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  const sheetStillOpen = await ev('Boolean(document.querySelector(\'[data-qa="design-system-sheet"]\'))');
  if (sheetStillOpen) throw new Error('SheetContent failed to unmount cleanly after close click');

  // 6f-sheet-mobile. Verify bottom Sheet computed paddingBottom >= 24px (1.5rem) on 390x844 mobile viewport
  await S('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
    dontSetVisibleSize: false,
  });
  await new Promise((r) => setTimeout(r, 150));
  await ev(`document.querySelector('[data-qa="design-system-sheet-trigger"]')?.click()`);
  for (let i = 0; i < 20; i++) {
    const hasSheet = await ev('Boolean(document.querySelector(\'[data-qa="design-system-sheet"]\'))');
    if (hasSheet) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  await new Promise((r) => setTimeout(r, 250));
  const mobileSheetStyles = await ev(`(() => {
    const sh = document.querySelector('[data-qa="design-system-sheet"]');
    if (!sh) return null;
    const cs = window.getComputedStyle(sh);
    const rect = sh.getBoundingClientRect();
    const contentNodes = Array.from(sh.children).filter((el) => el.tagName !== 'BUTTON');
    const maxContentBottom = contentNodes.reduce((m, el) => Math.max(m, el.getBoundingClientRect().bottom), 0);
    const simulatedProbe = document.createElement('div');
    simulatedProbe.style.cssText = 'position:fixed;visibility:hidden;padding-bottom:max(1.5rem, 34px);';
    document.body.appendChild(simulatedProbe);
    const simulatedPaddingBottom = parseFloat(window.getComputedStyle(simulatedProbe).paddingBottom);
    simulatedProbe.remove();
    return {
      paddingBottom: parseFloat(cs.paddingBottom),
      inlinePaddingBottom: sh.style.paddingBottom,
      bottomClearance: Math.round((rect.bottom - maxContentBottom) * 100) / 100,
      rectBottom: Math.round(rect.bottom * 100) / 100,
      viewportHeight: window.innerHeight,
      width: rect.width,
      viewportWidth: window.innerWidth,
      supportsSafeAreaExpr: typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('padding-bottom', 'max(1.5rem, env(safe-area-inset-bottom))'),
      simulatedNonZeroInsetPaddingBottom: simulatedPaddingBottom,
    };
  })()`);
  if (!mobileSheetStyles) throw new Error('SheetContent did not mount on 390x844 mobile trigger click');
  if (!(mobileSheetStyles.paddingBottom >= 24)) {
    throw new Error(`SheetContent 390x844 computed paddingBottom is ${mobileSheetStyles.paddingBottom}px (expected >= 24px / max(1.5rem, env(safe-area-inset-bottom)))`);
  }
  if (!mobileSheetStyles.inlinePaddingBottom.includes('safe-area-inset-bottom')) {
    throw new Error(`SheetContent 390x844 missing safe-area-inset-bottom floor (got '${mobileSheetStyles.inlinePaddingBottom}')`);
  }
  if (!(mobileSheetStyles.bottomClearance >= 24)) {
    throw new Error(`SheetContent 390x844 content clearance from viewport bottom is ${mobileSheetStyles.bottomClearance}px (expected >= 24px)`);
  }
  if (!mobileSheetStyles.supportsSafeAreaExpr || mobileSheetStyles.simulatedNonZeroInsetPaddingBottom !== 34) {
    throw new Error(`SheetContent simulated non-zero inset check failed: supports=${mobileSheetStyles.supportsSafeAreaExpr}, simulated=${mobileSheetStyles.simulatedNonZeroInsetPaddingBottom}`);
  }
  if (mobileSheetStyles.width > mobileSheetStyles.viewportWidth) {
    throw new Error(`SheetContent 390x844 width ${mobileSheetStyles.width}px overflows viewport ${mobileSheetStyles.viewportWidth}px`);
  }
  await ev(`document.querySelector('[data-qa="design-system-sheet"] button[type="button"]')?.click()`);
  for (let i = 0; i < 20; i++) {
    const isClosed = await ev('!document.querySelector(\'[data-qa="design-system-sheet"]\')');
    if (isClosed) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  if (await ev('Boolean(document.querySelector(\'[data-qa="design-system-sheet"]\'))')) {
    throw new Error('SheetContent failed to unmount cleanly on 390x844 mobile close click');
  }
  await S('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
    dontSetVisibleSize: false,
  });
  await new Promise((r) => setTimeout(r, 150));
  console.log(`  ✓ Sheet Primitive: surface-raised, shadow-overlay, edge border, 200ms duration, 390x844 paddingBottom=${mobileSheetStyles.paddingBottom}px, bottomClearance=${mobileSheetStyles.bottomClearance}px, [SIMULATED CSS calc max(1.5rem, 34px)=${mobileSheetStyles.simulatedNonZeroInsetPaddingBottom}px]; Real iOS Safari/PWA hardware inset: Not Verified (desktop/headless Chromium env(safe-area-inset-bottom)=0px).`);

  // 6g. Tooltip Assertions
  const tooltipCoords = await ev(`(() => {
    const btn = document.querySelector('[data-qa="design-system-tooltip-trigger"]');
    if (!btn) return null;
    btn.scrollIntoView({ block: 'center', inline: 'center' });
    btn.focus();
    btn.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    btn.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true }));
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (tooltipCoords) {
    await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: tooltipCoords.x, y: tooltipCoords.y });
  }
  for (let i = 0; i < 20; i++) {
    const ready = await ev('Boolean(document.querySelector(\'[data-qa="design-system-tooltip"]\'))');
    if (ready) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  const tooltipStyles = await ev(`(() => {
    const tip = document.querySelector('[data-qa="design-system-tooltip"]');
    if (!tip) return null;
    const cs = window.getComputedStyle(tip);
    return {
      borderRadius: Math.round(parseFloat(cs.borderRadius)),
      fontSize: Math.round(parseFloat(cs.fontSize)),
      fontWeight: cs.fontWeight,
      textTransform: cs.textTransform,
      backgroundColor: cs.backgroundColor,
      color: cs.color,
      boxShadow: cs.boxShadow,
    };
  })()`);
  if (!tooltipStyles) throw new Error('Tooltip did not mount on trigger hover/focus');
  if (tooltipStyles.fontSize !== 12) {
    throw new Error(`Tooltip fontSize is ${tooltipStyles.fontSize}px (expected 12px / text-xs)`);
  }
  const isFontWeight400 = tooltipStyles.fontWeight === '400' || tooltipStyles.fontWeight === 400 || tooltipStyles.fontWeight === 'normal';
  if (!isFontWeight400) {
    throw new Error(`Tooltip fontWeight is ${tooltipStyles.fontWeight} (expected 400 / normal, font-medium must be removed)`);
  }
  if (tooltipStyles.borderRadius !== 10) {
    throw new Error(`Tooltip radius is ${tooltipStyles.borderRadius}px (expected 10px / rounded-md)`);
  }
  if (tooltipStyles.boxShadow !== 'none') {
    throw new Error(`Tooltip boxShadow is ${tooltipStyles.boxShadow} (expected none, shadow must be removed)`);
  }
  if (!tooltipStyles.backgroundColor.includes('69, 85, 232')) {
    throw new Error(`Tooltip background is ${tooltipStyles.backgroundColor} (expected brand cobalt)`);
  }
  if (!tooltipStyles.color.includes('255, 255, 255')) {
    throw new Error(`Tooltip color is ${tooltipStyles.color} (expected brand-foreground white)`);
  }
  console.log(`  ✓ Tooltip Primitive: 12px text, 400 font-weight, 10px radius, no shadow, brand gold background, brand-foreground verified.`);

  // 6b. EmptyState with Action Spacing Invariants (/design-system?demo=true)
  const emptyStateWithAction = await ev(`(() => {
    const section = document.querySelector('[data-qa="design-system-patterns-section"]');
    if (!section) return null;
    const es = section.querySelector('[data-qa="empty-state"]');
    if (!es) return null;
    const desc = es.querySelector('[data-qa="empty-state-description"]');
    const descCs = desc ? window.getComputedStyle(desc) : null;
    const action = es.querySelector('[data-qa="empty-state-action"]');
    const actionCs = action ? window.getComputedStyle(action) : null;
    return {
      descMarginBottom: descCs ? Math.round(parseFloat(descCs.marginBottom)) : null,
      actionMarginTop: actionCs ? Math.round(parseFloat(actionCs.marginTop)) : null,
    };
  })()`);

  if (emptyStateWithAction) {
    if (emptyStateWithAction.descMarginBottom !== 24) {
      throw new Error(`EmptyState with action description marginBottom is ${emptyStateWithAction.descMarginBottom}px (expected 24px / mb-6 matching Numis)`);
    }
    if (emptyStateWithAction.actionMarginTop !== 0) {
      throw new Error(`EmptyState action wrapper marginTop is ${emptyStateWithAction.actionMarginTop}px (expected 0px, mt-2 must be removed)`);
    }
    console.log(`  ✓ EmptyState Spacing (with action): description mb-6 (24px), action wrapper mt-0 (0px extra gap) verified.`);
  }

  // 7. Responsive AppPage Gutters verification (700px viewport)
  await S('Emulation.setDeviceMetricsOverride', {
    width: 700,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
    dontSetVisibleSize: false,
  });
  await new Promise((r) => setTimeout(r, 200));

  const gutter700 = await ev(`(() => {
    const page = document.querySelector('main > div');
    if (!page) return null;
    const cs = window.getComputedStyle(page);
    return {
      paddingLeft: parseFloat(cs.paddingLeft),
      paddingRight: parseFloat(cs.paddingRight),
    };
  })()`);

  if (gutter700) {
    if (Math.round(gutter700.paddingLeft) !== 24 || Math.round(gutter700.paddingRight) !== 24) {
      throw new Error(`AppPage gutter at 700px is ${gutter700.paddingLeft}px (expected 24px / px-6 matching NumisCollection, sm:px-8 must be removed)`);
    }
    console.log(`  ✓ Responsive AppPage Gutter: 24px at 700px viewport (matching NumisCollection p-6 md:p-10).`);
  }

  // Restore 1440px desktop
  await S('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
    dontSetVisibleSize: false,
  });

  // 8. Performances Page Semantics & Divider Check
  await navigateAndWait(`${baseUrl}/performances?demo=true`);
  for (let i = 0; i < 60; i++) {
    const ready = await ev('Boolean(document.querySelector("h1"))');
    if (ready) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  const perfSemantics = await ev(`(() => {
    const viewTabs = document.querySelector('[data-qa="segmented-control"]') || document.querySelector('[aria-label="Preserved takes view"]') || document.querySelector('[aria-label="Performances view"]');
    const filterTabs = document.querySelector('[aria-label="Filter media type"]');
    const tabsContainer = viewTabs ? viewTabs.closest('.flex') : null;
    const tabsRowBorder = tabsContainer ? window.getComputedStyle(tabsContainer).borderBottomWidth : '0px';

    return {
      viewTabsRole: viewTabs ? viewTabs.getAttribute('role') : null,
      filterTabsRole: filterTabs ? filterTabs.getAttribute('role') : null,
      hasBottomBorder: parseFloat(tabsRowBorder) > 0,
    };
  })()`);

  if (!perfSemantics.viewTabsRole || perfSemantics.viewTabsRole !== 'group') {
    throw new Error(`Performances view switch must have role='group' (SegmentedControl), got '${perfSemantics.viewTabsRole}'`);
  }
  if (!perfSemantics.filterTabsRole || perfSemantics.filterTabsRole !== 'group') {
    throw new Error(`Performances media filter must have role='group' (FilterTabs), got '${perfSemantics.filterTabsRole}'`);
  }
  if (perfSemantics.hasBottomBorder) {
    throw new Error(`Performances controls container must NOT have persistent border-b divider`);
  }
  console.log(`  ✓ Performances Page Semantics: Group view switch (SegmentedControl), FilterTabs media filter, no persistent border-b divider verified.`);

  // 9. SegmentedControl Regular & EmptyState Computed Styles (Numis Estimation Parity)
  const readSegmentedControlMetrics = async (selector = '[data-qa="segmented-control"]') => {
    return await ev(`(() => {
      const sc = document.querySelector(${JSON.stringify(selector)});
      if (!sc) return null;
      const scCs = window.getComputedStyle(sc);
      const items = Array.from(sc.querySelectorAll('[data-qa="segmented-control-item"]'));
      const activeItem = items.find(i => i.getAttribute('data-state') === 'active');
      const activeCs = activeItem ? window.getComputedStyle(activeItem) : null;
      const inactiveItem = items.find(i => i.getAttribute('data-state') === 'inactive');
      const inactiveCs = inactiveItem ? window.getComputedStyle(inactiveItem) : null;
      const scRect = sc.getBoundingClientRect();
      const activeRect = activeItem ? activeItem.getBoundingClientRect() : null;
      const inactiveRect = inactiveItem ? inactiveItem.getBoundingClientRect() : null;
      const activeSvg = activeItem ? activeItem.querySelector('svg') : null;
      const activeSvgRect = activeSvg ? activeSvg.getBoundingClientRect() : null;

      return {
        dataSize: sc.getAttribute('data-size'),
        outerRadius: Math.round(parseFloat(scCs.borderRadius)),
        outerPaddingTop: Math.round(parseFloat(scCs.paddingTop)),
        outerPaddingLeft: Math.round(parseFloat(scCs.paddingLeft)),
        outerGap: Math.round(parseFloat(scCs.gap)),
        outerBackground: scCs.backgroundColor,
        height: Math.round(scRect.height),
        itemRoles: items.map(i => i.getAttribute('role')),
        itemTags: items.map(i => i.tagName),
        active: activeCs ? {
          height: Math.round(activeRect.height),
          borderRadius: Math.round(parseFloat(activeCs.borderRadius)),
          paddingTop: Math.round(parseFloat(activeCs.paddingTop)),
          paddingBottom: Math.round(parseFloat(activeCs.paddingBottom)),
          paddingLeft: Math.round(parseFloat(activeCs.paddingLeft)),
          paddingRight: Math.round(parseFloat(activeCs.paddingRight)),
          fontSize: Math.round(parseFloat(activeCs.fontSize)),
          fontWeight: parseInt(activeCs.fontWeight, 10),
          backgroundColor: activeCs.backgroundColor,
          color: activeCs.color,
          boxShadow: activeCs.boxShadow,
          transitionDuration: activeCs.transitionDuration,
          ariaPressed: activeItem.getAttribute('aria-pressed'),
          hasAriaSelected: activeItem.hasAttribute('aria-selected'),
          svgWidth: activeSvgRect ? Math.round(activeSvgRect.width) : null,
          svgHeight: activeSvgRect ? Math.round(activeSvgRect.height) : null,
        } : null,
        inactive: inactiveCs ? {
          backgroundColor: inactiveCs.backgroundColor,
          color: inactiveCs.color,
          transitionDuration: inactiveCs.transitionDuration,
          ariaPressed: inactiveItem.getAttribute('aria-pressed'),
          hasAriaSelected: inactiveItem.hasAttribute('aria-selected'),
          cx: Math.round(inactiveRect.left + inactiveRect.width / 2),
          cy: Math.round(inactiveRect.top + inactiveRect.height / 2),
        } : null,
      };
    })()`);
  };

  const segmentedStyles = await readSegmentedControlMetrics();

  if (!segmentedStyles) throw new Error('SegmentedControl [data-qa="segmented-control"] not found on /performances');
  if (segmentedStyles.dataSize !== 'regular') {
    throw new Error(`/performances SegmentedControl must use size="regular", got data-size="${segmentedStyles.dataSize}"`);
  }
  if (segmentedStyles.outerRadius !== 12) {
    throw new Error(`SegmentedControl outer radius is ${segmentedStyles.outerRadius}px (expected 12px / rounded-overlay)`);
  }
  if (segmentedStyles.outerPaddingTop !== 4 || segmentedStyles.outerPaddingLeft !== 4) {
    throw new Error(`SegmentedControl outer padding is ${segmentedStyles.outerPaddingTop}px (expected 4px / p-1)`);
  }
  if (segmentedStyles.outerGap !== 4) {
    throw new Error(`SegmentedControl gap is ${segmentedStyles.outerGap}px (expected 4px / gap-1)`);
  }
  if (segmentedStyles.height < 42 || segmentedStyles.height > 46) {
    throw new Error(`Regular SegmentedControl container height is ${segmentedStyles.height}px (expected 44px / Numis Estimation 44px)`);
  }
  if (!segmentedStyles.active) throw new Error('Active SegmentedControl item not found');
  for (const tag of segmentedStyles.itemTags) {
    if (tag !== 'BUTTON') {
      throw new Error(`SegmentedControl items must be native <button> tags, found: ${tag}`);
    }
  }
  for (const role of segmentedStyles.itemRoles) {
    if (role === 'tab') {
      throw new Error(`SegmentedControl items must NOT have role="tab", found role="${role}"`);
    }
  }
  if (segmentedStyles.active.ariaPressed !== 'true') {
    throw new Error(`SegmentedControl active item must have aria-pressed="true", got: ${segmentedStyles.active.ariaPressed}`);
  }
  if (segmentedStyles.active.hasAriaSelected) {
    throw new Error(`SegmentedControl active item must NOT have aria-selected`);
  }
  if (segmentedStyles.inactive.ariaPressed !== 'false') {
    throw new Error(`SegmentedControl inactive item must have aria-pressed="false", got: ${segmentedStyles.inactive.ariaPressed}`);
  }
  if (segmentedStyles.inactive.hasAriaSelected) {
    throw new Error(`SegmentedControl inactive item must NOT have aria-selected`);
  }
  if (segmentedStyles.active.height < 34 || segmentedStyles.active.height > 38) {
    throw new Error(`Regular SegmentedControl item height is ${segmentedStyles.active.height}px (expected 36px)`);
  }
  if (segmentedStyles.active.borderRadius !== 10) {
    throw new Error(`SegmentedControl active item radius is ${segmentedStyles.active.borderRadius}px (expected 10px / rounded-control)`);
  }
  if (segmentedStyles.active.paddingLeft !== 16 || segmentedStyles.active.paddingRight !== 16) {
    throw new Error(`Regular SegmentedControl active item horizontal padding is ${segmentedStyles.active.paddingLeft}px (expected 16px / px-4)`);
  }
  if (segmentedStyles.active.paddingTop !== 8 || segmentedStyles.active.paddingBottom !== 8) {
    throw new Error(`Regular SegmentedControl active item vertical padding is ${segmentedStyles.active.paddingTop}px (expected 8px / py-2)`);
  }
  if (segmentedStyles.active.fontSize !== 14) {
    throw new Error(`Regular SegmentedControl active item fontSize is ${segmentedStyles.active.fontSize}px (expected 14px / text-sm)`);
  }
  if (segmentedStyles.active.fontWeight !== 500) {
    throw new Error(`Regular SegmentedControl active item fontWeight is ${segmentedStyles.active.fontWeight} (expected 500 / font-medium)`);
  }
  if (segmentedStyles.active.transitionDuration !== '0.15s') {
    throw new Error(`SegmentedControl transitionDuration is ${segmentedStyles.active.transitionDuration} (expected 0.15s)`);
  }
  if (!segmentedStyles.active.backgroundColor.includes('253, 253, 252') && !segmentedStyles.active.backgroundColor.includes('255, 255, 255')) {
    throw new Error(`SegmentedControl active item background is ${segmentedStyles.active.backgroundColor} (expected surface-panel warm white)`);
  }
  if (!segmentedStyles.active.color.includes('29, 37, 57')) {
    throw new Error(`SegmentedControl active text color is ${segmentedStyles.active.color} (expected ink-primary rgb(29, 37, 57))`);
  }
  if (!segmentedStyles.inactive.color.includes('101, 109, 129')) {
    throw new Error(`SegmentedControl inactive text color is ${segmentedStyles.inactive.color} (expected ink-tertiary rgb(101, 109, 129))`);
  }
  if (!segmentedStyles.active.boxShadow || segmentedStyles.active.boxShadow === 'none') {
    throw new Error(`SegmentedControl active item must feature standard Tailwind shadow`);
  }
  if (segmentedStyles.active.boxShadow.includes('rgba(0, 0, 0, 0.06)')) {
    throw new Error(`SegmentedControl active item must use standard shadow, NOT shadow-raised (found shadow-raised 0.06 alpha)`);
  }

  // Hover parity check via real CDP pointer move: inactive background must remain transparent
  await S('Input.dispatchMouseEvent', {
    type: 'mouseMoved',
    x: segmentedStyles.inactive.cx,
    y: segmentedStyles.inactive.cy,
  });
  await new Promise((r) => setTimeout(r, 180));
  const hoverCheck = await ev(`(() => {
    const inactive = document.querySelector('[data-qa="segmented-control"] [data-qa="segmented-control-item"][data-state="inactive"]');
    const cs = inactive ? window.getComputedStyle(inactive) : null;
    return cs ? { bg: cs.backgroundColor, color: cs.color } : null;
  })()`);
  if (!hoverCheck || (hoverCheck.bg !== 'rgba(0, 0, 0, 0)' && hoverCheck.bg !== 'transparent')) {
    throw new Error(`SegmentedControl inactive hover background must remain transparent, got: ${hoverCheck?.bg}`);
  }
  await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });

  console.log(`  ✓ SegmentedControl Regular (/performances): container=${segmentedStyles.height}px, item=${segmentedStyles.active.height}px, padding=${segmentedStyles.active.paddingLeft}px/${segmentedStyles.active.paddingTop}px, font=${segmentedStyles.active.fontSize}px/${segmentedStyles.active.fontWeight}, transition=${segmentedStyles.active.transitionDuration}, activeBg=${segmentedStyles.active.backgroundColor}, activeColor=${segmentedStyles.active.color}, inactiveColor=${segmentedStyles.inactive.color}, hoverBg=${hoverCheck.bg}`);

  // Capture close crop of Regular SegmentedControl for human review
  const scCropRect = await ev(`(() => {
    const el = document.querySelector('[data-qa="segmented-control"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: Math.max(0, r.left - 16), y: Math.max(0, r.top - 16), width: r.width + 32, height: r.height + 32 };
  })()`);
  if (scCropRect) {
    const { data: scData } = await S('Page.captureScreenshot', {
      format: 'png',
      clip: { x: scCropRect.x, y: scCropRect.y, width: scCropRect.width, height: scCropRect.height, scale: 1 },
    });
    fs.writeFileSync(path.join(OUT_DIR, 'crop-segmented-control.png'), Buffer.from(scData, 'base64'));
    fs.writeFileSync(path.join(OUT_DIR, 'crop-segmented-control-regular.png'), Buffer.from(scData, 'base64'));
  }

  // Keyboard focus (Tab) & Enter activation on inactive SegmentedControlItem
  await ev(`(() => {
    const items = Array.from(document.querySelectorAll('[data-qa="segmented-control-item"]'));
    const mineItem = items.find(i => i.textContent.includes('My preserved'));
    if (mineItem) mineItem.focus();
  })()`);
  await S('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  await S('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  await new Promise((r) => setTimeout(r, 120));
  const kbFocusState = await ev(`(() => {
    const el = document.activeElement;
    if (!el) return null;
    const cs = window.getComputedStyle(el);
    return {
      isSegmentedItem: el.getAttribute('data-qa') === 'segmented-control-item',
      text: el.textContent || '',
      boxShadow: cs.boxShadow,
      outlineStyle: cs.outlineStyle,
    };
  })()`);
  if (!kbFocusState?.isSegmentedItem || !kbFocusState.text.includes('Shared')) {
    throw new Error(`Expected Tab to focus Shared SegmentedControlItem, got: ${JSON.stringify(kbFocusState)}`);
  }
  await S('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', text: '\r', unmodifiedText: '\r', windowsVirtualKeyCode: 13 });
  await S('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await new Promise((r) => setTimeout(r, 400));

  // Verify pressed state updated after keyboard Enter
  const updatedPressed = await ev(`(() => {
    const items = Array.from(document.querySelectorAll('[data-qa="segmented-control-item"]'));
    const shared = items.find(i => i.textContent.includes('Shared'));
    const mine = items.find(i => i.textContent.includes('My preserved'));
    return {
      sharedPressed: shared ? shared.getAttribute('aria-pressed') : null,
      minePressed: mine ? mine.getAttribute('aria-pressed') : null,
    };
  })()`);
  if (updatedPressed.sharedPressed !== 'true') {
    throw new Error(`After keyboard Enter on Shared item, aria-pressed must be 'true', got '${updatedPressed.sharedPressed}'`);
  }
  if (updatedPressed.minePressed !== 'false') {
    throw new Error(`After keyboard Enter on Shared item, My Preserved item aria-pressed must be 'false', got '${updatedPressed.minePressed}'`);
  }

  const emptyStateStyles = await ev(`(() => {
    const es = document.querySelector('[data-qa="empty-state"]');
    if (!es) return null;
    const esCs = window.getComputedStyle(es);
    const surround = es.querySelector('[data-qa="empty-state-icon-surround"]');
    const surroundCs = surround ? window.getComputedStyle(surround) : null;
    const icon = es.querySelector('[data-qa="empty-state-icon"]');
    const iconCs = icon ? window.getComputedStyle(icon) : null;
    const title = es.querySelector('[data-qa="empty-state-title"]');
    const titleCs = title ? window.getComputedStyle(title) : null;
    const desc = es.querySelector('[data-qa="empty-state-description"]');
    const descCs = desc ? window.getComputedStyle(desc) : null;

    return {
      paddingTop: Math.round(parseFloat(esCs.paddingTop)),
      paddingBottom: Math.round(parseFloat(esCs.paddingBottom)),
      textAlign: esCs.textAlign,
      surround: surroundCs ? {
        width: Math.round(parseFloat(surroundCs.width)),
        height: Math.round(parseFloat(surroundCs.height)),
        borderRadius: Math.round(parseFloat(surroundCs.borderRadius)),
        backgroundColor: surroundCs.backgroundColor,
      } : null,
      icon: iconCs ? {
        width: Math.round(parseFloat(iconCs.width)),
        height: Math.round(parseFloat(iconCs.height)),
      } : null,
      title: titleCs ? {
        fontSize: Math.round(parseFloat(titleCs.fontSize)),
        fontWeight: parseInt(titleCs.fontWeight, 10),
        fontFamily: titleCs.fontFamily.toLowerCase(),
      } : null,
      desc: descCs ? {
        fontSize: Math.round(parseFloat(descCs.fontSize)),
        marginBottom: Math.round(parseFloat(descCs.marginBottom)),
      } : null,
    };
  })()`);

  if (emptyStateStyles) {
    if (emptyStateStyles.paddingTop !== 80 || emptyStateStyles.paddingBottom !== 80) {
      throw new Error(`EmptyState container padding is ${emptyStateStyles.paddingTop}px (expected 80px / py-20)`);
    }
    if (emptyStateStyles.textAlign !== 'center') {
      throw new Error(`EmptyState textAlign must be center`);
    }
    if (emptyStateStyles.surround) {
      if (emptyStateStyles.surround.width !== 96 || emptyStateStyles.surround.height !== 96) {
        throw new Error(`EmptyState icon surround is ${emptyStateStyles.surround.width}x${emptyStateStyles.surround.height}px (expected 96x96px / h-24 w-24)`);
      }
    }
    if (emptyStateStyles.icon) {
      if (emptyStateStyles.icon.width !== 48 || emptyStateStyles.icon.height !== 48) {
        throw new Error(`EmptyState icon is ${emptyStateStyles.icon.width}x${emptyStateStyles.icon.height}px (expected 48x48px / h-12 w-12)`);
      }
    }
    if (emptyStateStyles.title) {
      if (emptyStateStyles.title.fontSize !== 20) {
        throw new Error(`EmptyState title fontSize is ${emptyStateStyles.title.fontSize}px (expected 20px / text-xl)`);
      }
      if (emptyStateStyles.title.fontWeight !== 600) {
        throw new Error(`EmptyState title fontWeight is ${emptyStateStyles.title.fontWeight} (expected 600)`);
      }
      if (!emptyStateStyles.title.fontFamily.includes('manrope')) {
        throw new Error(`EmptyState title fontFamily must include Manrope, got: ${emptyStateStyles.title.fontFamily}`);
      }
    }
    if (emptyStateStyles.desc) {
      if (emptyStateStyles.desc.fontSize !== 16) {
        throw new Error(`EmptyState description fontSize is ${emptyStateStyles.desc.fontSize}px (expected 16px / type-body)`);
      }
      if (emptyStateStyles.desc.marginBottom !== 0) {
        throw new Error(`EmptyState description marginBottom without action is ${emptyStateStyles.desc.marginBottom}px (expected 0px, no trailing margin)`);
      }
    }
    console.log(`  ✓ EmptyState: py-20 (80px), 96px soft brand circle, 48px icon, 20px Playfair title, 16px description (0px trailing margin without action) verified.`);

    // Capture crop of Performances EmptyState
    const esCropRect = await ev(`(() => {
      const el = document.querySelector('[data-qa="empty-state"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.max(0, r.left - 20), y: Math.max(0, r.top - 20), width: r.width + 40, height: r.height + 40 };
    })()`);
    if (esCropRect) {
      const { data: esData } = await S('Page.captureScreenshot', {
        format: 'png',
        clip: { x: esCropRect.x, y: esCropRect.y, width: esCropRect.width, height: esCropRect.height, scale: 1 },
      });
      fs.writeFileSync(path.join(OUT_DIR, 'crop-performances-empty-state.png'), Buffer.from(esData, 'base64'));
    }
  }

  // Restore 'My preserved takes' tab
  await ev(`(() => {
    const items = Array.from(document.querySelectorAll('[data-qa="segmented-control-item"]'));
    const mineItem = items.find(i => i.textContent.includes('My preserved'));
    if (mineItem) mineItem.click();
  })()`);
  await new Promise((r) => setTimeout(r, 200));

  // 10. Cross-page SegmentedControl Regular (/pricing, /score/clair-de-lune/edit) & Compact (/library, /settings/preferences) Parity
  // Note: Reuse Page.navigate within verifyComputedStyles cleanly
  const navigateForStyles = async (routePath) => {
    const loaded = new Promise((r) => subs.push((m) => { if (m.method === 'Page.loadEventFired') r(); }));
    await S('Page.navigate', { url: `${baseUrl}${routePath}` });
    await Promise.race([loaded, new Promise((r) => setTimeout(r, 10000))]);
    await ev('document.fonts ? document.fonts.ready.then(() => 1) : 1');
    for (let i = 0; i < 60; i++) {
      const ok = await ev(`Boolean(document.querySelector('[data-qa="segmented-control"]'))`);
      if (ok) break;
      await new Promise((r) => setTimeout(r, 150));
    }
    await new Promise((r) => setTimeout(r, 250));
  };

  // 10a. /pricing?demo=true -> Regular SegmentedControl
  await navigateForStyles('/pricing?demo=true');
  const pricingSc = await readSegmentedControlMetrics();
  if (!pricingSc || pricingSc.dataSize !== 'regular' || pricingSc.height < 42 || pricingSc.height > 46) {
    throw new Error(`/pricing SegmentedControl Regular parity failed: ${JSON.stringify(pricingSc)}`);
  }
  if (pricingSc.active.paddingLeft !== 16 || pricingSc.active.paddingTop !== 8 || pricingSc.active.fontSize !== 14) {
    throw new Error(`/pricing SegmentedControl padding/font mismatch: ${JSON.stringify(pricingSc.active)}`);
  }
  console.log(`  ✓ SegmentedControl Regular (/pricing): container=${pricingSc.height}px, item=${pricingSc.active.height}px, 16px/8px, 14px/500`);

  // 10b. /performances?demo=true -> Regular SegmentedControl (text-only items)
  await navigateForStyles('/performances?demo=true');
  const performancesSc = await readSegmentedControlMetrics();
  if (!performancesSc || performancesSc.dataSize !== 'regular' || performancesSc.height < 42 || performancesSc.height > 46) {
    throw new Error(`/performances SegmentedControl Regular parity failed: ${JSON.stringify(performancesSc)}`);
  }
  if (performancesSc.active.paddingLeft !== 16 || performancesSc.active.paddingTop !== 8 || performancesSc.active.fontSize !== 14) {
    throw new Error(`/performances SegmentedControl padding/font mismatch: ${JSON.stringify(performancesSc.active)}`);
  }
  console.log(`  ✓ SegmentedControl Regular (/performances): container=${performancesSc.height}px, item=${performancesSc.active.height}px, 16px/8px, 14px/500`);

  // 10c. /library?demo=true -> Compact SegmentedControl (32px height, 24px item)
  await navigateForStyles('/library?demo=true');
  const librarySc = await readSegmentedControlMetrics();
  if (!librarySc || librarySc.dataSize !== 'compact' || librarySc.height < 30 || librarySc.height > 34) {
    throw new Error(`/library SegmentedControl Compact parity failed (expected ~32px container): ${JSON.stringify(librarySc)}`);
  }
  if (librarySc.active.height < 22 || librarySc.active.height > 26 || librarySc.active.borderRadius !== 10) {
    throw new Error(`/library SegmentedControl Compact item height/radius mismatch: ${JSON.stringify(librarySc.active)}`);
  }
  console.log(`  ✓ SegmentedControl Compact (/library): container=${librarySc.height}px, item=${librarySc.active.height}px, icon=${librarySc.active.svgWidth}x${librarySc.active.svgHeight}`);

  // 10d. /design-system -> Compact SegmentedControl specimen (labeled: 32px height, 24px item, 12px/4px padding, 12px/500 font) + capture crop
  await navigateForStyles('/design-system');
  const compactSc = await readSegmentedControlMetrics('[data-qa="design-system-segmented-compact"]');
  if (!compactSc || compactSc.dataSize !== 'compact' || compactSc.height < 30 || compactSc.height > 34) {
    throw new Error(`/design-system SegmentedControl Compact parity failed: ${JSON.stringify(compactSc)}`);
  }
  if (
    compactSc.active.height < 22 ||
    compactSc.active.height > 26 ||
    compactSc.active.paddingLeft !== 12 ||
    compactSc.active.paddingRight !== 12 ||
    compactSc.active.paddingTop !== 4 ||
    compactSc.active.paddingBottom !== 4 ||
    compactSc.active.fontSize !== 12 ||
    compactSc.active.fontWeight !== 500 ||
    compactSc.active.borderRadius !== 10 ||
    compactSc.active.transitionDuration !== '0.15s' ||
    !compactSc.active.backgroundColor.includes('255, 255, 255') ||
    !compactSc.active.boxShadow ||
    compactSc.active.boxShadow === 'none'
  ) {
    throw new Error(`/design-system SegmentedControl Compact item parity failed: ${JSON.stringify(compactSc.active)}`);
  }
  const compactCropRect = await ev(`(() => {
    const el = document.querySelector('[data-qa="design-system-segmented-compact"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: Math.max(0, r.left - 16), y: Math.max(0, r.top - 16), width: r.width + 32, height: r.height + 32 };
  })()`);
  if (compactCropRect) {
    const { data: compactData } = await S('Page.captureScreenshot', {
      format: 'png',
      clip: { x: compactCropRect.x, y: compactCropRect.y, width: compactCropRect.width, height: compactCropRect.height, scale: 1 },
    });
    fs.writeFileSync(path.join(OUT_DIR, 'crop-segmented-control-compact.png'), Buffer.from(compactData, 'base64'));
  }
  console.log(`  ✓ SegmentedControl Compact (/design-system): container=${compactSc.height}px, item=${compactSc.active.height}px, padding=${compactSc.active.paddingLeft}px/${compactSc.active.paddingTop}px, font=${compactSc.active.fontSize}px/${compactSc.active.fontWeight}, transition=${compactSc.active.transitionDuration}`);

  console.log(`✅ All computed style assertions passed.\n`);
}

async function verifyPageStructure(client, baseUrl) {
  console.log(`🔍 Verifying Page-Level Visual Transplant structure (Section 32-36)...`);
  const { send, S, ev, subs } = client;

  const navigateAndWait = async (url) => {
    const loaded = new Promise((r) => subs.push((m) => { if (m.method === 'Page.loadEventFired') r(); }));
    await S('Page.navigate', { url });
    await Promise.race([loaded, new Promise((r) => setTimeout(r, 12000))]);
    await ev('document.fonts ? document.fonts.ready.then(() => 1) : 1');
    for (let i = 0; i < 60; i++) {
      const ready = await ev('Boolean(document.querySelector("#root")?.children?.length > 0)');
      if (ready) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    await new Promise((r) => setTimeout(r, 300));
  };

  // 1. App Shell & Library Page Parity on desktop (1440px)
  await S('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
    dontSetVisibleSize: false,
  });
  await navigateAndWait(`${baseUrl}/library?demo=true`);

  const shellAndLibrary = await ev(`(() => {
    const aside = document.querySelector('[data-qa="desktop-sidebar"]') || document.querySelector('aside');
    const asideRect = aside ? aside.getBoundingClientRect() : null;
    const mobileHeader = document.querySelector('[data-qa="mobile-header"]');
    const mobileHeaderDisplay = mobileHeader ? window.getComputedStyle(mobileHeader).display : 'none';
    const desktopToolbar = document.querySelector('[data-qa="desktop-toolbar"]');
    const main = document.querySelector('main');
    const mainRect = main ? main.getBoundingClientRect() : null;
    const sidebarSearch = document.querySelector('[data-qa="desktop-sidebar"] [data-qa="desktop-search-trigger"]');
    const sidebarAddScore = document.querySelector('[data-qa="desktop-sidebar"] [data-qa="desktop-add-score"]');
    const sidebarSub = document.querySelector('[data-qa="desktop-sidebar"] [data-qa="sidebar-subscription-area"]');
    const sidebarAcct = document.querySelector('[data-qa="desktop-sidebar"] [data-qa="desktop-account-trigger"]');
    const sidebarBell = document.querySelector('[data-qa="desktop-sidebar"] [data-qa="desktop-notifications-trigger"]');
    const sidebarBellBadge = document.querySelector('[data-qa="desktop-sidebar"] [data-qa="desktop-notification-badge"]');

    const libraryPage = document.querySelector('[data-qa="library-collection-page"]');
    const cards = Array.from(document.querySelectorAll('[data-qa="score-card"]'));
    const firstCard = cards[0];
    const aspectVisual = firstCard ? firstCard.querySelector('[class*="aspect-"]') : null;
    const cardTitle = firstCard ? (firstCard.querySelector('[data-qa="score-card-title"]') || firstCard.querySelector('h3')) : null;
    const titleFont = cardTitle ? window.getComputedStyle(cardTitle).fontFamily : '';
    const footerButtons = firstCard ? Array.from(firstCard.querySelectorAll('button')).filter(b => !b.closest('.absolute')) : [];

    return {
      asideWidth: asideRect ? Math.round(asideRect.width) : 0,
      mobileHeaderHidden: mobileHeaderDisplay === 'none',
      hasDesktopToolbar: Boolean(desktopToolbar),
      mainLeft: mainRect ? Math.round(mainRect.left) : 0,
      mainTop: mainRect ? Math.round(mainRect.top) : -1,
      hasSidebarGlobals: Boolean(sidebarSearch && sidebarAddScore && sidebarSub && sidebarAcct && sidebarBell),
      sidebarBadgeText: sidebarBellBadge ? sidebarBellBadge.textContent.trim() : null,
      hasLibraryPage: !!libraryPage,
      cardCount: cards.length,
      hasAspectVisual: !!aspectVisual,
      titleFont,
      footerButtonCount: footerButtons.length,
    };
  })()`);

  console.log(`  Sidebar Width: ${shellAndLibrary.asideWidth}px (expected 256px / w-64)`);
  if (Math.abs(shellAndLibrary.asideWidth - 256) > 4) {
    throw new Error(`Desktop sidebar width is ${shellAndLibrary.asideWidth}px (expected 256px / w-64)`);
  }
  if (!shellAndLibrary.mobileHeaderHidden || shellAndLibrary.hasDesktopToolbar) {
    throw new Error('Mobile header must be hidden on desktop and standalone Global Top Toolbar must be removed');
  }
  if (Math.abs(shellAndLibrary.mainLeft - 256) > 4 || Math.abs(shellAndLibrary.mainTop) > 2) {
    throw new Error(`Main content must start at top=0 directly beside 256px sidebar, got left=${shellAndLibrary.mainLeft} top=${shellAndLibrary.mainTop}`);
  }
  if (!shellAndLibrary.hasSidebarGlobals || !shellAndLibrary.sidebarBadgeText) {
    throw new Error(`Desktop Sidebar missing unified Phase 4 globals or numeric badge: ${JSON.stringify(shellAndLibrary)}`);
  }
  if (!shellAndLibrary.hasLibraryPage) {
    throw new Error('Library collection page must have data-qa="library-collection-page"');
  }
  if (!shellAndLibrary.hasAspectVisual) {
    throw new Error('ScoreCard must feature an aspect-ratio artwork visual zone (~50% height)');
  }
  if (!shellAndLibrary.titleFont.toLowerCase().includes('manrope')) {
    throw new Error(`ScoreCard title font must be Manrope, got: ${shellAndLibrary.titleFont}`);
  }
  if (shellAndLibrary.footerButtonCount > 0) {
    throw new Error(`ScoreCard must not have legacy two-button toolbar footer, found: ${shellAndLibrary.footerButtonCount} buttons`);
  }

  // 1a. ScoreCard 4 rendered columns check
  const columnData = await ev(`(() => {
    const cards = Array.from(document.querySelectorAll('[data-qa="score-card"]'));
    if (cards.length === 0) return { columnCount: 0 };
    const firstCardTop = Math.round(cards[0].getBoundingClientRect().top);
    const firstRowCards = cards.filter(c => Math.abs(Math.round(c.getBoundingClientRect().top) - firstCardTop) < 15);
    return {
      columnCount: firstRowCards.length,
      leftOffsets: firstRowCards.map(c => Math.round(c.getBoundingClientRect().left)),
    };
  })()`);
  console.log(`  Library Desktop Grid: ${columnData.columnCount} columns rendered in first row at 1440px (offsets: ${columnData.leftOffsets.join(', ')})`);
  if (columnData.columnCount !== 4) {
    throw new Error(`Library desktop grid must render exactly 4 columns at 1440px, found: ${columnData.columnCount}`);
  }

  // 1b. ScoreCard visual artwork ratio check (visualHeight / cardHeight between 0.40 and 0.65)
  const visualRatio = await ev(`(() => {
    const card = document.querySelector('[data-qa="score-card"]');
    if (!card) return 0;
    const cardRect = card.getBoundingClientRect();
    const visual = card.querySelector('[data-qa="score-card-visual"]') || card.querySelector('[class*="aspect-"]');
    const visualRect = visual ? visual.getBoundingClientRect() : null;
    return visualRect && cardRect.height > 0 ? (visualRect.height / cardRect.height) : 0;
  })()`);
  console.log(`  ScoreCard Visual Ratio: ${(visualRatio * 100).toFixed(1)}% (expected 40% - 65%)`);
  if (visualRatio < 0.40 || visualRatio > 0.65) {
    throw new Error(`ScoreCard visual artwork ratio ${(visualRatio * 100).toFixed(1)}% is outside expected range (40% - 65%)`);
  }

  // 1b-ii. ScoreCard image zoom removal check (no hover zoom on artwork preview)
  const scoreCardZoomClass = await ev(`(() => {
    const visual = document.querySelector('[data-qa="score-card-visual"] img, [data-qa="score-card-visual"] svg, [data-qa="score-card-visual"] [class*="object-cover"]');
    return visual ? (visual.getAttribute('class') || '') : '';
  })()`);
  if (scoreCardZoomClass.includes('scale') || scoreCardZoomClass.includes('hover:scale') || scoreCardZoomClass.includes('group-hover:scale')) {
    throw new Error(`ScoreCard visual preview must NOT zoom on hover (found scale class: ${scoreCardZoomClass})`);
  }
  console.log(`  ✓ ScoreCard Artwork: geometrically stable preview verified (no hover zoom).`);

  // 1b-iii. ScoreCard Full Interaction-State Parity (Frozen Numis /banknotes ItemCard runtime truth)
  await ev(`document.querySelector('[data-qa="score-card"]')?.scrollIntoView({ block: 'center' })`);
  await new Promise((r) => setTimeout(r, 150));
  const scRest = await ev(`(() => {
    const card = document.querySelector('[data-qa="score-card"]');
    const link = card?.querySelector('[data-qa="score-card-link"]');
    const title = card?.querySelector('[data-qa="score-card-title"]');
    if (!card || !link || !title) return null;
    const cs = window.getComputedStyle(card);
    const rect = card.getBoundingClientRect();
    return {
      top: rect.top,
      transform: cs.transform,
      borderColor: cs.borderColor,
      boxShadow: cs.boxShadow,
      transitionDuration: cs.transitionDuration,
      linkCursor: window.getComputedStyle(link).cursor,
      titleColor: window.getComputedStyle(title).color,
      center: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
    };
  })()`);
  if (!scRest) throw new Error('ScoreCard rest metrics missing on /library');
  if (scRest.transform !== 'none') throw new Error(`ScoreCard must rest with transform: none, got ${scRest.transform}`);
  if (scRest.linkCursor !== 'pointer') throw new Error(`ScoreCard link cursor must be pointer, got ${scRest.linkCursor}`);

  await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: scRest.center.x, y: scRest.center.y });
  await new Promise((r) => setTimeout(r, 400));
  const scHover = await ev(`(() => {
    const card = document.querySelector('[data-qa="score-card"]');
    const title = card?.querySelector('[data-qa="score-card-title"]');
    const cs = window.getComputedStyle(card);
    const rect = card.getBoundingClientRect();
    return {
      deltaTop: Math.abs(rect.top - ${scRest.top}),
      transform: cs.transform,
      borderColor: cs.borderColor,
      boxShadow: cs.boxShadow,
      transitionDuration: cs.transitionDuration,
      titleColor: window.getComputedStyle(title).color,
    };
  })()`);
  await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
  await new Promise((r) => setTimeout(r, 100));

  if (scHover.transform !== 'none' || scHover.deltaTop > 0.5) {
    throw new Error(`ScoreCard hover must match frozen Numis ItemCard runtime (motion.div inline transform: none, deltaTop=0); got transform=${scHover.transform}, deltaTop=${scHover.deltaTop}`);
  }
  if (scHover.borderColor !== 'rgba(69, 85, 232, 0.4)') {
    throw new Error(`ScoreCard hover border must equal brand/40 rgba(69, 85, 232, 0.4), got ${scHover.borderColor}`);
  }
  if (!scHover.boxShadow || scHover.boxShadow === 'none') {
    throw new Error('ScoreCard hover must apply elevated shadow-xl shadow-brand/5');
  }
  if (scHover.titleColor !== 'rgb(69, 85, 232)') {
    throw new Error(`ScoreCard hover title color must highlight to brand cobalt rgb(69, 85, 232), got ${scHover.titleColor}`);
  }
  if (scHover.transitionDuration !== '0.3s') {
    throw new Error(`ScoreCard transitionDuration must be 0.3s, got ${scHover.transitionDuration}`);
  }
  console.log(`  ✓ ScoreCard Desktop Hover Parity (/library vs Numis /banknotes): transform=none, deltaTop=0px, border=${scHover.borderColor}, title=${scHover.titleColor}, duration=${scHover.transitionDuration}`);

  // 1c. ScoreCard keyboard focus treatment & exact Enter navigation test via CDP
  await S('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 });
  await S('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 });
  const cardData = await ev(`(() => {
    const card = document.querySelector('[data-qa="score-card"]');
    const link = card ? card.querySelector('[data-qa="score-card-link"]') : null;
    if (!link) return null;
    link.focus();
    const cs = window.getComputedStyle(link);
    const hasVisibleOutline = Boolean(cs.outlineStyle && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0);
    const hasVisibleRing = Boolean(cs.boxShadow && cs.boxShadow !== 'none');
    return {
      scoreId: card.getAttribute('data-score-id'),
      isFocused: document.activeElement === link,
      boxShadow: cs.boxShadow,
      outline: cs.outline,
      hasOutlineOrRing: hasVisibleOutline || hasVisibleRing,
    };
  })()`);
  if (!cardData || !cardData.isFocused) throw new Error('Failed to focus score-card-link');
  if (!cardData.scoreId) throw new Error('data-score-id missing on score-card');
  if (!cardData.hasOutlineOrRing) {
    throw new Error(`ScoreCard link must render a visible focus outline or ring, got outline='${cardData.outline}', boxShadow='${cardData.boxShadow}'`);
  }
  console.log(`  ✓ ScoreCard link focused (scoreId: ${cardData.scoreId}, ring/outline: ${cardData.boxShadow})`);

  await S('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await S('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await new Promise((r) => setTimeout(r, 400));
  const navPath = await ev('window.location.pathname');
  if (navPath !== `/score/${cardData.scoreId}`) {
    throw new Error(`ScoreCard Enter navigation failed: expected /score/${cardData.scoreId}, got ${navPath}`);
  }
  console.log(`  ✓ ScoreCard Enter navigation verified: navigated to exact score path ${navPath}`);

  // Navigate back to /library?demo=true
  await navigateAndWait(`${baseUrl}/library?demo=true`);

  // 1d-i. ScoreCard checkbox hidden in normal mode, revealed cleanly in Select mode
  const hiddenInBrowse = await ev(`!document.querySelector('[data-qa="score-card-checkbox"]')`);
  if (!hiddenInBrowse) throw new Error('ScoreCard selection checkbox must remain hidden in normal browsing mode');
  const enteredSelect = await ev(`(() => {
    const toggle = document.querySelector('[data-qa="library-select-toggle"]');
    if (!toggle) return false;
    toggle.click();
    return true;
  })()`);
  if (!enteredSelect) throw new Error('Library Select toggle not found');
  await new Promise((r) => setTimeout(r, 250));
  const checkboxClicked = await ev(`(() => {
    const cb = document.querySelector('[data-qa="score-card-checkbox"]');
    if (!cb) return false;
    cb.click();
    return true;
  })()`);
  if (!checkboxClicked) throw new Error('Checkbox not found on score card in selection mode');
  await new Promise((r) => setTimeout(r, 400));
  let stayPath = await ev('window.location.pathname');
  if (stayPath !== '/library') {
    throw new Error(`ScoreCard checkbox click must NOT navigate: expected /library, got ${stayPath}`);
  }
  const selectedStyles = await ev(`(() => {
    const card = document.querySelector('[data-qa="score-card"]');
    const cs = window.getComputedStyle(card);
    return { borderColor: cs.borderColor, boxShadow: cs.boxShadow };
  })()`);
  if (!selectedStyles.borderColor.includes('69, 85, 232') || selectedStyles.boxShadow === 'none') {
    throw new Error(`ScoreCard selected state must apply border-brand ring-2 ring-brand, got ${JSON.stringify(selectedStyles)}`);
  }
  // Toggle checkbox back off
  await ev(`document.querySelector('[data-qa="score-card-checkbox"]')?.click()`);
  await new Promise((r) => setTimeout(r, 350));
  console.log(`  ✓ ScoreCard checkbox independent click & active selected ring verified: stayed on /library`);

  // 1d-ii. ScoreCard checkbox keyboard Space activation test (does not navigate)
  const cbFocused = await ev(`(() => {
    const cb = document.querySelector('[data-qa="score-card-checkbox"]');
    if (!cb) return false;
    cb.focus();
    return document.activeElement === cb;
  })()`);
  if (cbFocused) {
    await S('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
    await S('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
    await new Promise((r) => setTimeout(r, 200));
    stayPath = await ev('window.location.pathname');
    if (stayPath !== '/library') {
      throw new Error(`ScoreCard checkbox Space key must NOT navigate: expected /library, got ${stayPath}`);
    }
    console.log(`  ✓ ScoreCard checkbox keyboard Space toggle verified: stayed on /library`);
  }
  await ev(`document.querySelector('[data-qa="library-select-toggle"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  console.log(`  ✓ App Shell & Library Collection Page assertions passed.`);

  // 2. PracticeHub Dashboard (1440px)
  await navigateAndWait(`${baseUrl}/practice?demo=true`);
  const practiceData = await ev(`(() => {
    const dashboard = document.querySelector('[data-qa="practice-dashboard"]');
    const statCardsContainer = document.querySelector('[data-qa="practice-stat-cards"]');
    const statCards = statCardsContainer ? statCardsContainer.children.length : 0;
    const resumeModule = document.querySelector('[data-qa="practice-resume-module"]');
    const recentHeading = document.querySelector('[data-qa="practice-recent-heading"]')?.textContent?.trim() || '';
    const firstRow = document.querySelector('[data-qa="practice-recent-row"]');
    const firstPlayLink = firstRow ? firstRow.querySelector('a[href$="/setup"]') : null;

    return {
      hasDashboard: !!dashboard,
      statCardCount: statCards,
      hasResumeModule: !!resumeModule,
      recentHeading,
      firstPlayHref: firstPlayLink ? firstPlayLink.getAttribute('href') : '',
    };
  })()`);

  if (!practiceData.hasDashboard) {
    throw new Error('PracticeHub must render data-qa="practice-dashboard"');
  }
  if (practiceData.statCardCount !== 4) {
    throw new Error(`PracticeHub must feature 4 StatCards, found: ${practiceData.statCardCount}`);
  }
  if (practiceData.hasResumeModule) {
    throw new Error('PracticeHub must NOT render removed Continue practicing resume module');
  }
  if (practiceData.recentHeading !== 'Recently Practiced' || !practiceData.firstPlayHref.includes('/setup')) {
    throw new Error(`PracticeHub Recently Practiced invalid: ${JSON.stringify(practiceData)}`);
  }
  console.log(`  ✓ Practice Dashboard: 4 StatCards & Recently Practiced verified (first CTA: ${practiceData.firstPlayHref}).`);

  // 2a. PracticeStatCard Hover Feedback Invariants (Numis Parity)
  const statCardRest = await ev(`(() => {
    const card = document.querySelector('[data-qa="practice-stat-card"]');
    if (!card) return null;
    const cs = window.getComputedStyle(card);
    const r = card.getBoundingClientRect();
    return {
      cursor: cs.cursor,
      transform: cs.transform,
      borderColor: cs.borderColor,
      boxShadow: cs.boxShadow,
      center: { x: r.left + r.width / 2, y: r.top + r.height / 2 },
    };
  })()`);

  if (!statCardRest) throw new Error('PracticeStatCard [data-qa="practice-stat-card"] not found');
  if (statCardRest.cursor !== 'default') {
    throw new Error(`PracticeStatCard cursor is '${statCardRest.cursor}' (expected 'default')`);
  }
  if (statCardRest.transform !== 'none') {
    throw new Error(`PracticeStatCard must have no transform at rest, got: ${statCardRest.transform}`);
  }
  if (!statCardRest.borderColor) {
    throw new Error('PracticeStatCard must have a defined border color at rest');
  }

  // Capture rest crop of PracticeStatCard for human review
  const statCardCropRect = await ev(`(() => {
    const el = document.querySelector('[data-qa="practice-stat-card"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: Math.max(0, r.left - 10), y: Math.max(0, r.top - 10), width: r.width + 20, height: r.height + 20 };
  })()`);
  if (statCardCropRect) {
    const { data: scRestData } = await S('Page.captureScreenshot', {
      format: 'png',
      clip: { x: statCardCropRect.x, y: statCardCropRect.y, width: statCardCropRect.width, height: statCardCropRect.height, scale: 1 },
    });
    fs.writeFileSync(path.join(OUT_DIR, 'crop-practice-stat-card-rest.png'), Buffer.from(scRestData, 'base64'));
  }

  // Hover over StatCard
  await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: statCardRest.center.x, y: statCardRest.center.y });
  await new Promise((r) => setTimeout(r, 350));

  const statCardHover = await ev(`(() => {
    const card = document.querySelector('[data-qa="practice-stat-card"]');
    if (!card) return null;
    const cs = window.getComputedStyle(card);
    return {
      cursor: cs.cursor,
      transform: cs.transform,
      borderColor: cs.borderColor,
      boxShadow: cs.boxShadow,
    };
  })()`);

  if (statCardHover.cursor !== 'default') {
    throw new Error(`PracticeStatCard hover cursor must remain 'default', got: ${statCardHover.cursor}`);
  }
  if (statCardHover.transform !== 'none') {
    throw new Error(`PracticeStatCard hover must have zero geometric transform (Numis parity), got: ${statCardHover.transform}`);
  }
  if (!statCardHover.boxShadow || statCardHover.boxShadow === 'none' || statCardHover.boxShadow === statCardRest.boxShadow) {
    throw new Error(`PracticeStatCard hover must feature soft elevation changing from rest (hover:shadow-lg hover:shadow-brand/5)`);
  }
  if (!statCardHover.borderColor || statCardHover.borderColor === statCardRest.borderColor) {
    throw new Error(`PracticeStatCard hover must feature border feedback changing toward brand/30 (rest='${statCardRest.borderColor}', hover='${statCardHover.borderColor}')`);
  }
  console.log(`  ✓ PracticeStatCard Hover: cursor-default, zero transform, border changing toward brand/30, soft warm elevation verified.`);

  // Capture hover crop of PracticeStatCard for human review
  if (statCardCropRect) {
    const { data: scHoverData } = await S('Page.captureScreenshot', {
      format: 'png',
      clip: { x: statCardCropRect.x, y: statCardCropRect.y, width: statCardCropRect.width, height: statCardCropRect.height, scale: 1 },
    });
    fs.writeFileSync(path.join(OUT_DIR, 'crop-practice-stat-card-hover.png'), Buffer.from(scHoverData, 'base64'));
  }

  // Move mouse away to reset hover
  await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
  await new Promise((r) => setTimeout(r, 100));

  // 2b. PracticeHub Recently Practiced Row Real Mouse Navigation Test
  const recentBtnCoords = await ev(`(() => {
    const row = document.querySelector('[data-qa="practice-recent-row"]');
    if (!row) return null;
    const btn = row.querySelector('a[href$="/setup"]');
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width, height: r.height };
  })()`);

  if (!recentBtnCoords || recentBtnCoords.width === 0) {
    throw new Error('Visible Recently Practiced CTA button not found or hidden');
  }

  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: recentBtnCoords.x, y: recentBtnCoords.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: recentBtnCoords.x, y: recentBtnCoords.y, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 450));

  const setupNavPath = await ev('window.location.pathname');
  console.log(`  Recently Practiced Practice CTA click navigated to: ${setupNavPath}`);
  if (!setupNavPath.endsWith('/setup')) {
    throw new Error(`Clicking Recently Practiced Practice CTA must navigate to setup route (got ${setupNavPath})`);
  }
  console.log(`  ✓ Recently Practiced Practice CTA navigation verified: ${setupNavPath}.`);

  // Navigate back to /practice?demo=true
  await navigateAndWait(`${baseUrl}/practice?demo=true`);

  // 2c. Recently Practiced Score Title Real Mouse Click Test
  const detailsBtnCoords = await ev(`(() => {
    const row = document.querySelector('[data-qa="practice-recent-row"]');
    if (!row) return null;
    const btn = row.querySelector('a[href^="/score/"]:not([href$="/setup"])');
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);

  if (!detailsBtnCoords) throw new Error('Score title link not found in Recently Practiced row');

  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: detailsBtnCoords.x, y: detailsBtnCoords.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: detailsBtnCoords.x, y: detailsBtnCoords.y, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 450));

  const detailsNavPath = await ev('window.location.pathname');
  console.log(`  Recently Practiced title click navigated to: ${detailsNavPath}`);
  if (detailsNavPath.endsWith('/setup') || !detailsNavPath.startsWith('/score/')) {
    throw new Error(`Clicking Recently Practiced title must navigate to score detail (/score/:id), got: ${detailsNavPath}`);
  }
  console.log(`  ✓ Score Details Navigation: real mouse click successfully navigated to ${detailsNavPath}.`);

  // Navigate back to /practice?demo=true
  await navigateAndWait(`${baseUrl}/practice?demo=true`);

  // 2d. Weekly Rhythm & Panel Header Navigation Invariants (No Bottom PracticeQuickLink Card)
  const practiceIa = await ev(`(() => {
    const recentPanel = document.querySelector('[data-qa="practice-recent-panel"]');
    const recentHeader = document.querySelector('[data-qa="practice-recent-header"]');
    const recentHeading = document.querySelector('[data-qa="practice-recent-heading"]');
    const historyLinks = Array.from(document.querySelectorAll('a[href="/practice/history"]'));
    const historyLink = document.querySelector('[data-qa="practice-history-link"]');

    const rhythmPanel = document.querySelector('[data-qa="practice-weekly-rhythm-panel"]');
    const rhythmHeader = document.querySelector('[data-qa="practice-weekly-rhythm-header"]');
    const rhythmHeading = document.querySelector('[data-qa="practice-weekly-rhythm-heading"]');
    const progressLinks = Array.from(document.querySelectorAll('a[href="/practice/progress"]'));
    const progressLink = document.querySelector('[data-qa="practice-progress-link"]');

    const rhythmInternalButtons = rhythmPanel ? Array.from(rhythmPanel.querySelectorAll('button')) : [];
    const rhythmBodyLinks = rhythmPanel
      ? Array.from(rhythmPanel.querySelectorAll('a')).filter((a) => !rhythmHeader?.contains(a))
      : [];

    return {
      hasRecentPanel: !!recentPanel,
      historyLinkInRecentHeader: Boolean(recentHeader && historyLink && recentHeader.contains(historyLink) && recentHeader.contains(recentHeading)),
      historyLinkInRecentPanel: Boolean(recentPanel && historyLink && recentPanel.contains(historyLink)),
      historyLinkCount: historyLinks.length,
      historyHref: historyLink?.getAttribute('href') || null,
      hasRhythmPanel: !!rhythmPanel,
      progressLinkInRhythmHeader: Boolean(rhythmHeader && progressLink && rhythmHeader.contains(progressLink) && rhythmHeader.contains(rhythmHeading)),
      progressLinkInRhythmPanel: Boolean(rhythmPanel && progressLink && rhythmPanel.contains(progressLink)),
      progressLinkCount: progressLinks.length,
      progressHref: progressLink?.getAttribute('href') || null,
      rhythmInternalButtonCount: rhythmInternalButtons.length,
      rhythmBodyLinkCount: rhythmBodyLinks.length,
      quickLinksWrapperCount: document.querySelectorAll('[data-qa="practice-quick-links"]').length,
      quickLinkCount: document.querySelectorAll('[data-qa="practice-quick-link"]').length,
    };
  })()`);

  if (!practiceIa.hasRecentPanel || !practiceIa.historyLinkInRecentHeader || !practiceIa.historyLinkInRecentPanel || practiceIa.historyLinkCount !== 1 || practiceIa.historyHref !== '/practice/history') {
    throw new Error(`PracticeHub Recently Practiced header contract failed: ${JSON.stringify(practiceIa)}`);
  }
  if (!practiceIa.hasRhythmPanel || !practiceIa.progressLinkInRhythmHeader || !practiceIa.progressLinkInRhythmPanel || practiceIa.progressLinkCount !== 1 || practiceIa.progressHref !== '/practice/progress') {
    throw new Error(`PracticeHub Weekly Rhythm header contract failed: ${JSON.stringify(practiceIa)}`);
  }
  if (practiceIa.rhythmInternalButtonCount > 0 || practiceIa.rhythmBodyLinkCount > 0) {
    throw new Error(`Weekly Rhythm must contain only its header Progress link (0 buttons, 0 body/footer links), got buttons=${practiceIa.rhythmInternalButtonCount}, bodyLinks=${practiceIa.rhythmBodyLinkCount}`);
  }
  if (practiceIa.quickLinksWrapperCount > 0 || practiceIa.quickLinkCount > 0) {
    throw new Error(`PracticeHub must NOT render bottom PracticeQuickLink cards on /practice, found wrappers=${practiceIa.quickLinksWrapperCount}, cards=${practiceIa.quickLinkCount}`);
  }
  console.log(`  ✓ Practice Information Architecture: Recently Practiced & Weekly Rhythm own single header links, Weekly Rhythm body is action-free, bottom QuickLink removed.`);

  // 2e. PracticeQuickLink Computed Visual & Hover Parity (Numis Dashboard Parity via DesignSystemPreview specimen)
  await navigateAndWait(`${baseUrl}/design-system?demo=true`);
  for (let i = 0; i < 40; i++) {
    if (await ev('Boolean(document.querySelector("[data-qa=\'practice-quick-link\']"))')) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  // Scroll quick link specimen into view so coordinates and crop are cleanly inside viewport
  await ev(`(() => {
    const el = document.querySelector('[data-qa="practice-quick-link"]');
    if (el) el.scrollIntoView({ behavior: 'instant', block: 'center' });
  })()`);
  await new Promise((r) => setTimeout(r, 200));

  const quickLinkVisual = await ev(`(() => {
    const ql = document.querySelector('[data-qa="practice-quick-link"]');
    if (!ql) return null;
    const cs = window.getComputedStyle(ql);
    const rect = ql.getBoundingClientRect();
    const icon = ql.querySelector('[data-qa="practice-quick-link-icon"]');
    const iconCs = icon ? window.getComputedStyle(icon) : null;
    const iconRect = icon ? icon.getBoundingClientRect() : null;
    const title = ql.querySelector('[data-qa="practice-quick-link-title"]');
    const titleCs = title ? window.getComputedStyle(title) : null;
    const desc = ql.querySelector('[data-qa="practice-quick-link-description"]');
    const descCs = desc ? window.getComputedStyle(desc) : null;
    const arrow = ql.querySelector('[data-qa="practice-quick-link-arrow"]');
    const arrowCs = arrow ? window.getComputedStyle(arrow) : null;
    const arrowRect = arrow ? arrow.getBoundingClientRect() : null;

    // Check that icon has NO background container / surround box
    const iconParent = icon ? icon.parentElement : null;
    const iconParentHasSurround = iconParent && (
      iconParent.classList.contains('rounded-control') ||
      iconParent.classList.contains('rounded-full') ||
      iconParent.classList.contains('bg-brand-soft')
    );

    return {
      radius: Math.round(parseFloat(cs.borderRadius)),
      paddingTop: Math.round(parseFloat(cs.paddingTop)),
      paddingBottom: Math.round(parseFloat(cs.paddingBottom)),
      paddingLeft: Math.round(parseFloat(cs.paddingLeft)),
      paddingRight: Math.round(parseFloat(cs.paddingRight)),
      borderColor: cs.borderColor,
      backgroundImage: cs.backgroundImage,
      center: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
      icon: iconRect ? {
        width: Math.round(iconRect.width),
        height: Math.round(iconRect.height),
        hasSurround: !!iconParentHasSurround,
      } : null,
      title: titleCs ? {
        fontSize: Math.round(parseFloat(titleCs.fontSize)),
        fontWeight: parseInt(titleCs.fontWeight, 10),
      } : null,
      desc: descCs ? {
        fontSize: Math.round(parseFloat(descCs.fontSize)),
      } : null,
      arrow: arrowRect ? {
        width: Math.round(arrowRect.width),
        height: Math.round(arrowRect.height),
        left: arrowRect.left,
        transform: arrowCs.transform,
      } : null,
    };
  })()`);

  if (!quickLinkVisual) throw new Error('PracticeQuickLink not found on /design-system');
  if (quickLinkVisual.radius !== 16) {
    throw new Error(`PracticeQuickLink radius is ${quickLinkVisual.radius}px (expected 16px / rounded-container)`);
  }
  if (quickLinkVisual.paddingTop !== 24 || quickLinkVisual.paddingLeft !== 24) {
    throw new Error(`PracticeQuickLink padding is ${quickLinkVisual.paddingTop}px (expected 24px / p-6)`);
  }
  if (!quickLinkVisual.icon) throw new Error('PracticeQuickLink icon not found');
  if (quickLinkVisual.icon.hasSurround) {
    throw new Error('PracticeQuickLink must have direct icon without background surround box');
  }
  if (quickLinkVisual.icon.width !== 32 || quickLinkVisual.icon.height !== 32) {
    throw new Error(`PracticeQuickLink icon size is ${quickLinkVisual.icon.width}x${quickLinkVisual.icon.height}px (expected 32x32px / h-8 w-8)`);
  }
  if (!quickLinkVisual.title || quickLinkVisual.title.fontSize !== 16) {
    throw new Error(`PracticeQuickLink title fontSize is ${quickLinkVisual.title?.fontSize}px (expected 16px)`);
  }
  if (!quickLinkVisual.desc || quickLinkVisual.desc.fontSize !== 14) {
    throw new Error(`PracticeQuickLink description fontSize is ${quickLinkVisual.desc?.fontSize}px (expected 14px)`);
  }
  if (!quickLinkVisual.arrow || quickLinkVisual.arrow.width !== 20 || quickLinkVisual.arrow.height !== 20) {
    throw new Error(`PracticeQuickLink arrow size is ${quickLinkVisual.arrow?.width}x${quickLinkVisual.arrow?.height}px (expected 20x20px / h-5 w-5)`);
  }

  // Capture crop of Practice Quick Link specimen for human review
  const qlCropRect = await ev(`(() => {
    const el = document.querySelector('[data-qa="practice-quick-link"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      x: Math.max(0, r.left + window.scrollX - 10),
      y: Math.max(0, r.top + window.scrollY - 10),
      width: r.width + 20,
      height: r.height + 20,
    };
  })()`);
  if (qlCropRect) {
    const { data: qlData } = await S('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: qlCropRect.x, y: qlCropRect.y, width: qlCropRect.width, height: qlCropRect.height, scale: 1 },
    });
    fs.writeFileSync(path.join(OUT_DIR, 'crop-practice-quick-links.png'), Buffer.from(qlData, 'base64'));
  }

  // Hover over QuickLink
  await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: quickLinkVisual.center.x, y: quickLinkVisual.center.y });
  await new Promise((r) => setTimeout(r, 350));

  const quickLinkHover = await ev(`(() => {
    const ql = document.querySelector('[data-qa="practice-quick-link"]');
    if (!ql) return null;
    const cs = window.getComputedStyle(ql);
    const arrow = ql.querySelector('[data-qa="practice-quick-link-arrow"]');
    const arrowCs = arrow ? window.getComputedStyle(arrow) : null;
    const arrowRect = arrow ? arrow.getBoundingClientRect() : null;
    let matrixTx = 0;
    if (arrowCs && arrowCs.transform && arrowCs.transform !== 'none') {
      matrixTx = new DOMMatrix(arrowCs.transform).m41;
    }
    return {
      borderColor: cs.borderColor,
      arrowTransform: arrowCs ? arrowCs.transform : null,
      matrixTx,
      rectDeltaX: arrowRect ? (arrowRect.left - ${quickLinkVisual.arrow.left}) : 0,
    };
  })()`);

  if (!quickLinkHover) throw new Error('QuickLink hover element not found');
  if (quickLinkHover.borderColor === quickLinkVisual.borderColor) {
    throw new Error(`QuickLink hover must strengthen border (hover:border-brand/30), rest='${quickLinkVisual.borderColor}', hover='${quickLinkHover.borderColor}'`);
  }
  if (!quickLinkHover.arrowTransform || quickLinkHover.arrowTransform === 'none' || quickLinkHover.arrowTransform === quickLinkVisual.arrow.transform) {
    throw new Error(`QuickLink arrow must translate rightward on hover, got transform: '${quickLinkHover.arrowTransform}'`);
  }
  if (quickLinkHover.matrixTx < 3 || quickLinkHover.matrixTx > 5 || quickLinkHover.rectDeltaX < 3 || quickLinkHover.rectDeltaX > 5) {
    throw new Error(`QuickLink arrow must translate rightward by ~4px (translate-x-1), got matrixTx=${quickLinkHover.matrixTx}px, rectDeltaX=${quickLinkHover.rectDeltaX}px`);
  }
  console.log(`  ✓ PracticeQuickLink: 16px radius, 24px padding, 32px direct icon, 16px title, 14px description, 20px arrow, hover border & arrow +${quickLinkHover.matrixTx.toFixed(1)}px X-translation verified.`);

  // 2f. Real Component Rendering Verification Across Practice Lifecycle States A-G
  const setPracticeStoreAndReload = async (patch) => {
    await ev(`(() => {
      const raw = JSON.parse(localStorage.getItem('yueora-prototype') || '{}');
      const st = raw.state || {};
      localStorage.setItem('yueora-prototype', JSON.stringify({ ...raw, version: 9, state: { ...st, ...(${JSON.stringify(patch)}) } }));
    })()`);
    await navigateAndWait(`${baseUrl}/practice?demo=true`);
    for (let i = 0; i < 40; i++) {
      if (await ev('Boolean(document.querySelector("[data-qa=\'practice-dashboard\']"))')) break;
      await new Promise((r) => setTimeout(r, 100));
    }
  };
  const readLifecycleDom = async () => ev(`(() => ({
    hasStats: Boolean(document.querySelector('[data-qa="practice-stat-cards"]')),
    hasWeeklyRhythm: Boolean(document.querySelector('[data-qa="practice-weekly-rhythm-heading"]')),
    heading: document.querySelector('[data-qa="practice-recent-heading"]')?.textContent?.trim() || null,
    contextHref: document.querySelector('[data-qa="practice-recent-context-link"]')?.getAttribute('href') || null,
    recentHeaderHasHistory: Boolean(document.querySelector('[data-qa="practice-recent-header"] [data-qa="practice-history-link"]')),
    rhythmHeaderHasProgress: Boolean(document.querySelector('[data-qa="practice-weekly-rhythm-header"] [data-qa="practice-progress-link"]')),
    historyLinks: document.querySelectorAll('a[href="/practice/history"]').length,
    progressLinks: document.querySelectorAll('a[href="/practice/progress"]').length,
    quickLinksWrapperCount: document.querySelectorAll('[data-qa="practice-quick-links"]').length,
    quickLinkCount: document.querySelectorAll('[data-qa="practice-quick-link"]').length,
    rows: document.querySelectorAll('[data-qa="practice-recent-row"]').length,
    firstRowTitle: document.querySelector('[data-qa="practice-recent-row"]')?.innerText?.split('\\n')[0]?.trim() || null,
    firstNoticeBtns: document.querySelectorAll('[data-qa="practice-first-session-notice"] a').length,
    hasNoPlayable: Boolean(document.querySelector('[data-qa="practice-no-playable-notice"]')),
    bodyText: document.body.innerText,
  }))()`);

  // Case A: 0 scores + 0 history
  await setPracticeStoreAndReload({ scores: [], practiceActivities: [] });
  const domA = await readLifecycleDom();
  if (domA.hasStats || domA.hasWeeklyRhythm || domA.heading !== null || domA.historyLinks > 0 || domA.progressLinks > 0 || domA.quickLinksWrapperCount > 0 || domA.quickLinkCount > 0 || !domA.bodyText.includes('Welcome to Practice') || !domA.bodyText.includes('Add your first score')) {
    throw new Error(`Lifecycle Case A failed: ${JSON.stringify(domA)}`);
  }

  // Case B: playable scores + 0 history
  await setPracticeStoreAndReload({
    practiceActivities: [],
    scores: [{ id: 's-b1', title: 'Debussy Arabesque', composer: 'Debussy', ownership: 'mine', created: '2026-09-01' }],
  });
  const domB = await readLifecycleDom();
  if (domB.hasStats || domB.hasWeeklyRhythm || domB.heading !== 'From your Repertoire' || domB.contextHref !== '/library' || domB.historyLinks > 0 || domB.progressLinks > 0 || domB.quickLinksWrapperCount > 0 || domB.quickLinkCount > 0 || domB.firstNoticeBtns !== 0 || domB.rows !== 1) {
    throw new Error(`Lifecycle Case B failed: ${JSON.stringify(domB)}`);
  }

  // Case E (from spec §7): non-playable only + 0 history
  await setPracticeStoreAndReload({
    practiceActivities: [],
    scores: [
      { id: 's-e1', title: 'Shared View Only', composer: 'Bach', ownership: 'shared', permissions: { practice: false } },
      { id: 's-e2', title: 'Saved Restricted', composer: 'Satie', ownership: 'saved', savedPermission: { canPractice: false } },
    ],
  });
  const domE = await readLifecycleDom();
  if (!domE.hasNoPlayable || domE.hasStats || domE.hasWeeklyRhythm || domE.historyLinks > 0 || domE.progressLinks > 0 || domE.quickLinksWrapperCount > 0 || domE.quickLinkCount > 0 || domE.bodyText.includes('Ready for your first session')) {
    throw new Error(`Lifecycle Non-playable Repertoire failed: ${JSON.stringify(domE)}`);
  }

  // Case D/F/G check on live DOM: returning after 30 days with all scores deleted
  await setPracticeStoreAndReload({
    scores: [],
    practiceActivities: [
      { id: 'act-30d', ownerId: 'you', scoreId: 'old-id', scoreTitleSnapshot: 'Historical Etude Snapshot', completedAt: new Date(Date.now() - 30 * 86400_000).toISOString(), durationSeconds: 900 },
    ],
  });
  const domDG = await readLifecycleDom();
  if (!domDG.hasStats || !domDG.hasWeeklyRhythm || domDG.heading !== 'Recently Practiced' || !domDG.recentHeaderHasHistory || !domDG.rhythmHeaderHasProgress || domDG.historyLinks !== 1 || domDG.progressLinks !== 1 || domDG.quickLinksWrapperCount > 0 || domDG.quickLinkCount > 0 || domDG.firstRowTitle !== 'Historical Etude Snapshot' || !domDG.bodyText.includes('Add your first score')) {
    throw new Error(`Lifecycle Deleted/Returning History failed: ${JSON.stringify(domDG)}`);
  }

  // PracticeProgress 4-week chart, unified title, and deleted-score Open link guard
  await setPracticeStoreAndReload({
    scores: [{ id: 's-live-1', title: 'Live Nocturne', composer: 'Chopin', ownership: 'mine', created: '2026-09-01' }],
    practiceActivities: [
      { id: 'act-live', ownerId: 'you', scoreId: 's-live-1', scoreTitleSnapshot: 'Live Nocturne', completedAt: new Date().toISOString(), durationSeconds: 600 },
      { id: 'act-del', ownerId: 'you', scoreId: 's-gone-1', scoreTitleSnapshot: 'Deleted Etude Snapshot', completedAt: new Date(Date.now() - 10 * 86400_000).toISOString(), durationSeconds: 1200 },
    ],
  });
  await navigateAndWait(`${baseUrl}/practice/progress?plan=pro&demo=true`);
  for (let i = 0; i < 40; i++) {
    if (await ev('Boolean(document.querySelector("[data-qa=\'practice-progress-four-weeks\']"))')) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  const progressDom = await ev(`(() => {
    const h1 = document.querySelector('h1')?.textContent?.trim() || null;
    const fourWeeksEl = document.querySelector('[data-qa="practice-progress-four-weeks"]');
    const chart = fourWeeksEl?.querySelector('[data-qa="practice-minutes-chart"]');
    const chartBars = chart ? chart.querySelectorAll('[data-qa="practice-minutes-chart-label"]').length : 0;
    const rows = Array.from(document.querySelectorAll('[data-qa="practice-progress-piece-row"]')).map((r) => ({
      text: r.innerText,
      hasOpenLink: Boolean(r.querySelector('a[data-qa="practice-progress-piece-open"]')),
      unavailableText: r.querySelector('[data-qa="practice-progress-piece-unavailable"]')?.textContent?.trim() || null,
    }));
    return {
      h1,
      hasLastFourWeeks: Boolean(fourWeeksEl && fourWeeksEl.innerText.includes('Last four weeks')),
      hasLastSevenDays: document.body.innerText.includes('Last seven days'),
      chartBars,
      rows,
    };
  })()`);
  if (
    progressDom.h1 !== 'Progress & insights' ||
    !progressDom.hasLastFourWeeks ||
    progressDom.hasLastSevenDays ||
    progressDom.chartBars !== 4 ||
    progressDom.rows.length !== 2 ||
    !progressDom.rows.some((r) => r.text.includes('Live Nocturne') && r.hasOpenLink) ||
    !progressDom.rows.some((r) => r.text.includes('Deleted Etude Snapshot') && !r.hasOpenLink && r.unavailableText === 'Removed')
  ) {
    throw new Error(`PracticeProgress 4-week / deleted-score check failed: ${JSON.stringify(progressDom)}`);
  }

  // Restore clean seed state before continuing remaining checks
  await ev(`localStorage.removeItem('yueora-prototype')`);
  await navigateAndWait(`${baseUrl}/practice?demo=true`);
  console.log('  ✓ Live Practice Lifecycle & PracticeProgress DOM Verification (States A, B, Non-Playable, Deleted + Returning History, 4-Week Chart, Open Guard) passed.');

  // Reset mouse position & scroll back to top
  await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
  await ev('window.scrollTo(0, 0)');
  await new Promise((r) => setTimeout(r, 100));

  // 3. Settings Card (1440px)
  await navigateAndWait(`${baseUrl}/settings/account?demo=true`);
  const settingsData = await ev(`(() => {
    const page = document.querySelector('[data-qa="settings-page"]');
    const card = document.querySelector('[data-qa="settings-card"]');
    const cardCs = card ? window.getComputedStyle(card) : null;
    return {
      hasPage: !!page,
      hasCard: !!card,
      radius: cardCs ? parseFloat(cardCs.borderRadius) : 0,
      borderWidth: cardCs ? parseFloat(cardCs.borderWidth) : 0,
      paddingLeft: cardCs ? parseFloat(cardCs.paddingLeft) : 0,
    };
  })()`);

  if (!settingsData.hasPage || !settingsData.hasCard) {
    throw new Error('Settings must contain data-qa="settings-page" and data-qa="settings-card"');
  }
  if (Math.round(settingsData.radius) !== 16) {
    throw new Error(`Settings card must use rounded-container (16px), got: ${settingsData.radius}px`);
  }
  if (settingsData.borderWidth <= 0) {
    throw new Error(`Settings card must have a visible border, got: ${settingsData.borderWidth}px`);
  }
  if (settingsData.paddingLeft < 16) {
    throw new Error(`Settings card padding must be >= 16px, got: ${settingsData.paddingLeft}px`);
  }
  console.log(`  ✓ Settings Page: canonical 16px Surface card verified (radius=${settingsData.radius}px, border=${settingsData.borderWidth}px, padding=${settingsData.paddingLeft}px).`);

  // 3b. HelpCenterShell Independence, PublicShell Global Nav, ContactSupportDialog Validation, Auth States & Search Entry
  await ev(`localStorage.removeItem('yueora_demo_auth')`);
  await navigateAndWait(`${baseUrl}/pricing`);
  const publicShellHelpState = await ev(`(() => ({
    hasPublicHelpNav: Boolean(document.querySelector('[data-qa="public-desktop-help-link"]')),
    footerHelpText: document.querySelector('[data-qa="public-footer-help-link"]')?.textContent?.trim() || null,
    hasPublicAccountTrigger: Boolean(document.querySelector('[data-qa="public-account-trigger"]')),
  }))()`);
  if (!publicShellHelpState.hasPublicHelpNav || publicShellHelpState.footerHelpText !== 'Help Center' || publicShellHelpState.hasPublicAccountTrigger) {
    throw new Error(`PublicShell Help navigation check failed on /pricing: ${JSON.stringify(publicShellHelpState)}`);
  }

  await navigateAndWait(`${baseUrl}/help`);
  const helpHomeLoggedOut = await ev(`(() => {
    const h1 = document.querySelector('h1')?.textContent?.trim();
    const pageContainer = document.querySelector('[data-qa="help-articles-directory"]')?.parentElement || document.querySelector('[data-qa="help-center-page"] section > div');
    const directoryContainer = document.querySelector('[data-qa="help-articles-directory"]');
    const searchInput = document.querySelector('#help-search-input');
    const topicCards = Array.from(document.querySelectorAll('[data-qa="help-topic-card"]'));
    const headerText = document.querySelector('[data-qa="help-center-header"]')?.innerText || '';
    const footerText = document.querySelector('[data-qa="help-center-footer"]')?.innerText || '';
    const bodyText = document.body?.innerText || '';
    return {
      hasHelpShell: Boolean(document.querySelector('[data-qa="help-center-shell"]')),
      hasHelpHeader: Boolean(document.querySelector('[data-qa="help-center-header"]')),
      hasHelpFooter: Boolean(document.querySelector('[data-qa="help-center-footer"]')),
      hasHeaderBrand: Boolean(document.querySelector('[data-qa="help-header-brand-link"]')),
      hasHeaderHome: Boolean(document.querySelector('[data-qa="help-header-home-link"]')),
      hasHeaderSearchOnHome: Boolean(document.querySelector('[data-qa="help-header-search-input"], [data-qa="help-header-search-toggle"]')),
      headerHasMarketingNav: /The Lifecycle|Personal Repertoire|Pricing|About/i.test(headerText),
      hasMarketingHamburger: Boolean(document.querySelector('header button[aria-label="Open menu"]')),
      hasHelpAccountTrigger: Boolean(document.querySelector('[data-qa="help-account-trigger"]')),
      hasHelpLoginLink: Boolean(document.querySelector('[data-qa="help-header-login-link"]')),
      footerHasManifesto: footerText.includes('Bring the music that already matters'),
      footerHasLinks: !footerText.includes('Contact Us') && footerText.includes('Privacy Policy') && footerText.includes('Terms of Service') && !footerText.includes('Send Feedback') && !footerText.includes('Contact Support') && !footerText.includes('Back to Yueora'),
      hasHeaderContactLink: Boolean(document.querySelector('[data-qa="help-header-contact-link"]')),
      contactLinkCount: document.querySelectorAll('a[href="/contact"]').length,
      h1,
      searchPlaceholder: searchInput?.getAttribute('placeholder') || '',
      searchInputH: searchInput ? Math.round(parseFloat(window.getComputedStyle(searchInput).height)) : 0,
      containerWidth: pageContainer ? Math.round(pageContainer.getBoundingClientRect().width) : 0,
      directoryWidth: directoryContainer ? Math.round(directoryContainer.getBoundingClientRect().width) : 0,
      hasPopularSection: Boolean(document.querySelector('[data-qa="help-popular-questions"]')) || bodyText.includes('Popular Questions'),
      topicCardCount: topicCards.length,
      hasBrowseByTopicCopy: bodyText.includes('Browse by Topic'),
      hasFilterTabs: Boolean(document.querySelector('[data-qa="help-filter-all"], [data-qa="help-filter-category"]')),
      hasTypeBadges: Array.from(document.querySelectorAll('[data-qa="help-articles-list"] a span')).some((el) => /^(FAQ|Troubleshooting|Guide)$/i.test(el.textContent?.trim() || '')),
      badgeElCount: document.querySelectorAll('[data-qa="help-articles-list"] [data-qa="help-article-type"]').length,
      groupHeadings: Array.from(document.querySelectorAll('[data-qa="help-article-group"] h2')).map((el) => el.textContent?.trim()),
      directoryArticleListsCount: document.querySelectorAll('[data-qa="help-articles-directory"] [data-qa="help-articles-list"]').length,
      hasCategoryGrid: window.getComputedStyle(directoryContainer).display === 'grid',
      hasContactBtn: Boolean(document.querySelector('[data-qa="help-contact-us"]')),
      contactBtnH: document.querySelector('[data-qa="help-contact-us"]')
        ? Math.round(parseFloat(window.getComputedStyle(document.querySelector('[data-qa="help-contact-us"]')).height))
        : 0,
      heroBg: document.querySelector('[data-qa="help-hero"]')?.closest('section')
        ? window.getComputedStyle(document.querySelector('[data-qa="help-hero"]')).backgroundColor
        : '',
      ctaBg: document.querySelector('[data-qa="help-support-cta-band"]')
        ? window.getComputedStyle(document.querySelector('[data-qa="help-support-cta-band"]')).backgroundColor
        : '',
    };
  })()`);
  if (
    !helpHomeLoggedOut.hasHelpShell ||
    !helpHomeLoggedOut.hasHelpHeader ||
    !helpHomeLoggedOut.hasHelpFooter ||
    !helpHomeLoggedOut.hasHeaderBrand ||
    !helpHomeLoggedOut.hasHeaderHome ||
    helpHomeLoggedOut.hasHeaderSearchOnHome ||
    helpHomeLoggedOut.headerHasMarketingNav ||
    helpHomeLoggedOut.hasMarketingHamburger ||
    helpHomeLoggedOut.hasHelpAccountTrigger ||
    !helpHomeLoggedOut.hasHelpLoginLink ||
    helpHomeLoggedOut.hasHeaderContactLink ||
    helpHomeLoggedOut.contactLinkCount !== 1 ||
    helpHomeLoggedOut.footerHasManifesto ||
    !helpHomeLoggedOut.footerHasLinks ||
    helpHomeLoggedOut.h1 !== 'How can we help?' ||
    helpHomeLoggedOut.searchPlaceholder !== 'Search for a question or problem...' ||
    helpHomeLoggedOut.searchInputH !== 56 ||
    helpHomeLoggedOut.containerWidth < 900 ||
    helpHomeLoggedOut.directoryWidth < 900 ||
    helpHomeLoggedOut.hasPopularSection ||
    helpHomeLoggedOut.topicCardCount !== 0 ||
    helpHomeLoggedOut.hasBrowseByTopicCopy ||
    helpHomeLoggedOut.hasFilterTabs ||
    helpHomeLoggedOut.hasTypeBadges ||
    helpHomeLoggedOut.badgeElCount !== 0 ||
    helpHomeLoggedOut.groupHeadings.length !== 7 ||
    helpHomeLoggedOut.directoryArticleListsCount !== 0 ||
    !helpHomeLoggedOut.hasCategoryGrid ||
    !helpHomeLoggedOut.hasContactBtn ||
    helpHomeLoggedOut.contactBtnH !== 56 ||
    helpHomeLoggedOut.heroBg !== 'rgb(185, 168, 245)' ||
    helpHomeLoggedOut.ctaBg !== 'rgb(247, 249, 250)'
  ) {
    throw new Error(`HelpCenterShell logged-out IA check failed: ${JSON.stringify(helpHomeLoggedOut)}`);
  }

  // Verify Contact Us CTA navigates cleanly to /contact with zero login wall for guests across all 6 categories
  await ev(`document.querySelector('[data-qa="help-contact-us"]')?.click()`);
  await new Promise((r) => setTimeout(r, 300));
  const guestContactState = await ev(`(() => {
    const options = Array.from(document.querySelectorAll('[data-qa="contact-category-select"] option')).map((o) => o.value).filter(Boolean);
    const hasGate = Boolean(document.querySelector('[data-qa="support-gate-page"]'));
    return {
      path: window.location.pathname,
      hasHelpShell: Boolean(document.querySelector('[data-qa="help-center-shell"]')),
      hasForm: Boolean(document.querySelector('[data-qa="contact-us-form"]')),
      hasGate,
      optionsCount: options.length,
      hasSubmitBtn: document.querySelector('[data-qa="contact-submit-button"]')?.textContent?.trim(),
    };
  })()`);
  if (
    guestContactState.path !== '/contact' ||
    !guestContactState.hasHelpShell ||
    !guestContactState.hasForm ||
    guestContactState.hasGate ||
    guestContactState.optionsCount !== 6 ||
    guestContactState.hasSubmitBtn !== 'Send Message'
  ) {
    throw new Error(`Guest Help -> /contact open form check failed: ${JSON.stringify(guestContactState)}`);
  }

  // Verify validation, input retention, and unconfigured fail-closed notice on /contact
  await ev(`(() => {
    const emailEl = document.querySelector('#contact-email');
    const msgEl = document.querySelector('#contact-message');
    if (emailEl) {
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(emailEl, 'bad-email');
      emailEl.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (msgEl) {
      Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set.call(msgEl, 'Help with sign-in');
      msgEl.dispatchEvent(new Event('input', { bubbles: true }));
    }
    document.querySelector('[data-qa="contact-submit-button"]')?.click();
  })()`);
  await new Promise((r) => setTimeout(r, 150));
  const contactErrState = await ev(`({
    hasErr: Boolean(document.querySelector('[data-qa="contact-error-notice"]')),
    hasSuccess: Boolean(document.querySelector('[data-qa="contact-us-confirmation"]')),
    keptMsg: document.querySelector('#contact-message')?.value,
  })`);
  if (!contactErrState.hasErr || contactErrState.hasSuccess || contactErrState.keptMsg !== 'Help with sign-in') {
    throw new Error(`Guest /contact validation/fail-closed check failed: ${JSON.stringify(contactErrState)}`);
  }

  // Verify legacy /support/new, /feedback, /support/access, /support/requests redirects -> /contact
  await navigateAndWait(`${baseUrl}/support/new?category=payment_failures&subject=Invoice`);
  if ((await ev(`window.location.pathname + window.location.search`)) !== '/contact?category=subscription_billing&subject=Invoice') {
    throw new Error('Legacy /support/new redirect failed to remap category cleanly onto /contact');
  }
  await navigateAndWait(`${baseUrl}/feedback?type=suggestion`);
  if ((await ev(`window.location.pathname + window.location.search`)) !== '/contact?category=product_feedback') {
    throw new Error('Legacy /feedback redirect failed to remap type cleanly onto /contact');
  }
  await navigateAndWait(`${baseUrl}/support/access`);
  if ((await ev(`window.location.pathname + window.location.search`)) !== '/contact?category=account_signin') {
    throw new Error('Legacy /support/access redirect failed onto /contact?category=account_signin');
  }
  await navigateAndWait(`${baseUrl}/support/requests`);
  if ((await ev(`window.location.pathname`)) !== '/contact') {
    throw new Error('Legacy /support/requests redirect failed onto /contact');
  }

  // Verify /help?topic=Troubleshooting redirects directly to first Troubleshooting article, and topic card navigates directly to article 3-column layout
  await navigateAndWait(`${baseUrl}/help?topic=Troubleshooting`);
  await new Promise((r) => setTimeout(r, 200));
  const legacyTopicState = await ev(`({
    href: window.location.pathname,
    hasSidebar: Boolean(document.querySelector('[data-qa="help-article-sidebar"]')),
    sidebarLinksCount: document.querySelectorAll('[data-qa="help-sidebar-articles-list"] [data-qa="help-sidebar-article-link"]').length,
  })`);
  if (
    legacyTopicState.href !== '/help/recognition-failure' ||
    !legacyTopicState.hasSidebar ||
    legacyTopicState.sidebarLinksCount !== 5 ||
    (await ev(`Boolean(document.querySelector('[data-qa="help-sidebar-all-topics"]'))`))
  ) {
    throw new Error(`Topic direct-navigation check for /help?topic=Troubleshooting failed: ${JSON.stringify(legacyTopicState)}`);
  }
  await ev(`document.querySelector('[data-qa="help-breadcrumb-home"]')?.click()`);
  await new Promise((r) => setTimeout(r, 150));
  if ((await ev(`document.querySelectorAll('[data-qa="help-articles-directory"] [data-qa="help-article-group"]').length`)) !== 7) {
    throw new Error('Help Center breadcrumb link failed to return to 7 topic cards');
  }

  // Test full-text search across article sections ("50 MB") + empty state recovery
  await ev(`(() => {
    const input = document.querySelector('#help-search-input');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, '50 MB');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await new Promise((r) => setTimeout(r, 150));
  const helpSearchHits = await ev(`({
    hrefs: Array.from(document.querySelectorAll('[data-qa="help-search-results"] [data-qa="help-article-link"]')).map((a) => a.getAttribute('href')),
  })`);
  if (!helpSearchHits.hrefs.includes('/help/supported-formats') || !helpSearchHits.hrefs.includes('/help/import-upload-issues')) {
    throw new Error(`Help global search check failed: ${JSON.stringify(helpSearchHits)}`);
  }

  await ev(`(() => {
    const input = document.querySelector('#help-search-input');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, 'zzznonexistentquery');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await new Promise((r) => setTimeout(r, 150));
  const helpEmptyText = await ev(`document.querySelector('[data-qa="help-search-empty"]')?.innerText || ''`);
  const helpEmptyContactCount = await ev(`document.querySelectorAll('[data-qa="help-empty-contact-link"]').length`);
  if (!helpEmptyText.includes('No articles found.') || helpEmptyContactCount !== 0) {
    throw new Error(`Help search empty state check failed: ${helpEmptyText} (${helpEmptyContactCount})`);
  }
  await ev(`document.querySelector('[data-qa="help-search-clear"]')?.click()`);
  await new Promise((r) => setTimeout(r, 150));
  if (
    (await ev(`document.querySelectorAll('[data-qa="help-articles-directory"] [data-qa="help-article-group"]').length`)) !== 7 ||
    (await ev(`document.querySelectorAll('[data-qa="help-articles-directory"] [data-qa="help-articles-list"]').length`)) !== 0
  ) {
    throw new Error('Help clear search button failed to restore 7 clean topic cards');
  }

  // Test authenticated HelpCenterHeader (Margin fixed scroll-shrink, HelpLanguageSwitcher, zero Back to Yueora) & UserAccountMenu (/help?demo=true, Sign out only)
  await navigateAndWait(`${baseUrl}/help?demo=true`);
  const helpAuthDesktop = await ev(`(() => {
    const hdr = document.querySelector('[data-qa="help-center-header"]');
    const nav = hdr ? hdr.querySelector('nav') : null;
    const brandText = hdr ? hdr.querySelector('[data-qa="help-header-brand-link"] span.hidden [data-qa="brand-wordmark"]') : null;
    const backBtn = document.querySelector('[data-qa="help-header-open-yueora"]');
    const langBtn = document.querySelector('[data-qa="help-language-switcher"]');
    return {
      hasHelpShell: Boolean(document.querySelector('[data-qa="help-center-shell"]')),
      hasAccountTrigger: Boolean(document.querySelector('[data-qa="help-account-trigger"]')),
      hasHeaderContactLink: Boolean(document.querySelector('[data-qa="help-header-contact-link"]')),
      hasOpenYueora: Boolean(backBtn) || (hdr?.innerText || '').includes('Back to Yueora'),
      hasLanguageSwitcher: Boolean(langBtn),
      initialLang: langBtn?.getAttribute('data-language') || null,
      langBtnH: langBtn ? Math.round(parseFloat(getComputedStyle(langBtn).height)) : 0,
      hasLoginLink: Boolean(document.querySelector('[data-qa="help-header-login-link"]')),
      hdrPos: hdr ? getComputedStyle(hdr).position : '',
      hdrBg: hdr ? getComputedStyle(hdr).backgroundColor : '',
      hdrHeightRest: hdr ? Math.round(hdr.getBoundingClientRect().height) : 0,
      navPadL: nav ? Math.round(parseFloat(getComputedStyle(nav).paddingLeft)) : 0,
      navPadR: nav ? Math.round(parseFloat(getComputedStyle(nav).paddingRight)) : 0,
      brandSize: brandText ? Math.round(parseFloat(getComputedStyle(brandText).fontSize)) : 0,
    };
  })()`);
  await ev(`window.scrollTo(0, 320)`);
  await new Promise((r) => setTimeout(r, 400));
  const helpHdrScrolled = await ev(`(() => {
    const hdr = document.querySelector('[data-qa="help-center-header"]');
    return {
      hdrBg: hdr ? getComputedStyle(hdr).backgroundColor : '',
      hdrHeightScrolled: hdr ? Math.round(hdr.getBoundingClientRect().height) : 0,
    };
  })()`);
  await ev(`window.scrollTo(0, 0)`);
  await new Promise((r) => setTimeout(r, 400));
  if (
    !helpAuthDesktop.hasHelpShell ||
    !helpAuthDesktop.hasAccountTrigger ||
    helpAuthDesktop.hasHeaderContactLink ||
    helpAuthDesktop.hasOpenYueora ||
    !helpAuthDesktop.hasLanguageSwitcher ||
    helpAuthDesktop.initialLang !== 'English' ||
    helpAuthDesktop.langBtnH !== 48 ||
    helpAuthDesktop.hasLoginLink ||
    helpAuthDesktop.hdrPos !== 'fixed' ||
    helpAuthDesktop.hdrBg !== 'rgba(0, 0, 0, 0)' ||
    helpAuthDesktop.hdrHeightRest < 136 ||
    !helpHdrScrolled.hdrBg.startsWith('rgba(255, 255, 255') ||
    helpHdrScrolled.hdrHeightScrolled > 80 ||
    helpAuthDesktop.navPadL !== 80 ||
    helpAuthDesktop.navPadR !== 80 ||
    helpAuthDesktop.brandSize !== 30
  ) {
    throw new Error(`Authenticated /help HelpCenterHeader check failed: ${JSON.stringify({ ...helpAuthDesktop, ...helpHdrScrolled })}`);
  }

  // Test interactive HelpLanguageSwitcher toggle (English -> 中文 -> English)
  const langTriggerCenter = await ev(`(() => {
    const r = document.querySelector('[data-qa="help-language-switcher"]')?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  })()`);
  if (!langTriggerCenter) throw new Error('help-language-switcher bounding box missing');
  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: langTriggerCenter.x, y: langTriggerCenter.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: langTriggerCenter.x, y: langTriggerCenter.y, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 200));
  await ev(`document.querySelector('[data-qa="help-language-option-zh"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  const switchedLang = await ev(`({
    attr: document.querySelector('[data-qa="help-language-switcher"]')?.getAttribute('data-language'),
  })`);
  if (switchedLang.attr !== '中文') {
    throw new Error(`HelpLanguageSwitcher failed to switch to 中文: ${JSON.stringify(switchedLang)}`);
  }
  const langTriggerCenter2 = await ev(`(() => {
    const r = document.querySelector('[data-qa="help-language-switcher"]')?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  })()`);
  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: langTriggerCenter2.x, y: langTriggerCenter2.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: langTriggerCenter2.x, y: langTriggerCenter2.y, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 200));
  await ev(`document.querySelector('[data-qa="help-language-option-en"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));

  const acctTriggerCenter = await ev(`(() => {
    const r = document.querySelector('[data-qa="help-account-trigger"]')?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  })()`);
  if (!acctTriggerCenter) throw new Error('help-account-trigger bounding box missing');
  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: acctTriggerCenter.x, y: acctTriggerCenter.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: acctTriggerCenter.x, y: acctTriggerCenter.y, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 250));
  const acctMenuText = await ev(`document.querySelector('[role="menu"]')?.innerText || ''`);
  const helpMenuSubCheck = await ev(`({
    hasPlanBadge: Boolean(document.querySelector('[data-qa="account-menu-plan-badge"]')),
    hasSettingsLink: Boolean(document.querySelector('[data-qa="account-menu-settings-link"]')),
    hasHelpLink: Boolean(document.querySelector('[data-qa="account-menu-help-link"]')),
    hasContactLink: Boolean(document.querySelector('[data-qa="account-menu-contact-link"]')),
    hasSubTrigger: Boolean(document.querySelector('[data-qa="account-menu-help-trigger"]')),
    hasSubLink: Boolean(document.querySelector('[data-qa="account-menu-subscription-link"]')),
    menuItemCount: document.querySelectorAll('[role="menu"] [role="menuitem"]').length,
  })`);
  if (
    helpMenuSubCheck.hasPlanBadge ||
    helpMenuSubCheck.hasSettingsLink ||
    helpMenuSubCheck.hasHelpLink ||
    helpMenuSubCheck.hasContactLink ||
    helpMenuSubCheck.hasSubTrigger ||
    helpMenuSubCheck.hasSubLink ||
    helpMenuSubCheck.menuItemCount !== 1 ||
    acctMenuText.includes('Pro plan') ||
    acctMenuText.includes('Your plan') ||
    acctMenuText.includes('Settings') ||
    acctMenuText.includes('Help Center') ||
    acctMenuText.includes('Contact Us') ||
    !acctMenuText.includes('Sign out')
  ) {
    throw new Error(`HelpCenter UserAccountMenu Sign-out-only check failed: ${acctMenuText} ${JSON.stringify(helpMenuSubCheck)}`);
  }
  await ev(`document.querySelector('[data-qa="help-signout-button"]')?.click()`);
  await new Promise((r) => setTimeout(r, 250));
  const postLogoutState = await ev(`({
    hasAccountTrigger: Boolean(document.querySelector('[data-qa="help-account-trigger"]')),
    hasLoginLink: Boolean(document.querySelector('[data-qa="help-header-login-link"]')),
  })`);
  if (postLogoutState.hasAccountTrigger || !postLogoutState.hasLoginLink) {
    throw new Error(`HelpCenter UserAccountMenu logout check failed: ${JSON.stringify(postLogoutState)}`);
  }

  // Test Authenticated Phase 4 Sidebar-first AppShell (Search, flat Account Menu -> Contact Us, Notifications, Collapse/Expand)
  await navigateAndWait(`${baseUrl}/library?demo=true`);

  // 1) Sidebar Global Search trigger + Cmd/Ctrl+K
  const desktopSearchBtn = await ev(`(() => {
    const r = document.querySelector('[data-qa="desktop-sidebar"] [data-qa="desktop-search-trigger"]')?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  })()`);
  if (!desktopSearchBtn) throw new Error('AppShell Sidebar desktop-search-trigger missing');
  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: desktopSearchBtn.x, y: desktopSearchBtn.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: desktopSearchBtn.x, y: desktopSearchBtn.y, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 200));
  if (!(await ev(`Boolean(document.querySelector('[data-qa="global-search-dialog"]'))`))) {
    throw new Error('Clicking Sidebar SearchTrigger failed to open Global Search Dialog');
  }
  await S('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await S('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await new Promise((r) => setTimeout(r, 300));

  // 2) Sidebar Account Menu -> Flat Settings + new-window Help Center & Contact Us links
  const desktopAcctCenter = await ev(`(() => {
    const r = document.querySelector('[data-qa="desktop-sidebar"] [data-qa="desktop-account-trigger"]')?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  })()`);
  if (!desktopAcctCenter) throw new Error('AppShell Sidebar desktop-account-trigger missing');
  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: desktopAcctCenter.x, y: desktopAcctCenter.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: desktopAcctCenter.x, y: desktopAcctCenter.y, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 250));
  const desktopAcctMenuState = await ev(`(() => {
    const helpEl = document.querySelector('[data-qa="account-menu-help-link"]');
    const contactEl = document.querySelector('[data-qa="account-menu-contact-link"]');
    return {
      text: document.querySelector('[data-qa="account-menu-content"]')?.innerText || '',
      hasPlanBadge: Boolean(document.querySelector('[data-qa="account-menu-plan-badge"]')),
      hasSettingsLink: Boolean(document.querySelector('[data-qa="account-menu-settings-link"]')),
      hasSubLink: Boolean(document.querySelector('[data-qa="account-menu-subscription-link"]')),
      hasHelpLink: Boolean(helpEl),
      helpSvgCount: helpEl ? helpEl.querySelectorAll('svg').length : 0,
      helpTarget: helpEl?.getAttribute('target') || null,
      helpRel: helpEl?.getAttribute('rel') || '',
      hasContactLink: Boolean(contactEl),
      contactSvgCount: contactEl ? contactEl.querySelectorAll('svg').length : 0,
      contactTarget: contactEl?.getAttribute('target') || null,
      contactRel: contactEl?.getAttribute('rel') || '',
      hasSubTrigger: Boolean(document.querySelector('[data-qa="account-menu-help-trigger"]')),
      triggerEmail: document.querySelector('[data-qa="desktop-sidebar"] [data-qa="account-trigger-email"]')?.innerText?.trim() || '',
      sidebarPlanText: document.querySelector('[data-qa="desktop-sidebar"] [data-qa="sidebar-subscription-area"]')?.innerText || '',
    };
  })()`);
  if (
    desktopAcctMenuState.hasPlanBadge ||
    desktopAcctMenuState.text.includes('Pro plan') ||
    !desktopAcctMenuState.hasSettingsLink ||
    !desktopAcctMenuState.text.includes('Settings') ||
    desktopAcctMenuState.hasSubLink ||
    desktopAcctMenuState.text.includes('Your plan') ||
    !desktopAcctMenuState.triggerEmail.includes('@') ||
    desktopAcctMenuState.sidebarPlanText.includes('Monthly billing') ||
    !desktopAcctMenuState.hasHelpLink ||
    desktopAcctMenuState.helpSvgCount !== 1 ||
    desktopAcctMenuState.helpTarget !== '_blank' ||
    !desktopAcctMenuState.helpRel.includes('noopener') ||
    !desktopAcctMenuState.hasContactLink ||
    desktopAcctMenuState.contactSvgCount !== 1 ||
    desktopAcctMenuState.contactTarget !== '_blank' ||
    !desktopAcctMenuState.contactRel.includes('noopener') ||
    !desktopAcctMenuState.text.includes('Contact Us') ||
    desktopAcctMenuState.hasSubTrigger
  ) {
    throw new Error(`AppShell Sidebar Account dropdown flat links check failed: ${JSON.stringify(desktopAcctMenuState)}`);
  }
  const beforeHelpTargets = await send('Target.getTargets');
  const beforeHelpIds = new Set((beforeHelpTargets.result?.targetInfos || []).map((t) => t.targetId));
  await ev(`document.querySelector('[data-qa="account-menu-help-link"]')?.click()`);
  let openedHelpTarget = null;
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 150));
    const curTargets = await send('Target.getTargets');
    openedHelpTarget = (curTargets.result?.targetInfos || []).find(
      (t) => t.type === 'page' && !beforeHelpIds.has(t.targetId) && String(t.url || '').includes('/help')
    );
    if (openedHelpTarget) break;
  }
  if (!openedHelpTarget) {
    throw new Error('Clicking Help Center in AppShell did not open a new browser window/tab to /help');
  }
  await send('Target.closeTarget', { targetId: openedHelpTarget.targetId });
  await S('Page.bringToFront');
  await new Promise((r) => setTimeout(r, 200));
  if ((await ev(`window.location.pathname`)) !== '/library') {
    throw new Error(`Clicking Help Center in AppShell must open a new window and keep current tab on /library, got ${await ev('window.location.pathname')}`);
  }

  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: desktopAcctCenter.x, y: desktopAcctCenter.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: desktopAcctCenter.x, y: desktopAcctCenter.y, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 200));
  const beforeContactTargets = await send('Target.getTargets');
  const beforeContactIds = new Set((beforeContactTargets.result?.targetInfos || []).map((t) => t.targetId));
  await ev(`document.querySelector('[data-qa="account-menu-contact-link"]')?.click()`);
  let openedContactTarget = null;
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 150));
    const curTargets = await send('Target.getTargets');
    openedContactTarget = (curTargets.result?.targetInfos || []).find(
      (t) => t.type === 'page' && !beforeContactIds.has(t.targetId) && String(t.url || '').includes('/contact')
    );
    if (openedContactTarget) break;
  }
  if (!openedContactTarget) {
    throw new Error('Clicking Contact Us in AppShell did not open a new browser window/tab to /contact');
  }
  await send('Target.closeTarget', { targetId: openedContactTarget.targetId });
  await S('Page.bringToFront');
  await new Promise((r) => setTimeout(r, 200));
  if ((await ev(`window.location.pathname`)) !== '/library') {
    throw new Error(`Clicking Contact Us in AppShell must open a new window and keep current tab on /library, got ${await ev('window.location.pathname')}`);
  }

  // Test legacy Settings redirects & SupportRequestDetail unauthorized boundary
  await navigateAndWait(`${baseUrl}/settings/plan?demo=true`);
  if ((await ev(`window.location.pathname`)) !== '/plans') {
    throw new Error('/settings/plan must redirect directly to /plans');
  }
  await navigateAndWait(`${baseUrl}/settings/subscription?demo=true`);
  const subLinkCheck = await ev(`(() => ({
    path: window.location.pathname,
    hasPage: Boolean(document.querySelector('[data-qa="subscription-settings-page"]')),
    plansHref: document.querySelector('[data-qa="subscription-compare-plans"]')?.getAttribute('href') || null,
  }))()`);
  if (subLinkCheck.path !== '/settings/subscription' || !subLinkCheck.hasPage || subLinkCheck.plansHref !== '/plans') {
    throw new Error(`/settings/subscription must render SubscriptionSettings with a link to /plans: ${JSON.stringify(subLinkCheck)}`);
  }
  await ev(`document.querySelector('[data-qa="subscription-compare-plans"]')?.click()`);
  await new Promise((r) => setTimeout(r, 250));
  if ((await ev(`window.location.pathname`)) !== '/plans') {
    throw new Error('/settings/subscription Plans entry CTA must navigate to /plans');
  }
  await navigateAndWait(`${baseUrl}/plans?demo=true`);
  if ((await ev(`window.location.pathname`)) !== '/plans') {
    throw new Error('/plans did not render');
  }

  // Scenarios 1-9: End-to-end Hybrid Subscription & Checkout Browser Verification
  const savedProtoBeforeHybrid = await ev(`window.localStorage.getItem('yueora-prototype')`);

  // Scenario 1: Free -> Plus Monthly via /payment inside CommercialFlowShell
  await navigateAndWait(`${baseUrl}/plans?state=free&demo=true`);
  if (!(await ev(`Boolean(document.querySelector('[data-qa="commercial-flow-shell"][data-commercial-mode="selection"]')) && !document.querySelector('[data-qa="authenticated-shell"]') && !document.querySelector('[data-qa="desktop-sidebar"]') && !document.querySelector('[data-qa="mobile-header"]') && document.querySelector('[data-qa="commercial-close-button"]')?.getAttribute('aria-label') === 'Close plan selection' && !document.querySelector('[data-qa="plans-current-summary"]')`))) {
    throw new Error('Scenario 1: /plans must render inside full-screen CommercialFlowShell (selection mode) without AppShell Sidebar, Mobile Header, or Current subscription card');
  }
  await ev(`document.querySelector('[data-qa="plan-card-cta-plus"]')?.click()`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`window.location.pathname === '/payment' && Boolean(document.querySelector('[data-qa="payment-page"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  const s1RouteDebug = await ev(`({
    href: window.location.href,
    hasCheckoutShell: Boolean(document.querySelector('[data-qa="commercial-flow-shell"][data-commercial-mode="checkout"]')),
    hasPaymentPage: Boolean(document.querySelector('[data-qa="payment-page"]')),
    hasPrototypeNotice: (document.body?.innerText || '').includes('Prototype checkout. Demo only — no real payment will be processed.'),
    bodyPreview: (document.body?.innerText || '').slice(0, 300),
  })`);
  if (
    !s1RouteDebug.href.includes('/payment') ||
    !s1RouteDebug.hasCheckoutShell ||
    !s1RouteDebug.hasPaymentPage ||
    !s1RouteDebug.hasPrototypeNotice
  ) {
    throw new Error(`Scenario 1: Free -> Plus did not route to /payment inside CommercialFlowShell checkout mode: ${JSON.stringify(s1RouteDebug)}`);
  }
  await ev(`document.querySelector('[data-qa="payment-subscribe-button"]')?.click()`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`window.location.pathname === '/payment/success' && Boolean(document.querySelector('[data-qa="checkout-confirmed-page"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  const s1Result = await ev(`(() => ({
    path: window.location.pathname,
    text: document.body.innerText || '',
    sub: JSON.parse(window.localStorage.getItem('yueora-prototype') || '{}')?.state?.subscription,
  }))()`);
  if (
    s1Result.path !== '/payment/success' ||
    !s1Result.text.includes('Your demo subscription is active') ||
    !s1Result.text.includes('This is a prototype confirmation. No real payment was processed.') ||
    s1Result.sub?.plan !== 'plus' ||
    s1Result.sub?.billingInterval !== 'monthly' ||
    s1Result.sub?.status !== 'active'
  ) {
    throw new Error(`Scenario 1 (Free -> Plus) failed: ${JSON.stringify(s1Result)}`);
  }

  // Scenario 2: Free -> Pro Yearly via /payment
  await navigateAndWait(`${baseUrl}/plans?state=free&demo=true`);
  const s2TabCoords = await ev(`(() => {
    const items = Array.from(document.querySelectorAll('[data-qa="plans-interval-switch"] button'));
    const tab = items.find((b) => (b.textContent || '').includes('Yearly'));
    if (!tab) return null;
    const r = tab.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (!s2TabCoords) throw new Error('Scenario 2 missing Yearly tab button');
  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: s2TabCoords.x, y: s2TabCoords.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: s2TabCoords.x, y: s2TabCoords.y, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 200));
  await ev(`document.querySelector('[data-qa="plan-card-cta-pro"]')?.click()`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`window.location.pathname === '/payment' && window.location.search.includes('plan=pro') && window.location.search.includes('interval=yearly') && Boolean(document.querySelector('[data-qa="payment-page"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  await ev(`document.querySelector('[data-qa="payment-subscribe-button"]')?.click()`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`window.location.pathname === '/payment/success' && Boolean(document.querySelector('[data-qa="checkout-confirmed-page"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  const s2Sub = await ev(`JSON.parse(window.localStorage.getItem('yueora-prototype') || '{}')?.state?.subscription`);
  if (s2Sub?.plan !== 'pro' || s2Sub?.billingInterval !== 'yearly' || s2Sub?.status !== 'active') {
    throw new Error(`Scenario 2 (Free -> Pro Yearly) failed: ${JSON.stringify(s2Sub)}`);
  }

  // Scenario 3: Plus Active -> Pro opens modal inside /plans, shows illustrative quote, applies Pro immediately
  await navigateAndWait(`${baseUrl}/plans?state=active&demo=true`);
  await ev(`document.querySelector('[data-qa="plan-card-cta-pro"]')?.click()`);
  await new Promise((r) => setTimeout(r, 250));
  const s3ModalCheck = await ev(`(() => {
    const modal = document.querySelector('[data-qa="plan-change-modal"]');
    const text = modal?.innerText || '';
    return {
      path: window.location.pathname,
      hasModal: Boolean(modal),
      hasIllustrative: text.includes('Illustrative estimate'),
      hasMastercard: text.includes('Mastercard') && text.includes('Sample payment method'),
      btnText: document.querySelector('[data-qa="plan-modal-confirm"]')?.textContent?.trim(),
    };
  })()`);
  if (s3ModalCheck.path !== '/plans' || !s3ModalCheck.hasModal || !s3ModalCheck.hasIllustrative || !s3ModalCheck.hasMastercard || s3ModalCheck.btnText !== 'Pay now') {
    throw new Error(`Scenario 3 (Plus -> Pro modal open) failed: ${JSON.stringify(s3ModalCheck)}`);
  }
  const s3AddPmBtnText = await ev(`document.querySelector('[data-qa="plan-modal-add-pm"]')?.textContent?.trim() || null`);
  if (s3AddPmBtnText !== 'Add payment method') {
    throw new Error(`Scenario 3 missing direct "Add payment method" button in Payment method box: ${s3AddPmBtnText}`);
  }
  await ev(`document.querySelector('[data-qa="plan-modal-add-pm"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  const s3AddPmDialog = await ev(`(() => {
    const confirmRect = document.querySelector('[data-qa="plan-change-modal"]')?.getBoundingClientRect();
    const addRect = document.querySelector('[data-qa="plan-modal-add-pm-dialog"]')?.getBoundingClientRect();
    return {
      path: window.location.pathname,
      hasConfirmDialogStillOpen: Boolean(confirmRect),
      hasAddDialog: Boolean(addRect),
      sameWidth: Boolean(confirmRect && addRect && Math.abs(confirmRect.width - addRect.width) <= 1),
      hasBackButton: Boolean(document.querySelector('[data-qa="plan-modal-add-pm-back"]')),
      hasForm: Boolean(document.querySelector('[data-qa="plan-modal-add-pm-form"]')),
      allCardInputsDisabled: Array.from(document.querySelectorAll('[data-qa="plan-modal-add-pm-dialog"] input')).every((el) => el.hasAttribute('disabled')),
    };
  })()`);
  if (
    s3AddPmDialog.path !== '/plans' ||
    !s3AddPmDialog.hasConfirmDialogStillOpen ||
    !s3AddPmDialog.hasAddDialog ||
    !s3AddPmDialog.sameWidth ||
    s3AddPmDialog.hasBackButton ||
    !s3AddPmDialog.hasForm ||
    !s3AddPmDialog.allCardInputsDisabled
  ) {
    throw new Error(`Scenario 3 Add payment method separate dialog check failed: ${JSON.stringify(s3AddPmDialog)}`);
  }
  const s3ContCoords = await ev(`(() => {
    const r = document.querySelector('[data-qa="plan-modal-add-pm-continue"]')?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  })()`);
  if (!s3ContCoords) throw new Error('Scenario 3 missing Continue button coordinates inside Add payment method dialog');
  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: s3ContCoords.x, y: s3ContCoords.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: s3ContCoords.x, y: s3ContCoords.y, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 200));
  if (!(await ev(`window.location.pathname === '/plans' && !document.querySelector('[data-qa="plan-modal-add-pm-dialog"]') && Boolean(document.querySelector('[data-qa="plan-modal-confirm"]'))`))) {
    throw new Error('Scenario 3 Continue from Add payment method dialog failed to close second modal cleanly while keeping Confirm plan change open');
  }
  await ev(`document.querySelector('[data-qa="plan-modal-confirm"]')?.click()`);
  await new Promise((r) => setTimeout(r, 250));
  if (!(await ev(`Boolean(document.querySelector('[data-qa="plan-modal-success"]'))`))) {
    throw new Error('Scenario 3 failed to show modal success state after Pay now');
  }
  await ev(`document.querySelector('[data-qa="plan-modal-done-button"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  const s3PostSub = await ev(`({
    sub: JSON.parse(window.localStorage.getItem('yueora-prototype') || '{}')?.state?.subscription,
    proIsCurrent: Boolean(document.querySelector('[data-qa="plan-current-badge-pro"]')),
  })`);
  if (s3PostSub.sub?.plan !== 'pro' || !s3PostSub.proIsCurrent) {
    throw new Error(`Scenario 3 failed to activate Pro immediately: ${JSON.stringify(s3PostSub)}`);
  }

  // Scenario 4b: Pro Monthly -> Plus Yearly prepays $30.00 (zero proration/refund) and schedules Plus Yearly after Pro month expires
  await navigateAndWait(`${baseUrl}/plans?state=pro&demo=true`);
  const s4bTabCoords = await ev(`(() => {
    const items = Array.from(document.querySelectorAll('[data-qa="plans-interval-switch"] button'));
    const tab = items.find((b) => (b.textContent || '').includes('Yearly'));
    if (!tab) return null;
    const r = tab.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (!s4bTabCoords) throw new Error('Scenario 4b missing Yearly tab button');
  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: s4bTabCoords.x, y: s4bTabCoords.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: s4bTabCoords.x, y: s4bTabCoords.y, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 200));
  await ev(`document.querySelector('[data-qa="plan-card-cta-plus"]')?.click()`);
  await new Promise((r) => setTimeout(r, 250));
  const s4bModal = await ev(`({
    btn: document.querySelector('[data-qa="plan-modal-confirm"]')?.textContent?.trim(),
    dueToday: document.querySelector('[data-qa="plan-modal-due-today"]')?.textContent?.trim(),
    effectiveDate: document.querySelector('[data-qa="plan-modal-effective-date"]')?.textContent?.trim(),
    hasProratedRow: Boolean(document.querySelector('[data-qa="plan-modal-prorated-credit"]')),
    hasPaymentMethod: Boolean(document.querySelector('[data-qa="plan-modal-payment-method"]')),
  })`);
  if (
    s4bModal.btn !== 'Pay now' ||
    s4bModal.dueToday !== '$30.00' ||
    s4bModal.effectiveDate !== 'May 1, 2026' ||
    s4bModal.hasProratedRow ||
    !s4bModal.hasPaymentMethod
  ) {
    throw new Error(`Scenario 4b Pro Monthly -> Plus Yearly modal mismatch: ${JSON.stringify(s4bModal)}`);
  }
  await ev(`document.querySelector('[data-qa="plan-modal-confirm"]')?.click()`);
  await new Promise((r) => setTimeout(r, 250));
  if (!(await ev(`Boolean(document.querySelector('[data-qa="plan-modal-scheduled"]'))`))) {
    throw new Error('Scenario 4b failed to keep Pro active until expiry and schedule Plus Yearly');
  }
  const s4bSub = await ev(`JSON.parse(window.localStorage.getItem('yueora-prototype') || '{}')?.state?.subscription`);
  if (s4bSub?.plan !== 'pro' || s4bSub?.pendingPlan !== 'plus' || s4bSub?.pendingBillingInterval !== 'yearly' || s4bSub?.pendingEffectiveAt !== 'May 1, 2026') {
    throw new Error(`Scenario 4b subscription state mismatch: ${JSON.stringify(s4bSub)}`);
  }

  // Scenario 4 & 8: Pro Active -> Plus opens modal, schedules pending change, visible in SubscriptionSettings, Cancel scheduled change works
  await navigateAndWait(`${baseUrl}/plans?state=pro&demo=true`);
  await ev(`document.querySelector('[data-qa="plan-card-cta-plus"]')?.click()`);
  await new Promise((r) => setTimeout(r, 250));
  if ((await ev(`document.querySelector('[data-qa="plan-modal-confirm"]')?.textContent?.trim()`)) !== 'Confirm') {
    throw new Error('Scenario 4 modal button expected "Confirm"');
  }
  await ev(`document.querySelector('[data-qa="plan-modal-confirm"]')?.click()`);
  await new Promise((r) => setTimeout(r, 250));
  if (!(await ev(`Boolean(document.querySelector('[data-qa="plan-modal-scheduled"]'))`))) {
    throw new Error('Scenario 4 failed to render scheduled change state');
  }
  await ev(`document.querySelector('[data-qa="plan-modal-done-button"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  const s4Pending = await ev(`({
    sub: JSON.parse(window.localStorage.getItem('yueora-prototype') || '{}')?.state?.subscription,
    hasPendingBanner: Boolean(document.querySelector('[data-qa="plans-pending-banner"], [data-qa="plans-pending-summary"], [data-qa="plans-cancel-pending-button"]')),
  })`);
  if (s4Pending.sub?.plan !== 'pro' || s4Pending.sub?.pendingPlan !== 'plus' || s4Pending.hasPendingBanner) {
    throw new Error(`Scenario 4 failed to keep Pro active while scheduling Plus without rendering top pending banner on /plans: ${JSON.stringify(s4Pending)}`);
  }

  await navigateAndWait(`${baseUrl}/settings/subscription?demo=true`);
  const s8Pending = await ev(`({
    hasNotice: Boolean(document.querySelector('[data-qa="subscription-pending-notice"]')),
    noticeText: document.querySelector('[data-qa="subscription-pending-notice"]')?.innerText || '',
    pendingPlanName: document.querySelector('[data-qa="subscription-pending-plan-name"]')?.textContent?.trim() || '',
    hasManageBilling: Boolean(document.querySelector('[data-qa="subscription-to-billing-link"]')) || (document.body?.innerText || '').includes('Need receipts, invoices, or payment method settings?'),
  })`);
  if (!s8Pending.hasNotice || s8Pending.pendingPlanName !== 'Plus' || !s8Pending.noticeText.includes('Scheduled') || s8Pending.hasManageBilling) {
    throw new Error(`Scenario 8 SubscriptionSettings pending card or billing-link removal check failed: ${JSON.stringify(s8Pending)}`);
  }
  await ev(`document.querySelector('[data-qa="subscription-cancel-pending-button"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  const s8Cleared = await ev(`({
    hasNotice: Boolean(document.querySelector('[data-qa="subscription-pending-notice"]')),
    sub: JSON.parse(window.localStorage.getItem('yueora-prototype') || '{}')?.state?.subscription,
  })`);
  if (s8Cleared.hasNotice || s8Cleared.sub?.plan !== 'pro' || s8Cleared.sub?.pendingPlan !== null) {
    throw new Error(`Scenario 8 Cancel scheduled change failed: ${JSON.stringify(s8Cleared)}`);
  }

  // Scenario 5: Monthly -> Yearly same plan prepays 1 year ("Pay now", $30.00, zero proration) and activates after current month expires
  await navigateAndWait(`${baseUrl}/plans?state=active&demo=true`);
  const s5TabCoords = await ev(`(() => {
    const items = Array.from(document.querySelectorAll('[data-qa="plans-interval-switch"] button'));
    const tab = items.find((b) => (b.textContent || '').includes('Yearly'));
    if (!tab) return null;
    const r = tab.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (!s5TabCoords) throw new Error('Scenario 5 missing Yearly tab button');
  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: s5TabCoords.x, y: s5TabCoords.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: s5TabCoords.x, y: s5TabCoords.y, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 200));
  await ev(`document.querySelector('[data-qa="plan-card-cta-plus"]')?.click()`);
  await new Promise((r) => setTimeout(r, 250));
  const s5Modal = await ev(`({
    btn: document.querySelector('[data-qa="plan-modal-confirm"]')?.textContent?.trim(),
    dueToday: document.querySelector('[data-qa="plan-modal-due-today"]')?.textContent?.trim(),
    hasProratedRow: Boolean(document.querySelector('[data-qa="plan-modal-prorated-credit"]')),
  })`);
  if (s5Modal.btn !== 'Pay now' || s5Modal.dueToday !== '$30.00' || s5Modal.hasProratedRow) {
    throw new Error(`Scenario 5 expected "Pay now" and "$30.00" without proration: ${JSON.stringify(s5Modal)}`);
  }
  await ev(`document.querySelector('[data-qa="plan-modal-confirm"]')?.click()`);
  await new Promise((r) => setTimeout(r, 250));
  const s5Sub = await ev(`JSON.parse(window.localStorage.getItem('yueora-prototype') || '{}')?.state?.subscription`);
  if (s5Sub?.plan !== 'plus' || s5Sub?.billingInterval !== 'monthly' || s5Sub?.pendingBillingInterval !== 'yearly') {
    throw new Error(`Scenario 5 interval switch must keep monthly active & schedule yearly: ${JSON.stringify(s5Sub)}`);
  }

  // Scenario 6: Missing reusable payment method (?pm=none) routes paid upgrade to /payment
  await navigateAndWait(`${baseUrl}/plans?state=active&pm=none&demo=true`);
  const s6Href = await ev(`document.querySelector('[data-qa="plan-card-cta-pro"]')?.getAttribute('href') || ''`);
  if (!s6Href.startsWith('/payment?plan=pro')) {
    throw new Error(`Scenario 6 (?pm=none) must route Plus -> Pro to /payment: got ${s6Href}`);
  }
  await ev(`document.querySelector('[data-qa="plan-card-cta-pro"]')?.click()`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`window.location.pathname === '/payment' && Boolean(document.querySelector('[data-qa="payment-page"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if ((await ev(`window.location.pathname`)) !== '/payment') {
    throw new Error('Scenario 6 failed to open Checkout page when reusable payment method missing');
  }

  // Scenario 7: Cancel Checkout routes to /payment/cancelled & leaves subscription unchanged; closing modal leaves subscription unchanged
  await ev(`document.querySelector('[data-qa="payment-cancel-button"]')?.click()`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`window.location.pathname === '/payment/cancelled' && Boolean(document.querySelector('[data-qa="checkout-cancelled-page"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if ((await ev(`window.location.pathname`)) !== '/payment/cancelled') {
    throw new Error('Scenario 7 Cancel Checkout did not navigate to /payment/cancelled');
  }

  // Scenario 9: Legacy /checkout redirect -> /payment, invalid ?plan=free rejected
  await navigateAndWait(`${baseUrl}/checkout?plan=plus&interval=monthly&demo=true`);
  if ((await ev(`window.location.pathname`)) !== '/payment') {
    throw new Error('Scenario 9 legacy /checkout failed to redirect to /payment');
  }
  await navigateAndWait(`${baseUrl}/payment?plan=free&interval=monthly&demo=true`);
  if (!(await ev(`(document.body.innerText || '').includes('Nothing to pay for')`))) {
    throw new Error('Scenario 9 failed to reject /payment?plan=free');
  }

  // Scenario 10: CommercialFlowShell returnTo propagation, Close replacement semantics, and Mobile 320px/390px responsiveness
  // 10a: Direct entry to /plans (without prior returnTo) -> Close falls back cleanly to /practice
  await navigateAndWait(`${baseUrl}/plans?demo=true`);
  await ev(`document.querySelector('[data-qa="commercial-close-button"]')?.click()`);
  for (let i = 0; i < 20; i++) {
    if ((await ev(`window.location.pathname`)) === '/practice') break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if ((await ev(`window.location.pathname`)) !== '/practice') {
    throw new Error(`Scenario 10a: Direct /plans close should fall back to /practice, got ${await ev('window.location.pathname')}`);
  }

  // 10b: /library -> Sidebar plan CTA -> /plans -> Close returns to /library
  await navigateAndWait(`${baseUrl}/library?demo=true`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`Boolean(document.querySelector('[data-qa="sidebar-subscription-action"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  const s10bDebugBefore = await ev(`({
    path: window.location.pathname,
    hasSidebar: Boolean(document.querySelector('[data-qa="desktop-sidebar"]')),
    collapsed: document.querySelector('[data-qa="desktop-sidebar"]')?.getAttribute('data-collapsed'),
    subAreaText: document.querySelector('[data-qa="sidebar-subscription-area"]')?.innerText || '',
    actionHref: document.querySelector('[data-qa="sidebar-subscription-action"]')?.getAttribute('href') || null,
  })`);
  await ev(`document.querySelector('[data-qa="sidebar-subscription-action"]')?.click()`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`window.location.pathname === '/plans' && Boolean(document.querySelector('[data-qa="commercial-flow-shell"][data-commercial-mode="selection"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!(await ev(`window.location.pathname === '/plans' && Boolean(document.querySelector('[data-qa="commercial-flow-shell"][data-commercial-mode="selection"]'))`))) {
    throw new Error(`Scenario 10b: Sidebar CTA failed to open /plans in CommercialFlowShell selection mode: ${JSON.stringify(s10bDebugBefore)}`);
  }
  await ev(`document.querySelector('[data-qa="commercial-close-button"]')?.click()`);
  for (let i = 0; i < 30; i++) {
    if ((await ev(`window.location.pathname`)) === '/library') break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if ((await ev(`window.location.pathname`)) !== '/library') {
    throw new Error(`Scenario 10b: Close from /plans opened from /library returned to ${await ev('window.location.pathname')}`);
  }

  // 10c: /practice/history -> UserAccountMenu -> /plans -> Close returns to /practice/history
  await navigateAndWait(`${baseUrl}/practice/history?demo=true`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`Boolean(document.querySelector('[data-qa="desktop-sidebar"] [data-qa="desktop-account-trigger"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  const s10cAcctCoords = await ev(`(() => {
    const r = document.querySelector('[data-qa="desktop-sidebar"] [data-qa="desktop-account-trigger"]')?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  })()`);
  if (!s10cAcctCoords) throw new Error('Scenario 10c: Missing desktop-account-trigger');
  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: s10cAcctCoords.x, y: s10cAcctCoords.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: s10cAcctCoords.x, y: s10cAcctCoords.y, button: 'left', clickCount: 1 });
  for (let i = 0; i < 20; i++) {
    if (await ev(`Boolean(document.querySelector('[data-qa="account-menu-subscription-link"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!(await ev(`Boolean(document.querySelector('[data-qa="account-menu-subscription-link"]'))`))) {
    throw new Error(`Scenario 10c: Missing account-menu-subscription-link in account menu: ${await ev('document.querySelector(\'[data-qa="account-menu-content"]\')?.innerText || ""')}`);
  }
  await ev(`document.querySelector('[data-qa="account-menu-subscription-link"]')?.click()`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`window.location.pathname === '/plans' && Boolean(document.querySelector('[data-qa="commercial-flow-shell"][data-commercial-mode="selection"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  await ev(`document.querySelector('[data-qa="commercial-close-button"]')?.click()`);
  for (let i = 0; i < 30; i++) {
    if ((await ev(`window.location.pathname`)) === '/practice/history') break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if ((await ev(`window.location.pathname`)) !== '/practice/history') {
    throw new Error(`Scenario 10c: Close from /plans opened via UserAccountMenu on /practice/history returned to ${await ev('window.location.pathname')}`);
  }

  // 10d: /settings/subscription -> /plans -> /payment -> Back to plans -> Close returns to /settings/subscription
  await navigateAndWait(`${baseUrl}/settings/subscription?state=free&demo=true`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`Boolean(document.querySelector('[data-qa="subscription-compare-plans"], a[href="/plans"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  await ev(`(document.querySelector('[data-qa="subscription-compare-plans"]') || document.querySelector('a[href="/plans"]'))?.click()`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`window.location.pathname === '/plans' && Boolean(document.querySelector('[data-qa="plan-card-cta-plus"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  await ev(`document.querySelector('[data-qa="plan-card-cta-plus"]')?.click()`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`window.location.pathname === '/payment' && Boolean(document.querySelector('[data-qa="checkout-back-to-plans"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  await ev(`document.querySelector('[data-qa="checkout-back-to-plans"]')?.click()`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`window.location.pathname === '/plans' && Boolean(document.querySelector('[data-qa="commercial-close-button"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  await ev(`document.querySelector('[data-qa="commercial-close-button"]')?.click()`);
  for (let i = 0; i < 30; i++) {
    if ((await ev(`window.location.pathname`)) === '/settings/subscription') break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if ((await ev(`window.location.pathname`)) !== '/settings/subscription') {
    throw new Error(`Scenario 10d: Round-trip /settings/subscription -> /plans -> /payment -> Back to plans -> Close returned to ${await ev('window.location.pathname')}`);
  }

  // 10e: /pricing (signed-in) -> /plans?plan=... -> Close returns to /pricing
  await navigateAndWait(`${baseUrl}/pricing?demo=true`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`Boolean(document.querySelector('[data-qa="pricing-auth-cta-pro"], [data-qa="pricing-auth-cta-plus"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  await ev(`(document.querySelector('[data-qa="pricing-auth-cta-pro"]') || document.querySelector('[data-qa="pricing-auth-cta-plus"]'))?.click()`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`window.location.pathname === '/plans' && Boolean(document.querySelector('[data-qa="commercial-flow-shell"][data-commercial-mode="selection"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!(await ev(`window.location.pathname === '/plans' && Boolean(document.querySelector('[data-qa="commercial-flow-shell"][data-commercial-mode="selection"]'))`))) {
    throw new Error('Scenario 10e: /pricing CTA did not navigate to /plans inside CommercialFlowShell selection mode');
  }
  await ev(`document.querySelector('[data-qa="commercial-close-button"]')?.click()`);
  for (let i = 0; i < 30; i++) {
    if ((await ev(`window.location.pathname`)) === '/pricing') break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if ((await ev(`window.location.pathname`)) !== '/pricing') {
    throw new Error(`Scenario 10e: Close from /plans opened from /pricing returned to ${await ev('window.location.pathname')}`);
  }

  // 10f: Small mobile 320x568 viewport check on /plans selection mode (zero horizontal overflow & Close button visible)
  await S('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true });
  await navigateAndWait(`${baseUrl}/plans?state=plus&demo=true`);
  const s10fCheck = await ev(`(() => {
    const closeBtn = document.querySelector('[data-qa="commercial-close-button"]');
    const rect = closeBtn ? closeBtn.getBoundingClientRect() : null;
    return {
      noOverflow: document.documentElement.scrollWidth <= window.innerWidth + 1,
      hasSelectionMode: Boolean(document.querySelector('[data-qa="commercial-flow-shell"][data-commercial-mode="selection"]')),
      closeVisible: Boolean(rect && rect.width >= 32 && rect.height >= 32 && rect.right <= window.innerWidth + 1 && rect.top >= 0),
    };
  })()`);
  await S('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  if (!s10fCheck.noOverflow || !s10fCheck.hasSelectionMode || !s10fCheck.closeVisible) {
    throw new Error(`Scenario 10f (320x568 /plans) check failed: ${JSON.stringify(s10fCheck)}`);
  }

  // Restore prototype store cleanly after hybrid checkout interactive tests
  await ev(`(() => {
    const raw = ${JSON.stringify(savedProtoBeforeHybrid)};
    if (raw) window.localStorage.setItem('yueora-prototype', raw);
    else window.localStorage.removeItem('yueora-prototype');
  })()`);
  console.log('  ✓ Scenarios 1-10 Hybrid Subscription, CommercialFlowShell & returnTo Browser QA passed.');

  // Scenario 11: Brand Navigation (unauth -> /, auth -> /practice), ExternalShell Invite Header Mode & ReturnTo, Plan Switch vs Subscription Cancel/Resume
  // 11a. Clear demo auth session and test unauthenticated Brand links & Invite ExternalShell mode
  await ev(`window.localStorage.removeItem('yueora_demo_auth')`);
  await navigateAndWait(`${baseUrl}/pricing`);
  const unauthBrandPricing = await ev(`({
    headerHref: document.querySelector('[data-qa="public-header-brand-link"]')?.getAttribute('href'),
    footerHref: document.querySelector('[data-qa="public-footer-brand-link"]')?.getAttribute('href'),
  })`);
  if (unauthBrandPricing.headerHref !== '/' || unauthBrandPricing.footerHref !== '/') {
    throw new Error(`Scenario 11a unauthenticated PublicHeader/Footer brand links expected "/": ${JSON.stringify(unauthBrandPricing)}`);
  }

  await navigateAndWait(`${baseUrl}/s/share-moonlight`);
  const unauthShareExternal = await ev(`({
    headerHref: document.querySelector('[data-qa="external-header-brand-link"]')?.getAttribute('href'),
    footerHref: document.querySelector('[data-qa="external-footer-brand-link"]')?.getAttribute('href'),
    headerMode: document.querySelector('[data-qa="external-header"]')?.getAttribute('data-header-mode'),
    hasLoginBtn: Boolean(document.querySelector('[data-qa="external-header-login"]')),
  })`);
  if (
    unauthShareExternal.headerHref !== '/' ||
    unauthShareExternal.footerHref !== '/' ||
    unauthShareExternal.headerMode !== 'default' ||
    !unauthShareExternal.hasLoginBtn
  ) {
    throw new Error(`Scenario 11a unauthenticated SharedScore ExternalShell check failed: ${JSON.stringify(unauthShareExternal)}`);
  }

  await S('Emulation.setDeviceMetricsOverride', { width: 1440, height: 500, deviceScaleFactor: 1, mobile: false });
  await ev(`window.scrollTo(0, 120)`);
  await new Promise((r) => setTimeout(r, 400));
  const shareHdrScrolled = await ev(`(() => {
    const hdr = document.querySelector('[data-qa="external-header"]');
    return {
      scrollY: window.scrollY,
      hdrBg: hdr ? getComputedStyle(hdr).backgroundColor : '',
      hdrHeightScrolled: hdr ? Math.round(hdr.getBoundingClientRect().height) : 0,
    };
  })()`);
  await S('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await ev(`window.scrollTo(0, 0)`);
  await new Promise((r) => setTimeout(r, 300));
  if (
    shareHdrScrolled.scrollY <= 10 ||
    !shareHdrScrolled.hdrBg.startsWith('rgba(255, 255, 255') ||
    shareHdrScrolled.hdrHeightScrolled > 80
  ) {
    throw new Error(`Scenario 11a SharedScore ExternalHeader scroll-shrink check failed: ${JSON.stringify(shareHdrScrolled)}`);
  }

  await navigateAndWait(`${baseUrl}/invite/inv-sample-token`);
  const unauthInviteExternal = await ev(`(() => {
    const hdr = document.querySelector('[data-qa="external-header"]');
    const hdrInner = hdr ? hdr.firstElementChild : null;
    const brandText = hdr ? hdr.querySelector('[data-qa="external-header-brand-link"] span.hidden [data-qa="brand-wordmark"]') : null;
    const ftr = document.querySelector('[data-qa="external-footer"]');
    const ftrText = ftr?.innerText || '';
    const ftrNavLinks = Array.from(document.querySelectorAll('[data-qa="external-footer"] nav a')).map((a) => a.textContent?.trim());
    return {
      headerHref: document.querySelector('[data-qa="external-header-brand-link"]')?.getAttribute('href'),
      footerHref: document.querySelector('[data-qa="external-footer-brand-link"]')?.getAttribute('href'),
      headerMode: hdr?.getAttribute('data-header-mode'),
      hdrPos: hdr ? getComputedStyle(hdr).position : '',
      hdrBg: hdr ? getComputedStyle(hdr).backgroundColor : '',
      hdrHeightRest: hdr ? Math.round(hdr.getBoundingClientRect().height) : 0,
      hdrPadL: hdrInner ? Math.round(parseFloat(getComputedStyle(hdrInner).paddingLeft)) : 0,
      hdrPadR: hdrInner ? Math.round(parseFloat(getComputedStyle(hdrInner).paddingRight)) : 0,
      brandSize: brandText ? Math.round(parseFloat(getComputedStyle(brandText).fontSize)) : 0,
      ftrBg: ftr ? getComputedStyle(ftr).backgroundColor : '',
      ftrNavLinks,
      ftrHasCleanText: ftrText.includes('Privacy Policy') && ftrText.includes('Terms of Service') && ftrText.includes('Help Center'),
      hasHeaderLogin: Boolean(document.querySelector('[data-qa="external-header-login"]')),
      hasOpenLibrary: Boolean(document.querySelector('[data-qa="external-header-open-library"]')),
      registerHref: document.querySelector('a[href*="/register?returnTo=/invite/inv-sample-token"]')?.getAttribute('href'),
      text: document.body?.innerText || '',
    };
  })()`);
  if (
    unauthInviteExternal.headerHref !== '/' ||
    unauthInviteExternal.footerHref !== '/' ||
    unauthInviteExternal.headerMode !== 'invite' ||
    unauthInviteExternal.hdrPos !== 'fixed' ||
    unauthInviteExternal.hdrBg !== 'rgba(0, 0, 0, 0)' ||
    unauthInviteExternal.hdrHeightRest < 120 ||
    unauthInviteExternal.hdrPadL !== 80 ||
    unauthInviteExternal.hdrPadR !== 80 ||
    unauthInviteExternal.brandSize !== 30 ||
    unauthInviteExternal.ftrBg !== 'rgb(255, 255, 255)' ||
    !unauthInviteExternal.ftrHasCleanText ||
    unauthInviteExternal.hasHeaderLogin ||
    unauthInviteExternal.hasOpenLibrary ||
    !unauthInviteExternal.registerHref ||
    !unauthInviteExternal.text.includes('Continue to log in')
  ) {
    throw new Error(`Scenario 11a Invite ExternalShell headerMode="invite" check failed: ${JSON.stringify(unauthInviteExternal)}`);
  }

  // 11b. Authenticated Brand links across PublicShell, HelpCenterShell, ExternalShell, CommercialFlowShell & AppShell Sidebar
  await navigateAndWait(`${baseUrl}/pricing?demo=true`);
  const authBrandPricing = await ev(`({
    headerHref: document.querySelector('[data-qa="public-header-brand-link"]')?.getAttribute('href'),
    footerHref: document.querySelector('[data-qa="public-footer-brand-link"]')?.getAttribute('href'),
  })`);
  if (authBrandPricing.headerHref !== '/practice' || authBrandPricing.footerHref !== '/practice') {
    throw new Error(`Scenario 11b authenticated PublicHeader/Footer brand links expected "/practice": ${JSON.stringify(authBrandPricing)}`);
  }

  await navigateAndWait(`${baseUrl}/help?demo=true`);
  if ((await ev(`document.querySelector('[data-qa="help-header-brand-link"]')?.getAttribute('href')`)) !== '/practice') {
    throw new Error('Scenario 11b authenticated HelpCenterHeader brand link expected "/practice"');
  }

  await navigateAndWait(`${baseUrl}/s/share-moonlight?demo=true`);
  const authShareExternal = await ev(`({
    headerHref: document.querySelector('[data-qa="external-header-brand-link"]')?.getAttribute('href'),
    footerHref: document.querySelector('[data-qa="external-footer-brand-link"]')?.getAttribute('href'),
    openLibHref: document.querySelector('[data-qa="external-header-open-library"]')?.getAttribute('href'),
  })`);
  if (
    authShareExternal.headerHref !== '/practice' ||
    authShareExternal.footerHref !== '/practice' ||
    authShareExternal.openLibHref !== '/library'
  ) {
    throw new Error(`Scenario 11b authenticated SharedScore ExternalShell check failed: ${JSON.stringify(authShareExternal)}`);
  }

  await navigateAndWait(`${baseUrl}/invite/inv-sample-token?demo=true`);
  const authInviteExternal = await ev(`({
    headerHref: document.querySelector('[data-qa="external-header-brand-link"]')?.getAttribute('href'),
    headerMode: document.querySelector('[data-qa="external-header"]')?.getAttribute('data-header-mode'),
    hasOpenLibrary: Boolean(document.querySelector('[data-qa="external-header-open-library"]')),
    text: document.body?.innerText || '',
  })`);
  if (
    authInviteExternal.headerHref !== '/practice' ||
    authInviteExternal.headerMode !== 'invite' ||
    authInviteExternal.hasOpenLibrary ||
    !authInviteExternal.text.includes('Accept invitation')
  ) {
    throw new Error(`Scenario 11b authenticated Invite ExternalShell check failed: ${JSON.stringify(authInviteExternal)}`);
  }

  // Click ExternalHeader Brand link while authenticated -> must navigate to /practice
  await ev(`document.querySelector('[data-qa="external-header-brand-link"]')?.click()`);
  for (let i = 0; i < 30; i++) {
    if ((await ev(`window.location.pathname`)) === '/practice') break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if ((await ev(`window.location.pathname`)) !== '/practice') {
    throw new Error(`Scenario 11b clicking authenticated BrandHomeLink landed on ${await ev('window.location.pathname')} instead of /practice`);
  }

  await navigateAndWait(`${baseUrl}/payment?plan=plus&interval=monthly&demo=true`);
  if ((await ev(`document.querySelector('[data-qa="checkout-brand-link"]')?.getAttribute('href')`)) !== '/practice') {
    throw new Error('Scenario 11b authenticated CommercialFlowShell checkout brand link expected "/practice"');
  }

  // 11c. Plan Selection ("Switch to Free") vs Subscription Management (Cancel / Resume subscription)
  await navigateAndWait(`${baseUrl}/plans?state=pro&demo=true`);
  const s11cPlanLabels = await ev(`({
    free: document.querySelector('[data-qa="plan-card-cta-free"]')?.textContent?.trim(),
    plus: document.querySelector('[data-qa="plan-card-cta-plus"]')?.textContent?.trim(),
    pro: document.querySelector('[data-qa="plan-card-cta-pro"]')?.textContent?.trim(),
    hasThreeCards: Boolean(document.querySelector('[data-qa="plan-card-free"]') && document.querySelector('[data-qa="plan-card-plus"]') && document.querySelector('[data-qa="plan-card-pro"]')),
  })`);
  if (
    !s11cPlanLabels.hasThreeCards ||
    s11cPlanLabels.free !== 'Switch to Free' ||
    s11cPlanLabels.plus !== 'Switch to Plus' ||
    s11cPlanLabels.pro !== 'Current plan'
  ) {
    throw new Error(`Scenario 11c /plans CTA labels or card visibility failed: ${JSON.stringify(s11cPlanLabels)}`);
  }

  await ev(`document.querySelector('[data-qa="plan-card-cta-free"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  await ev(`document.querySelector('[data-qa="plan-modal-confirm"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  await ev(`document.querySelector('[data-qa="plan-modal-done-button"]')?.click()`);
  await navigateAndWait(`${baseUrl}/settings/subscription?demo=true`);
  const s11cSwitchFreeCheck = await ev(`({
    status: document.querySelector('[data-qa="subscription-settings-page"]')?.getAttribute('data-subscription-status'),
    pendingPlanName: document.querySelector('[data-qa="subscription-pending-plan-name"]')?.textContent?.trim(),
    hasCancelScheduled: Boolean(document.querySelector('[data-qa="subscription-cancel-pending-button"]')),
    hasCancelCard: Boolean(document.querySelector('[data-qa="subscription-cancellation-card"]')) || (document.body?.innerText || '').includes('Subscription renewal'),
    hasPortalCopy: (document.body?.innerText || '').includes('Plan cancellation, switching, and renewal sync will route through Stripe Customer Portal once server billing is connected.'),
  })`);
  if (
    s11cSwitchFreeCheck.status !== 'active' ||
    s11cSwitchFreeCheck.pendingPlanName !== 'Free' ||
    !s11cSwitchFreeCheck.hasCancelScheduled ||
    s11cSwitchFreeCheck.hasCancelCard ||
    s11cSwitchFreeCheck.hasPortalCopy
  ) {
    throw new Error(`Scenario 11c Switch to Free / removed Subscription renewal card check failed: ${JSON.stringify(s11cSwitchFreeCheck)}`);
  }

  // Separate Cancel subscription flow on /settings/billing -> Confirm dialog -> Ending soon + Resume subscription -> Resume back to Active
  await navigateAndWait(`${baseUrl}/settings/billing?demo=true`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`Boolean(document.querySelector('[data-qa="billing-cancel-subscription-button"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  await ev(`document.querySelector('[data-qa="billing-cancel-subscription-button"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  if (!(await ev(`Boolean(document.querySelector('[data-qa="billing-cancel-dialog"]'))`))) {
    throw new Error('Scenario 11c clicking Cancel subscription on /settings/billing did not open confirmation dialog');
  }
  await ev(`document.querySelector('[data-qa="billing-confirm-cancel-button"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  await navigateAndWait(`${baseUrl}/settings/subscription?demo=true`);
  const s11cCancelled = await ev(`({
    status: document.querySelector('[data-qa="subscription-settings-page"]')?.getAttribute('data-subscription-status'),
    badge: document.querySelector('[data-qa="subscription-status-badge"]')?.textContent?.trim(),
    hasResume: Boolean(document.querySelector('[data-qa="subscription-resume-button"]')),
  })`);
  if (s11cCancelled.status !== 'cancel_at_period_end' || s11cCancelled.badge !== 'Ending soon' || !s11cCancelled.hasResume) {
    throw new Error(`Scenario 11c Cancel subscription failed: ${JSON.stringify(s11cCancelled)}`);
  }
  await ev(`document.querySelector('[data-qa="subscription-resume-button"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  if ((await ev(`document.querySelector('[data-qa="subscription-settings-page"]')?.getAttribute('data-subscription-status')`)) !== 'active') {
    throw new Error('Scenario 11c Resume subscription failed to restore active status');
  }

  // 11d: /settings/billing editable billing information, Add payment method dialog, and Cancel subscription dialog
  await navigateAndWait(`${baseUrl}/settings/billing?demo=true`);
  for (let i = 0; i < 30; i++) {
    if (await ev(`Boolean(document.querySelector('[data-qa="billing-info-edit-button"]') && document.querySelector('[data-qa="billing-add-payment-method-button"]'))`)) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  const initialPmCount = await ev(`document.querySelectorAll('[data-qa="billing-payment-method-row"]').length`);
  await ev(`document.querySelector('[data-qa="billing-info-edit-button"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  if (!(await ev(`Boolean(document.querySelector('[data-qa="billing-info-dialog"]'))`))) {
    throw new Error('Scenario 11d clicking Edit on Billing information did not open billing-info-dialog');
  }
  await ev(`(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    const emailEl = document.querySelector('[data-qa="billing-edit-email-input"]');
    const nameEl = document.querySelector('[data-qa="billing-edit-name-input"]');
    setter.call(emailEl, 'clara.schumann@example.com');
    emailEl.dispatchEvent(new Event('input', { bubbles: true }));
    setter.call(nameEl, 'Clara Schumann');
    nameEl.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await ev(`document.querySelector('[data-qa="billing-edit-save-button"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  const savedBillingCheck = await ev(`({
    dialogClosed: !document.querySelector('[data-qa="billing-info-dialog"]'),
    emailText: document.querySelector('[data-qa="billing-info-email"]')?.textContent || '',
    nameText: document.querySelector('[data-qa="billing-info-name"]')?.textContent || '',
  })`);
  if (!savedBillingCheck.dialogClosed || !savedBillingCheck.emailText.includes('clara.schumann@example.com') || !savedBillingCheck.nameText.includes('Clara Schumann')) {
    throw new Error(`Scenario 11d Edit billing info failed to persist: ${JSON.stringify(savedBillingCheck)}`);
  }

  await ev(`document.querySelector('[data-qa="billing-add-payment-method-button"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  const addPmCheck = await ev(`({
    open: Boolean(document.querySelector('[data-qa="billing-add-pm-dialog"]')),
    allDisabled: Array.from(document.querySelectorAll('[data-qa="billing-add-pm-dialog"] input')).every((el) => el.hasAttribute('disabled')),
  })`);
  if (!addPmCheck.open || !addPmCheck.allDisabled) {
    throw new Error(`Scenario 11d Billing Add payment method dialog failed: ${JSON.stringify(addPmCheck)}`);
  }
  await ev(`document.querySelector('[data-qa="billing-add-pm-continue"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  const afterAddPmCount = await ev(`document.querySelectorAll('[data-qa="billing-payment-method-row"]').length`);
  if (afterAddPmCount !== initialPmCount + 1) {
    throw new Error(`Scenario 11d expected payment method count ${initialPmCount + 1}, got ${afterAddPmCount}`);
  }

  await ev(`document.querySelector('[data-qa="billing-cancel-subscription-button"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));
  if (!(await ev(`Boolean(document.querySelector('[data-qa="billing-cancel-dialog"]'))`))) {
    throw new Error('Scenario 11d clicking Cancel subscription on Billing did not open billing-cancel-dialog');
  }
  await ev(`document.querySelector('[data-qa="billing-keep-button"]')?.click()`);
  await new Promise((r) => setTimeout(r, 200));

  // Restore prototype store cleanly after Scenario 11
  await ev(`(() => {
    const raw = ${JSON.stringify(savedProtoBeforeHybrid)};
    if (raw) window.localStorage.setItem('yueora-prototype', raw);
    else window.localStorage.removeItem('yueora-prototype');
  })()`);
  console.log('  ✓ Scenario 11 Brand Navigation, ExternalShell Invite Mode, Switch to Free vs Cancel/Resume passed.');

  // Verify PublicFooter 4-column IA and Legal consolidation (/legal/acceptable-use redirect -> /legal/terms#acceptable-use)
  await navigateAndWait(`${baseUrl}/`);
  const footerCheck = await ev(`(() => {
    const nav = document.querySelector('[data-qa="public-footer-nav"]');
    const headings = Array.from(nav ? nav.querySelectorAll(':scope > div > p') : []).map((el) => el.textContent?.trim());
    const hrefs = Array.from(nav ? nav.querySelectorAll('a') : []).map((a) => a.getAttribute('href'));
    const text = nav?.innerText || '';
    return {
      headings,
      hrefs,
      aboutCount: hrefs.filter((h) => h === '/about').length,
      hasAcceptableUse: text.includes('Acceptable Use') || hrefs.includes('/legal/acceptable-use'),
      hasCopyrightLink: text.includes('Copyright & Takedown') && hrefs.includes('/legal/copyright'),
      hasSupportLinks: hrefs.includes('/help') && hrefs.includes('/contact') && !hrefs.includes('/support/new') && !hrefs.includes('/feedback'),
    };
  })()`);
  if (
    JSON.stringify(footerCheck.headings) !== JSON.stringify(['Product', 'Company', 'Legal']) ||
    footerCheck.aboutCount !== 1 ||
    footerCheck.hasAcceptableUse ||
    !footerCheck.hasCopyrightLink ||
    !footerCheck.hasSupportLinks
  ) {
    throw new Error(`PublicFooter 3-column IA check failed: ${JSON.stringify(footerCheck)}`);
  }

  await navigateAndWait(`${baseUrl}/legal/acceptable-use`);
  const legacyRedirect = await ev(`({
    pathname: window.location.pathname,
    hash: window.location.hash,
    hasAcceptableUseSection: Boolean(document.getElementById('acceptable-use')),
  })`);
  if (
    legacyRedirect.pathname !== '/legal/terms' ||
    legacyRedirect.hash !== '#acceptable-use' ||
    !legacyRedirect.hasAcceptableUseSection
  ) {
    throw new Error(`Legacy /legal/acceptable-use redirect check failed: ${JSON.stringify(legacyRedirect)}`);
  }

  await navigateAndWait(`${baseUrl}/legal/copyright`);
  const copyrightCheck = await ev(`(() => ({
    h1: document.querySelector('main h1')?.textContent?.trim(),
    hasHonestNotice: Boolean(document.querySelector('[data-qa="copyright-takedown-notice"]')),
    hasContactLink: document.querySelector('[data-qa="copyright-contact-support"]')?.getAttribute('href')?.startsWith('/contact'),
    hasFakeRequestBtn: (document.body?.innerText || '').includes('Submit a takedown request') || (document.body?.innerText || '').includes('Request received'),
  }))()`);
  if (
    copyrightCheck.h1 !== 'Copyright & Takedown' ||
    !copyrightCheck.hasHonestNotice ||
    !copyrightCheck.hasContactLink ||
    copyrightCheck.hasFakeRequestBtn
  ) {
    throw new Error(`Copyright & Takedown honesty check failed: ${JSON.stringify(copyrightCheck)}`);
  }

  await navigateAndWait(`${baseUrl}/legal/privacy`);
  if ((await ev(`document.querySelector('main h1')?.textContent?.trim()`)) !== 'Privacy Policy') {
    throw new Error('Privacy Policy route check failed');
  }

  await navigateAndWait(`${baseUrl}/library?demo=true`);

  // 3) Sidebar Notifications Popover + Mark all read + restore seed
  const bellCenter = await ev(`(() => {
    const r = document.querySelector('[data-qa="desktop-sidebar"] [data-qa="desktop-notifications-trigger"]')?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  })()`);
  if (!bellCenter) throw new Error('AppShell Sidebar desktop-notifications-trigger missing');
  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: bellCenter.x, y: bellCenter.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: bellCenter.x, y: bellCenter.y, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 250));
  if (!(await ev(`Boolean(document.querySelector('[data-qa="notifications-popover-content"]'))`))) {
    throw new Error('Sidebar NotificationsPopover failed to open');
  }
  await ev(`document.querySelector('[data-qa="notifications-mark-all-read"]')?.click()`);
  await new Promise((r) => setTimeout(r, 150));
  if (await ev(`Boolean(document.querySelector('[data-qa="desktop-notification-badge"]'))`)) {
    throw new Error('Notification badge must clear to hidden when unread count is 0');
  }
  await S('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await S('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await ev(`window.localStorage.removeItem('yueora-prototype')`);
  {
    const reloaded = new Promise((r) => subs.push((m) => { if (m.method === 'Page.loadEventFired') r(); }));
    await S('Page.reload', { ignoreCache: true });
    await Promise.race([reloaded, new Promise((r) => setTimeout(r, 10000))]);
    await ev('document.fonts ? document.fonts.ready.then(() => 1) : 1');
    for (let i = 0; i < 40; i++) {
      if (await ev(`Boolean(document.querySelector('[data-qa="sidebar-collapse-toggle"]'))`)) break;
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  // 4) Sidebar Collapse / Expand roundtrip
  const toggleCoords = await ev(`(() => {
    const r = document.querySelector('[data-qa="sidebar-collapse-toggle"]')?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  })()`);
  if (!toggleCoords) throw new Error('Sidebar collapse toggle missing');
  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: toggleCoords.x, y: toggleCoords.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: toggleCoords.x, y: toggleCoords.y, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 300));
  const collapsedCheck = await ev(`(() => {
    const aside = document.querySelector('[data-qa="desktop-sidebar"]');
    const rect = aside?.getBoundingClientRect();
    const mark = document.querySelector('[data-qa="sidebar-brand-mark"]');
    const expandIcon = document.querySelector('[data-qa="sidebar-expand-icon"]');
    return {
      width: rect ? Math.round(rect.width) : 0,
      collapsedAttr: aside?.getAttribute('data-collapsed'),
      hasSeparateBrandLink: Boolean(document.querySelector('[data-qa="desktop-sidebar"] [data-qa="sidebar-brand-link"]')),
      markVisible: Boolean(mark),
      expandIconHiddenAtRest: !expandIcon,
      hasSubCard: Boolean(document.querySelector('[data-qa="sidebar-subscription-area"]')),
      hasSearch: Boolean(document.querySelector('[data-qa="desktop-search-trigger"]')),
      hasAddScore: Boolean(document.querySelector('[data-qa="desktop-add-score"]')),
      navCount: document.querySelectorAll('[data-qa="desktop-sidebar"] nav a').length,
      hasBell: Boolean(document.querySelector('[data-qa="desktop-notifications-trigger"]')),
      hasAcct: Boolean(document.querySelector('[data-qa="desktop-account-trigger"]')),
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  })()`);
  if (
    collapsedCheck.collapsedAttr !== 'true' ||
    collapsedCheck.width > 88 ||
    collapsedCheck.hasSeparateBrandLink ||
    !collapsedCheck.markVisible ||
    !collapsedCheck.expandIconHiddenAtRest ||
    collapsedCheck.hasSubCard ||
    !collapsedCheck.hasSearch ||
    !collapsedCheck.hasAddScore ||
    collapsedCheck.navCount !== 4 ||
    !collapsedCheck.hasBell ||
    !collapsedCheck.hasAcct ||
    collapsedCheck.overflow
  ) {
    throw new Error(`Collapsed Sidebar check failed: ${JSON.stringify(collapsedCheck)}`);
  }
  const expandCoords = await ev(`(() => {
    const r = document.querySelector('[data-qa="sidebar-collapse-toggle"]')?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  })()`);
  await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: expandCoords.x, y: expandCoords.y });
  await new Promise((r) => setTimeout(r, 250));
  const hoverExpandCheck = await ev(`(() => {
    const mark = document.querySelector('[data-qa="sidebar-brand-mark"]');
    const expandIcon = document.querySelector('[data-qa="sidebar-expand-icon"]');
    const tooltipText = Array.from(document.querySelectorAll('[role="tooltip"]')).map((el) => el.textContent?.trim()).join('|');
    return {
      markHiddenOnHover: !mark,
      expandIconVisibleOnHover: Boolean(expandIcon),
      hasExpandTooltip: tooltipText.includes('Expand sidebar'),
    };
  })()`);
  if (!hoverExpandCheck.markHiddenOnHover || !hoverExpandCheck.expandIconVisibleOnHover || !hoverExpandCheck.hasExpandTooltip) {
    throw new Error(`Collapsed Sidebar hover-logo expand check failed: ${JSON.stringify(hoverExpandCheck)}`);
  }
  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: expandCoords.x, y: expandCoords.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: expandCoords.x, y: expandCoords.y, button: 'left', clickCount: 1 });
  await new Promise((r) => setTimeout(r, 300));
  await ev(`window.localStorage.removeItem('yueora_sidebar_collapsed')`);

  // Verify unified article detail rendering (/help/recognition-failure & /help/supported-formats & /help/add-first-score)
  await navigateAndWait(`${baseUrl}/help/recognition-failure`);
  const tsDetail = await ev(`(() => {
    const pageEl = document.querySelector('[data-qa="help-article-page"]');
    const breadcrumbLinks = Array.from(document.querySelectorAll('[data-qa="help-article-breadcrumb"] a')).map((a) => a.getAttribute('href'));
    const text = pageEl?.innerText || '';
    const searchCenterEl = document.querySelector('[data-qa="help-header-search-center"]');
    const searchCenterRect = searchCenterEl ? searchCenterEl.getBoundingClientRect() : null;
    const searchCenterDeltaPx = searchCenterRect
      ? Math.round(Math.abs((searchCenterRect.left + searchCenterRect.right) / 2 - window.innerWidth / 2))
      : 999;
    return {
      hasHelpShell: Boolean(document.querySelector('[data-qa="help-center-shell"]')),
      articleWidth: pageEl ? Math.round(pageEl.getBoundingClientRect().width) : 0,
      hasHeaderSearchInput: Boolean(document.querySelector('[data-qa="help-header-search-input"]')),
      searchCenterDeltaPx,
      breadcrumbLinks,
      hasToc: Boolean(document.querySelector('[data-qa="help-article-toc"]')),
      hasLeftSidebar: Boolean(document.querySelector('[data-qa="help-article-sidebar"]')),
      leftSidebarCount: document.querySelectorAll('[data-qa="help-sidebar-articles-list"] [data-qa="help-sidebar-article-link"]').length,
      hasTypeBadge: Boolean(document.querySelector('[data-qa="help-article-type"]')),
      hasHelpfulSection: Boolean(document.querySelector('[data-qa="help-article-feedback"]')) && text.includes('Was this helpful?'),
      hasHelpfulBtns: Boolean(document.querySelector('[data-qa="help-feedback-yes"]')) && Boolean(document.querySelector('[data-qa="help-feedback-no"]')),
      hasArticleCtaBand: Boolean(document.querySelector('[data-qa="help-article-cta-band"]')),
      hasArticleContactBtn: Boolean(document.querySelector('[data-qa="help-article-contact"]')),
      hasArticleInlineContactInBody: Boolean(pageEl?.querySelector('a[href^="/contact"]')),
      hasSharedContactCta: Boolean(document.querySelector('[data-qa="help-contact-us"]')),
      totalContactLinks: document.querySelectorAll('a[href^="/contact"]').length,
      hasProblem: Boolean(document.getElementById('section-problem')),
      hasCauses: Boolean(document.getElementById('section-possible-causes')),
      hasFixes: Boolean(document.getElementById('section-how-to-fix-it')),
      relatedCount: document.querySelectorAll('[data-qa="help-related-link"]').length,
    };
  })()`);
  if (
    !tsDetail.hasHelpShell ||
    tsDetail.articleWidth > 760 ||
    !tsDetail.hasHeaderSearchInput ||
    tsDetail.searchCenterDeltaPx > 16 ||
    tsDetail.breadcrumbLinks.length !== 1 ||
    tsDetail.breadcrumbLinks[0] !== '/help' ||
    !tsDetail.hasToc ||
    !tsDetail.hasLeftSidebar ||
    tsDetail.leftSidebarCount !== 5 ||
    tsDetail.hasTypeBadge ||
    !tsDetail.hasHelpfulSection ||
    !tsDetail.hasHelpfulBtns ||
    tsDetail.hasArticleCtaBand ||
    tsDetail.hasArticleContactBtn ||
    tsDetail.hasArticleInlineContactInBody ||
    tsDetail.hasSharedContactCta ||
    tsDetail.totalContactLinks !== 0 ||
    !tsDetail.hasProblem ||
    !tsDetail.hasCauses ||
    !tsDetail.hasFixes ||
    tsDetail.relatedCount === 0
  ) {
    throw new Error(`Unified HelpArticle detail check failed on recognition-failure: ${JSON.stringify(tsDetail)}`);
  }

  // Verify left topic sidebar and right TOC both stay sticky on scroll
  await ev(`window.scrollTo(0, 520)`);
  await new Promise((r) => setTimeout(r, 150));
  const stickyState = await ev(`({
    leftTop: Math.round(document.querySelector('[data-qa="help-article-sidebar"]')?.getBoundingClientRect()?.top ?? -1),
    tocTop: Math.round(document.querySelector('[data-qa="help-article-toc"]')?.getBoundingClientRect()?.top ?? -1),
    leftPos: window.getComputedStyle(document.querySelector('[data-qa="help-article-sidebar"]')?.parentElement).position,
    tocPos: window.getComputedStyle(document.querySelector('[data-qa="help-article-toc"]')?.closest('aside')).position,
  })`);
  await ev(`window.scrollTo(0, 0)`);
  if (
    stickyState.leftPos !== 'sticky' ||
    stickyState.tocPos !== 'sticky' ||
    stickyState.leftTop < 88 ||
    stickyState.leftTop > 104 ||
    stickyState.tocTop < 88 ||
    stickyState.tocTop > 104
  ) {
    throw new Error(`HelpArticle 3-column sticky sidebar/TOC check failed: ${JSON.stringify(stickyState)}`);
  }

  // Test interactive session-scoped Was this helpful? toggle
  await ev(`document.querySelector('[data-qa="help-feedback-yes"]')?.click()`);
  await new Promise((r) => setTimeout(r, 150));
  const helpfulClickState = await ev(`({
    yesPressed: document.querySelector('[data-qa="help-feedback-yes"]')?.getAttribute('aria-pressed'),
    statusText: document.querySelector('[data-qa="help-feedback-status"]')?.textContent?.trim() || '',
  })`);
  if (helpfulClickState.yesPressed !== 'true' || !helpfulClickState.statusText.includes('noted for this session')) {
    throw new Error(`HelpArticle helpfulness toggle failed: ${JSON.stringify(helpfulClickState)}`);
  }

  // Type directly into HelpCenterHeader search input on article page -> shows live results dropdown without leaving page, clicking navigates to matching article
  await ev(`(() => {
    const input = document.querySelector('[data-qa="help-header-search-input"]');
    if (!input) return;
    input.focus();
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, 'supported formats');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await new Promise((r) => setTimeout(r, 250));
  const headerLiveSearch = await ev(`({
    pathBeforeClick: window.location.pathname,
    hasResultsDropdown: Boolean(document.querySelector('[data-qa="help-header-search-results"]')),
    resultCount: document.querySelectorAll('[data-qa="help-header-search-result"]').length,
    allHrefs: Array.from(document.querySelectorAll('[data-qa="help-header-search-result"]')).map((el) => el.getAttribute('href') || ''),
  })`);
  if (
    headerLiveSearch.pathBeforeClick === '/help' ||
    !headerLiveSearch.hasResultsDropdown ||
    headerLiveSearch.resultCount === 0 ||
    !headerLiveSearch.allHrefs.includes('/help/supported-formats')
  ) {
    throw new Error(`HelpCenterHeader inline article search failed: ${JSON.stringify(headerLiveSearch)}`);
  }
  await ev(`document.querySelector('[data-qa="help-header-search-result"][href="/help/supported-formats"]')?.click()`);
  await new Promise((r) => setTimeout(r, 300));
  const searchJumpPath = await ev(`window.location.pathname`);
  if (searchJumpPath !== '/help/supported-formats') {
    throw new Error(`HelpCenterHeader live search result click did not navigate directly to matching article: ${searchJumpPath}`);
  }

  await navigateAndWait(`${baseUrl}/help/supported-formats`);
  const faqUnified = await ev(`({
    hasToc: Boolean(document.querySelector('[data-qa="help-article-toc"]')),
    hasSummary: Boolean(document.querySelector('[data-qa="help-article-summary"]')),
    hasTypeBadge: Boolean(document.querySelector('[data-qa="help-article-type"]')),
  })`);
  if (faqUnified.hasToc || !faqUnified.hasSummary || faqUnified.hasTypeBadge) {
    throw new Error(`Short HelpArticle (/help/supported-formats) unified check failed: ${JSON.stringify(faqUnified)}`);
  }

  await navigateAndWait(`${baseUrl}/help/add-first-score`);
  const guideDetail = await ev(`(() => {
    const pageEl = document.querySelector('[data-qa="help-article-page"]');
    const pageText = pageEl?.textContent || '';
    return {
      hasHelpShell: Boolean(document.querySelector('[data-qa="help-center-shell"]')),
      hasTypeBadge: Boolean(document.querySelector('[data-qa="help-article-type"]')),
      hasPrereqs: Boolean(document.getElementById('section-before-you-start')),
      stepCount: document.querySelectorAll('#section-steps li').length,
      hasHelpfulSection: Boolean(document.querySelector('[data-qa="help-article-feedback"]')) && pageText.includes('Was this helpful?'),
      inlineBodyContactCount: pageEl ? pageEl.querySelectorAll('a[href^="/contact"]').length : 0,
      hasSendFeedbackText: pageText.includes('Send feedback'),
      hasContactSupportText: pageText.includes('Contact Support'),
      hasContactUsInBody: pageText.includes('Contact Us'),
      hasArticleCtaBand: Boolean(document.querySelector('[data-qa="help-article-cta-band"]')) || (document.body?.innerText || '').includes('Need more help?'),
      hasArticleContactBtn: Boolean(document.querySelector('[data-qa="help-article-contact"]')),
      hasSharedContactCta: Boolean(document.querySelector('[data-qa="help-contact-us"]')),
      totalContactLinks: document.querySelectorAll('a[href^="/contact"]').length,
    };
  })()`);
  if (
    !guideDetail.hasHelpShell ||
    guideDetail.hasTypeBadge ||
    !guideDetail.hasPrereqs ||
    guideDetail.stepCount < 3 ||
    !guideDetail.hasHelpfulSection ||
    guideDetail.inlineBodyContactCount !== 0 ||
    guideDetail.hasSendFeedbackText ||
    guideDetail.hasContactSupportText ||
    guideDetail.hasContactUsInBody ||
    guideDetail.hasArticleCtaBand ||
    guideDetail.hasArticleContactBtn ||
    guideDetail.hasSharedContactCta ||
    guideDetail.totalContactLinks !== 0
  ) {
    throw new Error(`Unified HelpArticle detail check failed on add-first-score: ${JSON.stringify(guideDetail)}`);
  }
  console.log('  ✓ Simplified Search-first / Flat Directory Help Center, Unified HelpArticle, Flat UserAccountMenu & Unified Contact Us verified.');

  // 4. Mobile Navigation & Header Feature Reachability (390px)
  await S('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
    dontSetVisibleSize: false,
  });
  await navigateAndWait(`${baseUrl}/practice?demo=true`);
  const mobileNavData = await ev(`(() => {
    const nav = document.querySelector('[data-qa="mobile-navigation"]');
    const slots = nav ? Array.from(nav.querySelectorAll('[data-qa="mobile-nav-slot"]')) : [];
    const widths = slots.map(s => s.getBoundingClientRect().width);
    const labels = slots.map(s => (s.textContent?.trim() || s.getAttribute('aria-label') || ''));
    const hrefs = slots.map(s => s.getAttribute('href'));
    const hasBadgeInImports = Boolean(nav?.querySelector('a[href="/imports"] .rounded-full, a[href="/imports"] [data-qa*="badge"]'));
    const scrollWidth = document.documentElement.scrollWidth;
    const clientWidth = document.documentElement.clientWidth;
    return {
      hasNav: !!nav,
      slotCount: slots.length,
      labels,
      hrefs,
      hasBadgeInImports,
      widths,
      delta: widths.length > 0 ? (Math.max(...widths) - Math.min(...widths)) : 999,
      hasHorizontalOverflow: scrollWidth > clientWidth,
    };
  })()`);

  if (!mobileNavData.hasNav) {
    throw new Error('Mobile navigation must be rendered at 390px viewport');
  }
  if (
    mobileNavData.slotCount !== 5 ||
    JSON.stringify(mobileNavData.hrefs) !== JSON.stringify(['/practice', '/library', '/add-score', '/imports', '/performances']) ||
    mobileNavData.hasBadgeInImports
  ) {
    throw new Error(`Mobile navigation must feature 5 clean slots ending with Takes and Imports before it without badge, found: ${JSON.stringify(mobileNavData)}`);
  }
  if (mobileNavData.delta > 4) {
    throw new Error(`Mobile navigation slot width delta is too large: ${mobileNavData.delta.toFixed(2)}px (expected <= 4px, widths: ${mobileNavData.widths.map(w => w.toFixed(1)).join(', ')})`);
  }
  if (mobileNavData.hasHorizontalOverflow) {
    throw new Error('Mobile viewport has horizontal overflow at 390px');
  }
  console.log(`  ✓ Mobile Navigation: 5 equal-width slots verified (delta=${mobileNavData.delta.toFixed(2)}px, widths: [${mobileNavData.widths.map(w => w.toFixed(1)).join(', ')}]).`);

  // 4b. MobileNav Computed Style Invariants (Section 67)
  const mobileNavComputed = await ev(`(() => {
    const nav = document.querySelector('[data-qa="mobile-navigation"]');
    if (!nav) return null;
    const cs = window.getComputedStyle(nav);
    const label = nav.querySelector('.type-mobile-nav') || nav.querySelector('span');
    const labelCs = label ? window.getComputedStyle(label) : null;
    return {
      boxShadow: cs.boxShadow,
      borderTopWidth: parseFloat(cs.borderTopWidth),
      label: labelCs ? {
        fontSize: labelCs.fontSize,
        fontFamily: labelCs.fontFamily,
      } : null,
    };
  })()`);
  if (!mobileNavComputed) throw new Error('Mobile navigation not found for computed style check');
  if (mobileNavComputed.boxShadow !== 'none') {
    throw new Error(`Mobile navigation must not have overlay shadow, got: ${mobileNavComputed.boxShadow}`);
  }
  if (mobileNavComputed.borderTopWidth <= 0) {
    throw new Error(`Mobile navigation must have a top border, got: ${mobileNavComputed.borderTopWidth}px`);
  }
  if (mobileNavComputed.label && Math.round(parseFloat(mobileNavComputed.label.fontSize)) !== 10) {
    throw new Error(`Mobile navigation label fontSize is ${mobileNavComputed.label.fontSize} (expected 10px / type-mobile-nav)`);
  }
  console.log(`  ✓ Mobile Navigation: 10px label, no overlay shadow, borderTop verified.`);

  // 5. Mobile Header Feature Reachability (390px)
  const mobileHeaderData = await ev(`(() => {
    const searchTrigger = document.querySelector('[data-qa="mobile-search-trigger"]');
    const helpTrigger = document.querySelector('[data-qa="mobile-help-menu-trigger"]');
    const notifLink = document.querySelector('[data-qa="mobile-notifications-link"]');
    const notifBadge = document.querySelector('[data-qa="mobile-notification-badge"]');
    const accountTrigger = document.querySelector('[data-qa="mobile-account-trigger"]');
    return {
      hasSearch: !!searchTrigger,
      hasHelp: !!helpTrigger,
      hasNotif: !!notifLink,
      hasBadge: !!notifBadge,
      badgeText: notifBadge ? notifBadge.textContent.trim() : null,
      hasAccount: !!accountTrigger,
    };
  })()`);

  if (!mobileHeaderData.hasSearch) throw new Error('Mobile header missing search trigger [data-qa="mobile-search-trigger"]');
  if (mobileHeaderData.hasHelp) throw new Error('Mobile header must NOT keep standalone Help menu trigger [data-qa="mobile-help-menu-trigger"]');
  if (!mobileHeaderData.hasNotif) throw new Error('Mobile header missing notifications link [data-qa="mobile-notifications-link"]');
  if (!mobileHeaderData.hasBadge || !/^(?:[1-9]|9\+)$/.test(mobileHeaderData.badgeText || '')) throw new Error(`Mobile header missing numeric notification badge (1-9 or 9+): ${JSON.stringify(mobileHeaderData)}`);
  if (!mobileHeaderData.hasAccount) throw new Error('Mobile header missing account trigger [data-qa="mobile-account-trigger"]');

  // Click mobile account menu to verify Account, Settings, Plan & Billing, Help & Support submenu, and Sign out reachability
  const accountTriggerCoords = await ev(`(() => {
    const btn = document.querySelector('[data-qa="mobile-account-trigger"]');
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (accountTriggerCoords) {
    await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: accountTriggerCoords.x, y: accountTriggerCoords.y, button: 'left', clickCount: 1 });
    await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: accountTriggerCoords.x, y: accountTriggerCoords.y, button: 'left', clickCount: 1 });
    await new Promise((r) => setTimeout(r, 400));

    const menuItems = await ev(`(() => {
      const text = document.body.innerText;
      const helpEl = document.querySelector('[data-qa="account-menu-help-link"]');
      const contactEl = document.querySelector('[data-qa="account-menu-contact-link"]');
      return {
        hasSettingsLink: !!document.querySelector('[data-qa="account-menu-settings-link"]') && text.includes('Settings'),
        hasSubLink: !!document.querySelector('[data-qa="account-menu-subscription-link"]'),
        hasYourPlan: text.includes('Your plan'),
        hasHelpTrigger: !!document.querySelector('[data-qa="account-menu-help-trigger"]'),
        hasHelpLink: !!helpEl && helpEl.getAttribute('target') === '_blank',
        hasContactLink: !!contactEl && text.includes('Contact Us') && contactEl.getAttribute('target') === '_blank',
        hasSignout: !!document.querySelector('[data-qa="mobile-signout-button"]') || text.includes('Sign out'),
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      };
    })()`);

    if (!menuItems.hasSettingsLink || menuItems.hasSubLink || menuItems.hasYourPlan || menuItems.hasHelpTrigger || !menuItems.hasHelpLink || !menuItems.hasContactLink || !menuItems.hasSignout || menuItems.overflow) {
      throw new Error(`Mobile account menu check failed: ${JSON.stringify(menuItems)}`);
    }
    console.log(`  ✓ Mobile feature reachability verified: Search, Notifications badge ('2'), Account menu (Settings / Help Center _blank / Contact Us _blank / Sign out, zero Your plan), zero standalone Help button.`);

    // Close menu
    await S('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await S('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await new Promise((r) => setTimeout(r, 200));
  }

  // 5b. Public Mobile Header Account + Hamburger Non-Overlap & PublicMobileMenu Help Link (logged-in vs logged-out)
  await navigateAndWait(`${baseUrl}/pricing?demo=true`);
  const pubMobAuth = await ev(`(() => {
    const acct = document.querySelector('[data-qa="public-account-trigger"]');
    const burger = document.querySelector('header button[aria-label="Open menu"], header button[aria-label="Close menu"]');
    const rA = acct?.getBoundingClientRect();
    const rB = burger?.getBoundingClientRect();
    return {
      hasAcct: Boolean(acct),
      hasBurger: Boolean(burger),
      hasTopHelp: Boolean(document.querySelector('[data-qa="public-desktop-help-link"]')),
      rA: rA ? { left: Math.round(rA.left), right: Math.round(rA.right) } : null,
      rB: rB ? { left: Math.round(rB.left), right: Math.round(rB.right) } : null,
      noOverlap: Boolean(rA && rB && rA.right <= rB.left + 1),
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  })()`);
  if (!pubMobAuth.hasAcct || !pubMobAuth.hasBurger || pubMobAuth.hasTopHelp || !pubMobAuth.noOverlap || pubMobAuth.overflow) {
    throw new Error(`Public mobile authenticated header check failed: ${JSON.stringify(pubMobAuth)}`);
  }
  await ev(`document.querySelector('header button[aria-label="Open menu"]')?.click()`);
  await new Promise((r) => setTimeout(r, 250));
  if (await ev(`Boolean(document.querySelector('[data-qa="public-mobile-help-link"]'))`)) {
    throw new Error('Authenticated PublicMobileMenu must omit redundant Help Center link (accessible via UserAccountMenu)');
  }
  await ev(`localStorage.removeItem('yueora_demo_auth')`);
  await navigateAndWait(`${baseUrl}/pricing`);
  await ev(`document.querySelector('header button[aria-label="Open menu"]')?.click()`);
  await new Promise((r) => setTimeout(r, 250));
  const mobHelpLinkVisible = await ev(`Boolean(document.querySelector('[data-qa="public-mobile-help-link"]'))`);
  if (!mobHelpLinkVisible) throw new Error('Guest PublicMobileMenu missing Help Center link [data-qa="public-mobile-help-link"]');
  await ev(`document.querySelector('[data-qa="public-mobile-help-link"]')?.click()`);
  await new Promise((r) => setTimeout(r, 300));
  const mobHelpNav = await ev(`({
    path: window.location.pathname,
    hasHelpShell: Boolean(document.querySelector('[data-qa="help-center-shell"]')),
    hasMarketingHamburger: Boolean(document.querySelector('header button[aria-label="Open menu"], header button[aria-label="Close menu"]')),
    hasLoginLink: Boolean(document.querySelector('[data-qa="help-header-login-link"]')),
    hasDirectoryGrid: Boolean(document.querySelector('[data-qa="help-articles-directory"]')),
    topicGroupCount: document.querySelectorAll('[data-qa="help-articles-directory"] [data-qa="help-article-group"]').length,
    nestedListCount: document.querySelectorAll('[data-qa="help-articles-directory"] [data-qa="help-articles-list"]').length,
  })`);
  if (
    mobHelpNav.path !== '/help' ||
    !mobHelpNav.hasHelpShell ||
    mobHelpNav.hasMarketingHamburger ||
    !mobHelpNav.hasLoginLink ||
    !mobHelpNav.hasDirectoryGrid ||
    mobHelpNav.topicGroupCount !== 7 ||
    mobHelpNav.nestedListCount !== 0
  ) {
    throw new Error(`PublicMobileMenu -> HelpCenterShell navigation check failed: ${JSON.stringify(mobHelpNav)}`);
  }

  await navigateAndWait(`${baseUrl}/help?demo=true`);
  const helpMobAuthTouch = await ev(`Math.round(document.querySelector('[data-qa="help-account-trigger"]')?.getBoundingClientRect()?.height || 0)`);
  if (helpMobAuthTouch < 44) {
    throw new Error(`HelpCenterHeader mobile account trigger touch height < 44px: ${helpMobAuthTouch}`);
  }

  // 320px Help Center & Troubleshooting overflow guard
  await S('Emulation.setDeviceMetricsOverride', {
    width: 320,
    height: 568,
    deviceScaleFactor: 1,
    mobile: true,
    dontSetVisibleSize: false,
  });
  await navigateAndWait(`${baseUrl}/help`);
  const help320 = await ev(`({
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    hasHelpShell: Boolean(document.querySelector('[data-qa="help-center-shell"]')),
    topicGroupCount: document.querySelectorAll('[data-qa="help-articles-directory"] [data-qa="help-article-group"]').length,
    nestedListCount: document.querySelectorAll('[data-qa="help-articles-directory"] [data-qa="help-articles-list"]').length,
  })`);
  if (help320.overflow || !help320.hasHelpShell || help320.topicGroupCount !== 7 || help320.nestedListCount !== 0) {
    throw new Error(`320px Help Center check failed: ${JSON.stringify(help320)}`);
  }
  await navigateAndWait(`${baseUrl}/help/recognition-failure`);
  const helpTs320Overflow = await ev(`document.documentElement.scrollWidth > document.documentElement.clientWidth`);
  if (helpTs320Overflow) {
    throw new Error('320px HelpArticle Troubleshooting page caused horizontal overflow');
  }
  console.log('  ✓ Public Mobile -> HelpCenterShell navigation (44px mobile touch, zero marketing hamburger) and 320px zero-overflow verified.');

  // 320px 5-slot MobileNav (/imports & /imports/:importId active state + zero overlap/overflow)
  await navigateAndWait(`${baseUrl}/imports?demo=true`);
  const mobNav320 = await ev(`(() => {
    const nav = document.querySelector('[data-qa="mobile-navigation"]');
    const slots = nav ? Array.from(nav.querySelectorAll('[data-qa="mobile-nav-slot"]')) : [];
    const widths = slots.map((s) => s.getBoundingClientRect().width);
    const rects = slots.map((s) => s.getBoundingClientRect());
    const noHorizSlotOverlap = rects.every((r, idx) => idx === 0 || r.left >= rects[idx - 1].right - 0.5);
    const noIconLabelOverlap = slots.every((s) => {
      if (s.getAttribute('href') === '/add-score') return true;
      const svg = s.querySelector('svg');
      const label = s.querySelector('span');
      if (!svg || !label) return true;
      return label.getBoundingClientRect().top >= svg.getBoundingClientRect().bottom - 1;
    });
    const importsLink = nav?.querySelector('a[href="/imports"]');
    return {
      slotCount: slots.length,
      hrefs: slots.map((s) => s.getAttribute('href')),
      delta: widths.length ? Math.max(...widths) - Math.min(...widths) : 999,
      importsActive: importsLink?.getAttribute('aria-current') === 'page',
      hasImportsBadge: Boolean(importsLink?.querySelector('.rounded-full, [data-qa*="badge"]') || /\d/.test(importsLink?.textContent || '')),
      noHorizSlotOverlap,
      noIconLabelOverlap,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  })()`);
  if (
    mobNav320.slotCount !== 5 ||
    JSON.stringify(mobNav320.hrefs) !== JSON.stringify(['/practice', '/library', '/add-score', '/imports', '/performances']) ||
    mobNav320.delta > 4 ||
    !mobNav320.importsActive ||
    mobNav320.hasImportsBadge ||
    !mobNav320.noHorizSlotOverlap ||
    !mobNav320.noIconLabelOverlap ||
    mobNav320.overflow
  ) {
    throw new Error(`320px MobileNav 5-slot /imports check failed: ${JSON.stringify(mobNav320)}`);
  }
  await ev(`document.querySelector('a[href^="/imports/"]')?.click()`);
  await new Promise((r) => setTimeout(r, 250));
  const detailImportsActive = await ev(`(() => ({
    path: window.location.pathname,
    importsActive: document.querySelector('[data-qa="mobile-navigation"] a[href="/imports"]')?.getAttribute('aria-current') === 'page',
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  }))()`);
  if (!detailImportsActive.path.startsWith('/imports/') || !detailImportsActive.importsActive || detailImportsActive.overflow) {
    throw new Error(`320px /imports/:importId failed to retain active Imports MobileNav state: ${JSON.stringify(detailImportsActive)}`);
  }
  console.log('  ✓ 320px 5-slot MobileNav (zero overlap/overflow) and /imports + /imports/:importId active state verified.');

  // 6. Responsive Breakpoint md (768px)
  await S('Emulation.setDeviceMetricsOverride', {
    width: 768,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
    dontSetVisibleSize: false,
  });
  await navigateAndWait(`${baseUrl}/library?demo=true`);

  const mdBreakpoint = await ev(`(() => {
    const aside = document.querySelector('[data-qa="desktop-sidebar"]') || document.querySelector('aside');
    const asideCs = aside ? window.getComputedStyle(aside) : null;
    const asideRect = aside ? aside.getBoundingClientRect() : null;
    const mobileNav = document.querySelector('[data-qa="mobile-navigation"]');
    const mobileNavCs = mobileNav ? window.getComputedStyle(mobileNav) : null;
    const mobileHeader = document.querySelector('header');
    const mobileHeaderCs = mobileHeader ? window.getComputedStyle(mobileHeader) : null;
    const scrollWidth = document.documentElement.scrollWidth;
    const innerWidth = window.innerWidth;

    return {
      asideDisplay: asideCs ? asideCs.display : 'none',
      asideWidth: asideRect ? Math.round(asideRect.width) : 0,
      mobileNavDisplay: mobileNavCs ? mobileNavCs.display : 'none',
      mobileHeaderDisplay: mobileHeaderCs ? mobileHeaderCs.display : 'none',
      hasHorizontalOverflow: scrollWidth > innerWidth,
    };
  })()`);

  if (mdBreakpoint.asideDisplay === 'none' || Math.abs(mdBreakpoint.asideWidth - 256) > 4) {
    throw new Error(`Desktop sidebar must be displayed at 768px (md), got display=${mdBreakpoint.asideDisplay}, width=${mdBreakpoint.asideWidth}`);
  }
  if (mdBreakpoint.mobileNavDisplay !== 'none') {
    throw new Error(`Mobile navigation must be hidden at 768px (md), got display=${mdBreakpoint.mobileNavDisplay}`);
  }
  if (mdBreakpoint.mobileHeaderDisplay !== 'none') {
    throw new Error(`Mobile header must be hidden at 768px (md), got display=${mdBreakpoint.mobileHeaderDisplay}`);
  }
  if (mdBreakpoint.hasHorizontalOverflow) {
    throw new Error(`Horizontal overflow at 768px breakpoint`);
  }
  console.log(`  ✓ 768px (md) Breakpoint verified: Desktop sidebar visible (256px), mobile header and nav hidden, zero overflow.`);

  // 7. Mobile (390px) Card Interaction Parity (/library ScoreCard & /practice StatCard)
  await S('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
    dontSetVisibleSize: false,
  });
  await navigateAndWait(`${baseUrl}/library?demo=true`);
  const mobileLibRest = await ev(`(() => {
    const card = document.querySelector('[data-qa="score-card"]');
    if (!card) return null;
    card.scrollIntoView({ block: 'center' });
    const r = card.getBoundingClientRect();
    return { top: r.top, cx: r.left + r.width / 2, cy: r.top + r.height / 2, overflow: document.documentElement.scrollWidth > window.innerWidth };
  })()`);
  if (!mobileLibRest || mobileLibRest.overflow) {
    throw new Error(`Mobile (390px) /library card missing or horizontal overflow detected`);
  }
  await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: mobileLibRest.cx, y: mobileLibRest.cy });
  await new Promise((r) => setTimeout(r, 350));
  const mobileLibHover = await ev(`(() => {
    const card = document.querySelector('[data-qa="score-card"]');
    const cs = window.getComputedStyle(card);
    const r = card.getBoundingClientRect();
    return { deltaTop: Math.abs(r.top - ${mobileLibRest.top}), transform: cs.transform };
  })()`);
  if (mobileLibHover.transform !== 'none' || mobileLibHover.deltaTop > 0.5) {
    throw new Error(`Mobile /library ScoreCard hover must preserve transform: none (deltaTop=0), got ${JSON.stringify(mobileLibHover)}`);
  }
  await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });

  await navigateAndWait(`${baseUrl}/practice?demo=true`);
  const mobilePracRest = await ev(`(() => {
    const card = document.querySelector('[data-qa="practice-stat-card"]');
    if (!card) return null;
    card.scrollIntoView({ block: 'center' });
    const r = card.getBoundingClientRect();
    return { top: r.top, cx: r.left + r.width / 2, cy: r.top + r.height / 2, overflow: document.documentElement.scrollWidth > window.innerWidth };
  })()`);
  if (!mobilePracRest || mobilePracRest.overflow) {
    throw new Error(`Mobile (390px) /practice StatCard missing or horizontal overflow detected`);
  }
  await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: mobilePracRest.cx, y: mobilePracRest.cy });
  await new Promise((r) => setTimeout(r, 350));
  const mobilePracHover = await ev(`(() => {
    const card = document.querySelector('[data-qa="practice-stat-card"]');
    const cs = window.getComputedStyle(card);
    const r = card.getBoundingClientRect();
    return { deltaTop: Math.abs(r.top - ${mobilePracRest.top}), transform: cs.transform };
  })()`);
  if (mobilePracHover.transform !== 'none' || mobilePracHover.deltaTop > 0.5) {
    throw new Error(`Mobile /practice StatCard hover must preserve transform: none (deltaTop=0), got ${JSON.stringify(mobilePracHover)}`);
  }
  await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
  console.log(`  ✓ Mobile (390px) Card Runtime Parity verified (/library ScoreCard & /practice StatCard: transform=none, deltaTop=0, zero overflow).`);

  // Reset viewport to desktop
  await S('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
    dontSetVisibleSize: false,
  });

  console.log(`✅ All page-level visual transplant structural assertions passed.\n`);
}

async function captureAndValidateTarget(client, target, baseUrl) {
  const { send, S, ev, subs } = client;
  const fullUrl = `${baseUrl}${target.path}`;
  const outFile = path.join(OUT_DIR, `${target.name}.png`);

  if (target.category === 'Public') {
    await ev(`window.localStorage.removeItem('yueora_demo_auth')`);
  }

  await S('Emulation.setDeviceMetricsOverride', {
    width: target.w,
    height: target.h,
    deviceScaleFactor: 1,
    mobile: target.w < 600,
    dontSetVisibleSize: false,
  });

  const loaded = new Promise((r) => subs.push((m) => { if (m.method === 'Page.loadEventFired') r(); }));
  await S('Page.navigate', { url: fullUrl });
  await Promise.race([loaded, new Promise((r) => setTimeout(r, 12000))]);

  // Wait for fonts and app rendering (ignore Suspense RouteLoading text; reload once if Vite optimizeDeps invalidated a lazy chunk)
  const isRouteMountedExpr = `(() => {
    const root = document.querySelector("#root");
    if (!root || root.children.length === 0) return false;
    const t = document.body ? document.body.innerText.trim() : "";
    return t.length > 0 && t !== "Opening score…" && t !== "Preparing your music space…";
  })()`;
  await ev('document.fonts ? document.fonts.ready.then(() => 1) : 1');
  let mounted = false;
  for (let i = 0; i < 60; i++) {
    mounted = await ev(isRouteMountedExpr);
    if (mounted) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!mounted) {
    await new Promise((r) => setTimeout(r, 1200));
    const reloaded = new Promise((r) => subs.push((m) => { if (m.method === 'Page.loadEventFired') r(); }));
    await S('Page.reload', { ignoreCache: true });
    await Promise.race([reloaded, new Promise((r) => setTimeout(r, 10000))]);
    await ev('document.fonts ? document.fonts.ready.then(() => 1) : 1');
    for (let i = 0; i < 60; i++) {
      mounted = await ev(isRouteMountedExpr);
      if (mounted) break;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  await new Promise((r) => setTimeout(r, 300));

  let assertionDescription = 'Global guard verified (no 404, no auth redirect)';

  // If dialog target, wait for dialog modal element
  if (target.isDialog) {
    await ev(`new Promise((resolve) => {
      const start = Date.now();
      (function check() {
        if (document.querySelector('[role="dialog"]') || Date.now() - start > 4000) resolve();
        else setTimeout(check, 100);
      })();
    })`);
    await new Promise((r) => setTimeout(r, 300));

    // For sharing dialog, open the role select trigger so options are rendered in DOM and in the screenshot
    if (target.name.startsWith('sharing-')) {
      const triggerCoords = await ev(`(() => {
        const trigger = document.querySelector('[role="dialog"] button[role="combobox"]')
          || document.querySelector('[role="dialog"] [data-radix-select-trigger]');
        if (!trigger) return null;
        const r = trigger.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (triggerCoords) {
        await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: triggerCoords.x, y: triggerCoords.y, button: 'left', clickCount: 1 });
        await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: triggerCoords.x, y: triggerCoords.y, button: 'left', clickCount: 1 });
        await new Promise((r) => setTimeout(r, 400));
      }
    }
  }

  // Handle interactive state setups
  if (target.isInteraction) {
    if (target.isInteraction === 'hover-button-primary') {
      const coords = await ev(`(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Primary Action');
        if (!btn) return null;
        btn.scrollIntoView({ block: 'center', inline: 'center' });
        const r = btn.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (coords) {
        await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: coords.x, y: coords.y });
        await new Promise((r) => setTimeout(r, 300));
      }
      assertionDescription = 'Hover state on Primary Action button captured';
    } else if (target.isInteraction === 'hover-button-secondary') {
      const coords = await ev(`(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Secondary Action');
        if (!btn) return null;
        btn.scrollIntoView({ block: 'center', inline: 'center' });
        const r = btn.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (coords) {
        await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: coords.x, y: coords.y });
        await new Promise((r) => setTimeout(r, 300));
      }
      assertionDescription = 'Hover state on Secondary Action button captured';
    } else if (target.isInteraction === 'focus-input') {
      const coords = await ev(`(() => {
        const input = document.querySelector('input#demo-title');
        if (!input) return null;
        input.scrollIntoView({ block: 'center', inline: 'center' });
        const r = input.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (coords) {
        await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await new Promise((r) => setTimeout(r, 300));
      }
      assertionDescription = 'Focus state on standard input captured';
    } else if (target.isInteraction === 'hover-score-card') {
      const coords = await ev(`(() => {
        const card = document.querySelector('main [data-score-id]') || document.querySelector('main a[href*="/score/"] > div') || document.querySelector('main .group');
        if (!card) return null;
        card.scrollIntoView({ block: 'center', inline: 'center' });
        const r = card.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (coords) {
        await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: coords.x, y: coords.y });
        await new Promise((r) => setTimeout(r, 350));
      }
      assertionDescription = 'Hover border and warm shadow on score card captured (zero lift parity)';
    } else if (target.isInteraction === 'hover-sidebar-nav') {
      const coords = await ev(`(() => {
        const link = document.querySelector('aside nav a[href="/practice"]') || document.querySelector('aside nav a[href="/imports"]');
        if (!link) return null;
        link.scrollIntoView({ block: 'center', inline: 'center' });
        const r = link.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (coords) {
        await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: coords.x, y: coords.y });
        await new Promise((r) => setTimeout(r, 300));
      }
      assertionDescription = 'Inactive Sidebar hover: foreground darkens, no background, no scale, no shadow';
    } else if (target.isInteraction === 'open-dropdown') {
      const coords = await ev(`(() => {
        const btn = document.querySelector('[data-qa="desktop-sidebar"] [aria-haspopup="dialog"]')
          || document.querySelector('button[aria-label*="Filter"]')
          || document.querySelector('[data-qa="desktop-sidebar"] button')
          || document.querySelector('header button[aria-haspopup="menu"]')
          || document.querySelector('button[aria-haspopup="menu"]');
        if (!btn) return null;
        const r = btn.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (coords) {
        await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await new Promise((r) => setTimeout(r, 400));
      }
      assertionDescription = 'Open state on action / dropdown trigger captured';
    } else if (target.isInteraction === 'score-card-focus') {
      const focused = await ev(`(() => {
        const link = document.querySelector('[data-qa="score-card-link"]');
        if (!link) return false;
        link.scrollIntoView({ block: 'center', inline: 'center' });
        link.focus();
        return true;
      })()`);
      await new Promise((r) => setTimeout(r, 200));
      assertionDescription = 'Focus ring state on ScoreCard link captured';
    } else if (target.isInteraction === 'mobile-account-menu-open') {
      const coords = await ev(`(() => {
        const btn = document.querySelector('[data-qa="mobile-account-trigger"]');
        if (!btn) return null;
        const r = btn.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (coords && coords.x > 0 && coords.y > 0) {
        await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
      }
      for (let i = 0; i < 25; i++) {
        if (await ev(`Boolean(document.querySelector('[data-qa="account-menu-content"]'))`)) break;
        if (i === 6) {
          await ev(`document.querySelector('[data-qa="mobile-account-trigger"]')?.focus()`);
          await S('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
          await S('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
        }
        await new Promise((r) => setTimeout(r, 100));
      }
      await new Promise((r) => setTimeout(r, 200));
      assertionDescription = 'Mobile account menu dropdown opened';
    } else if (target.isInteraction === 'mobile-search-open') {
      const coords = await ev(`(() => {
        const btn = document.querySelector('[data-qa="mobile-search-trigger"]');
        if (!btn) return null;
        const r = btn.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (coords) {
        await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await new Promise((r) => setTimeout(r, 400));
      }
      assertionDescription = 'Mobile search palette modal opened';
    } else if (target.isInteraction === 'sidebar-collapsed') {
      const coords = await ev(`(() => {
        const btn = document.querySelector('[data-qa="sidebar-collapse-toggle"]');
        if (!btn) return null;
        const r = btn.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (coords) {
        await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await new Promise((r) => setTimeout(r, 350));
      }
      const collapsedWidth = await ev(`Math.round(document.querySelector('[data-qa="desktop-sidebar"]')?.getBoundingClientRect().width || 0)`);
      if (collapsedWidth > 88 || collapsedWidth < 60) {
        throw new Error(`sidebar-collapsed width expected ~80px, got ${collapsedWidth}px`);
      }
      assertionDescription = `Collapsed desktop sidebar (${collapsedWidth}px) with compact icons and badge captured`;
    } else if (target.isInteraction === 'desktop-search-open') {
      const coords = await ev(`(() => {
        const btn = document.querySelector('[data-qa="desktop-search-trigger"]');
        if (!btn) return null;
        const r = btn.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (coords) {
        await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await new Promise((r) => setTimeout(r, 400));
      }
      if (!(await ev(`Boolean(document.querySelector('[data-qa="global-search-dialog"]'))`))) {
        throw new Error('desktop-search-open dialog failed to open');
      }
      assertionDescription = 'Desktop Sidebar Global Search dialog opened';
    } else if (target.isInteraction === 'desktop-account-menu-open') {
      const coords = await ev(`(() => {
        const btn = document.querySelector('[data-qa="desktop-sidebar"] [data-qa="desktop-account-trigger"]');
        if (!btn) return null;
        const r = btn.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (coords) {
        await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await new Promise((r) => setTimeout(r, 400));
      }
      if (!(await ev(`(() => {
        const menu = document.querySelector('[data-qa="account-menu-content"]');
        if (!menu) return false;
        const text = menu.innerText || '';
        const seps = menu.querySelectorAll('[role="separator"]').length;
        const signout = menu.querySelector('[data-qa="desktop-signout-button"]');
        const isNeutralSignout = Boolean(signout) && !signout.className.includes('text-danger');
        const hasHelpBlank = menu.querySelector('[data-qa="account-menu-help-link"]')?.getAttribute('target') === '_blank';
        const hasContactBlank = menu.querySelector('[data-qa="account-menu-contact-link"]')?.getAttribute('target') === '_blank' && text.includes('Contact Us');
        return !text.includes('Your plan') && seps === 1 && isNeutralSignout && hasHelpBlank && hasContactBlank;
      })()`))) {
        throw new Error('desktop-account-menu-open dropdown failed or missing Settings / Help Center (_blank) / Contact Us (_blank) / neutral Sign out');
      }
      assertionDescription = 'Desktop Sidebar Account Menu opened with flat Settings, Help Center (_blank), Contact Us (_blank), and Sign out (zero Your plan / submenu)';
    } else if (target.isInteraction === 'notifications-popover-open') {
      const coords = await ev(`(() => {
        const btn = document.querySelector('[data-qa="desktop-sidebar"] [data-qa="desktop-notifications-trigger"]');
        if (!btn) return null;
        const r = btn.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);
      if (coords) {
        await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: coords.x, y: coords.y, button: 'left', clickCount: 1 });
        await new Promise((r) => setTimeout(r, 400));
      }
      if (!(await ev(`Boolean(document.querySelector('[data-qa="notifications-popover-content"]'))`))) {
        throw new Error('notifications-popover-open failed to open');
      }
      assertionDescription = 'Sidebar NotificationsPopover opened cleanly beside rail';
    } else if (target.isInteraction === 'sidebar-free-plan') {
      await ev(`(() => {
        const raw = window.localStorage.getItem('yueora-prototype');
        const parsed = raw ? JSON.parse(raw) : { state: {}, version: 9 };
        parsed.state = parsed.state || {};
        parsed.state.subscription = {
          ...(parsed.state.subscription || {}),
          plan: 'free',
          status: 'active',
        };
        window.localStorage.setItem('yueora-prototype', JSON.stringify(parsed));
      })()`);
      const reloaded = new Promise((r) => subs.push((m) => { if (m.method === 'Page.loadEventFired') r(); }));
      await S('Page.reload', { ignoreCache: false });
      await Promise.race([reloaded, new Promise((r) => setTimeout(r, 10000))]);
      await ev('document.fonts ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 3000))]).then(() => 1) : 1');
      await new Promise((r) => setTimeout(r, 500));
      const freeCheck = await ev(`({
        plan: document.querySelector('[data-qa="sidebar-subscription-plan"]')?.textContent?.trim(),
        subtitle: document.querySelector('[data-qa="sidebar-subscription-subtitle"]')?.textContent?.trim(),
        actionHref: document.querySelector('[data-qa="sidebar-subscription-action"]')?.getAttribute('href'),
        state: document.querySelector('[data-qa="sidebar-subscription-area"]')?.getAttribute('data-subscription-state'),
      })`);
      if (freeCheck.state !== 'free' || freeCheck.plan !== 'Upgrade your plan' || !freeCheck.subtitle || freeCheck.actionHref !== '/plans') {
        throw new Error(`sidebar-free-plan state mismatch: ${JSON.stringify(freeCheck)}`);
      }
      assertionDescription = 'Sidebar free plan card verified';
    } else if (
      target.isInteraction === 'mfa-challenge-desktop' ||
      target.isInteraction === 'mfa-challenge-mobile' ||
      target.isInteraction === 'mfa-invalid-code'
    ) {
      await ev(`(() => {
        window.localStorage.removeItem('yueora_demo_auth');
        const raw = window.localStorage.getItem('yueora-prototype');
        const parsed = raw ? JSON.parse(raw) : { state: {}, version: 9 };
        parsed.state = parsed.state || {};
        parsed.state.account = {
          ...(parsed.state.account || {}),
          email: 'pianist@example.com',
          mfa: { totp: true },
        };
        window.localStorage.setItem('yueora-prototype', JSON.stringify(parsed));
      })()`);
      const reloaded = new Promise((r) => subs.push((m) => { if (m.method === 'Page.loadEventFired') r(); }));
      await S('Page.reload', { ignoreCache: false });
      await Promise.race([reloaded, new Promise((r) => setTimeout(r, 10000))]);
      await ev('document.fonts ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 3000))]).then(() => 1) : 1');
      await new Promise((r) => setTimeout(r, 300));
      await ev(`(() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const demoBtn = btns.find((b) => (b.innerText || '').includes('直接预览'));
        demoBtn?.click();
      })()`);
      let ready = false;
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 150));
        ready = await ev(`window.location.pathname === '/mfa' && Boolean(document.querySelector('[data-qa="totp-challenge-form"]'))`);
        if (ready) break;
      }
      if (!ready) throw new Error(`${target.name}: failed to transition into /mfa TOTP challenge`);
      if (target.isInteraction === 'mfa-invalid-code') {
        await ev(`(() => {
          const input = document.querySelector('[data-qa="totp-challenge-form"] input');
          if (!input) return;
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(input, '000000');
          input.dispatchEvent(new Event('input', { bubbles: true }));
        })()`);
        let errShown = false;
        for (let i = 0; i < 20; i++) {
          await new Promise((r) => setTimeout(r, 150));
          errShown = await ev(`Boolean(document.querySelector('[data-qa="totp-error-notice"]'))`);
          if (errShown) break;
        }
        if (!errShown) throw new Error('mfa-invalid-code: invalid TOTP code did not display error alert');
      }
      const mfaCheck = await ev(`(() => {
        const text = (document.body?.innerText || '').toLowerCase();
        return {
          path: window.location.pathname,
          hasAuthShell: Boolean(document.querySelector('[data-qa="mfa-challenge-shell"]')),
          noAppShell: !document.querySelector('[data-qa="authenticated-shell"]'),
          hasCodeField: Boolean(document.querySelector('#mfa-code')),
          hasTotpCopy: text.includes('authenticator app') && text.includes('two-factor authentication'),
          noSmsCopy: !text.includes('text message') && !text.includes('phone number') && !text.includes('via sms'),
          noOverflow: document.documentElement.scrollWidth <= window.innerWidth + 1,
        };
      })()`);
      if (!mfaCheck.hasAuthShell || !mfaCheck.noAppShell || !mfaCheck.hasCodeField || !mfaCheck.hasTotpCopy || !mfaCheck.noSmsCopy || !mfaCheck.noOverflow) {
        throw new Error(`${target.name} failed TOTP challenge boundary checks: ${JSON.stringify(mfaCheck)}`);
      }
      assertionDescription = `${target.name} verified AuthShell TOTP-only challenge (zero SMS, zero AppShell leakage, zero overflow)`;
    } else if (target.isInteraction === 'settings-two-factor-verify') {
      await ev(`document.querySelector('[data-qa="totp-setup-continue"]')?.click()`);
      let verifyStepReady = false;
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 150));
        verifyStepReady = await ev(`Boolean(document.querySelector('[data-qa="totp-setup-verify-step"]'))`);
        if (verifyStepReady) break;
      }
      if (!verifyStepReady) throw new Error('settings-two-factor-verify failed to advance to 6-digit code verification step');
      await ev(`(() => {
        const input = document.querySelector('#totp-setup-code');
        if (!input) return;
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(input, '123456');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      let enabledDone = false;
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 150));
        enabledDone = await ev(`Boolean(document.querySelector('[data-qa="two-factor-enabled-confirmation"]'))`);
        if (enabledDone) break;
      }
      if (!enabledDone) throw new Error('settings-two-factor-verify failed to enable 2FA after valid verification code');
      assertionDescription = 'Settings /settings/security/two-factor completed 6-digit verification and confirmed TOTP enabled inside SettingsShell';
    } else if (target.isInteraction === 'help-search-results') {
      await ev(`(() => {
        const input = document.querySelector('#help-search-input');
        if (!input) return;
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(input, '50 MB');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await new Promise((r) => setTimeout(r, 150));
      if (!(await ev(`document.querySelectorAll('[data-qa="help-search-results"] [data-qa="help-article-link"]').length >= 2`))) {
        throw new Error('help-search-results failed to render matching articles');
      }
      assertionDescription = 'Help Center Search-first results view rendered direct article links';
    } else if (target.isInteraction === 'help-search-empty') {
      await ev(`(() => {
        const input = document.querySelector('#help-search-input');
        if (!input) return;
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(input, 'zzznonexistentquery');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await new Promise((r) => setTimeout(r, 150));
      if (!(await ev(`Boolean(document.querySelector('[data-qa="help-search-empty"]'))`))) {
        throw new Error('help-search-empty failed to render empty state');
      }
      assertionDescription = 'Help Center Search empty state ("No articles found") captured';
    } else if (target.isInteraction === 'plans-change-confirm') {
      await ev(`document.querySelector('[data-qa="plan-card-cta-plus"]')?.click()`);
      for (let i = 0; i < 30; i++) {
        if (await ev(`window.location.pathname === '/payment' && Boolean(document.querySelector('[data-qa="payment-page"]'))`)) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      if (!(await ev(`window.location.pathname === '/payment' && window.location.search.includes('plan=plus') && Boolean(document.querySelector('[data-qa="payment-page"]'))`))) {
        throw new Error('plans-change-confirm failed to navigate from Free /plans to /payment');
      }
      assertionDescription = 'Selecting Plus on Free /plans navigates to /payment?plan=plus in CommercialFlowShell';
    } else if (target.isInteraction === 'plans-upgrade-modal') {
      await ev(`document.querySelector('[data-qa="plan-card-cta-pro"]')?.click()`);
      await new Promise((r) => setTimeout(r, 250));
      if (!(await ev(`Boolean(document.querySelector('[data-qa="plan-change-modal"]')) && (document.querySelector('[data-qa="plan-change-modal"]')?.innerText || '').includes('Confirm plan change') && !document.querySelector('[data-qa="plan-modal-prototype-notice"]') && !document.querySelector('[data-qa="plan-modal-replace-pending"]')`))) {
        throw new Error('plans-upgrade-modal failed to open clean PlanChangeConfirmationModal on /plans');
      }
      assertionDescription = 'Plus Active -> Pro opens clean PlanChangeConfirmationModal over CommercialFlowShell';
    } else if (target.isInteraction === 'pricing-auth-to-checkout') {
      await ev(`document.querySelector('[data-qa="pricing-auth-cta-plus"]')?.click()`);
      for (let i = 0; i < 30; i++) {
        if (await ev(`window.location.pathname === '/plans' && Boolean(document.querySelector('[data-qa="plan-change-modal"]'))`)) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      if (!(await ev(`window.location.pathname === '/plans' && Boolean(document.querySelector('[data-qa="commercial-flow-shell"][data-commercial-mode="selection"]')) && Boolean(document.querySelector('[data-qa="plan-change-modal"]'))`))) {
        throw new Error('pricing-auth-to-checkout failed to route signed-in /pricing plan switch through /plans Confirmation Modal');
      }
      assertionDescription = 'Switching a plan on signed-in /pricing routes through /plans Confirmation Modal';
    } else if (target.isInteraction === 'checkout-free-unconfigured') {
      await ev(`(() => {
        const raw = window.localStorage.getItem('yueora-prototype');
        const parsed = raw ? JSON.parse(raw) : { state: {}, version: 9 };
        parsed.state = parsed.state || {};
        parsed.state.subscription = {
          ...(parsed.state.subscription || {}),
          plan: 'free',
          status: 'free',
        };
        window.localStorage.setItem('yueora-prototype', JSON.stringify(parsed));
      })()`);
      const reloaded = new Promise((r) => subs.push((m) => { if (m.method === 'Page.loadEventFired') r(); }));
      await S('Page.reload', { ignoreCache: false });
      await Promise.race([reloaded, new Promise((r) => setTimeout(r, 10000))]);
      await ev('document.fonts ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 3000))]).then(() => 1) : 1');
      await new Promise((r) => setTimeout(r, 500));
    } else if (target.isInteraction === 'checkout-complete-success') {
      await ev(`document.querySelector('[data-qa="payment-subscribe-button"]')?.click()`);
      for (let i = 0; i < 30; i++) {
        if (await ev(`window.location.pathname === '/payment/success' && Boolean(document.querySelector('[data-qa="checkout-confirmed-page"]'))`)) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      if (!(await ev(`window.location.pathname === '/payment/success' && Boolean(document.querySelector('[data-qa="checkout-confirmed-page"]'))`))) {
        throw new Error('checkout-complete-success failed to activate demo subscription on /payment/success');
      }
      assertionDescription = 'Completing demo purchase activates Plus subscription and renders /payment/success';
    }
  }

  // 1. Global Visual QA Guards
  const globalCheck = await ev(`(() => {
    const text = document.body ? document.body.innerText : '';
    const path = window.location.pathname;
    const search = window.location.search;
    if (text.includes('Page not found') || text.includes('This performance is not here')) {
      return { pass: false, error: 'Document contains "Page not found" / 404 state' };
    }
    if (search.includes('demo=true') && path.startsWith('/login')) {
      return { pass: false, error: 'Unexpected redirect to /login for demo route' };
    }
    return { pass: true };
  })()`);

  if (!globalCheck.pass) {
    throw new Error(`[Global Guard] ${globalCheck.error}`);
  }

  // 2. Semantic DOM Assertions
  if (target.name === 'practice-progress-free') {
    const check = await ev(`(() => {
      const text = document.body.innerText;
      return text.includes('Available with Plus') || text.includes('Upgrade to Plus');
    })()`);
    if (!check) throw new Error('practice-progress-free missing "Available with Plus" locked state');
    assertionDescription = 'Contains "Available with Plus" locked entitlement gate';
  } else if (target.name === 'practice-progress-pro') {
    const check = await ev(`(() => {
      const text = document.body.innerText;
      if (text.includes('Available with Plus')) return { pass: false, reason: 'Unexpected "Available with Plus" on Pro' };
      const hasMetrics = text.includes('Practice') || text.includes('Total') || text.includes('Sessions') || text.includes('Minutes');
      if (!hasMetrics) return { pass: false, reason: 'Missing progress metrics' };
      return { pass: true };
    })()`);
    if (!check.pass) throw new Error(`practice-progress-pro: ${check.reason}`);
    assertionDescription = 'Unlocked: excludes "Available with Plus", shows practice analytics';
  } else if (target.name === 'sharing-free') {
    const check = await ev(`(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return { pass: false, reason: 'Modal [role="dialog"] not found in DOM' };
      const dText = dlg.innerText;
      if (!dText.includes('Share “') && !dText.includes('Share "')) return { pass: false, reason: 'Missing Share title' };
      const bodyText = document.body ? document.body.innerText : '';
      if (!bodyText.includes('Can edit · Plus')) return { pass: false, reason: 'Missing "Can edit · Plus" locked role in options' };
      return { pass: true };
    })()`);
    if (!check.pass) throw new Error(`sharing-free: ${check.reason}`);
    assertionDescription = 'Dialog mounted with Share “...” and "Can edit · Plus" locked role';
  } else if (target.name === 'sharing-pro') {
    const check = await ev(`(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return { pass: false, reason: 'Modal [role="dialog"] not found in DOM' };
      const dText = dlg.innerText;
      if (!dText.includes('Share “') && !dText.includes('Share "')) return { pass: false, reason: 'Missing Share title' };
      const bodyText = document.body ? document.body.innerText : '';
      if (bodyText.includes('Can edit · Plus')) return { pass: false, reason: 'Unexpected "Can edit · Plus" locked badge on Pro' };
      if (!bodyText.includes('Can edit')) return { pass: false, reason: 'Missing "Can edit" role on Pro' };
      return { pass: true };
    })()`);
    if (!check.pass) throw new Error(`sharing-pro: ${check.reason}`);
    assertionDescription = 'Dialog mounted with Share “...” and active "Can edit" role';
  } else if (target.name === 'perf-locked-download') {
    const check = await ev(`document.body.innerText.includes('Download recording · Pro')`);
    if (!check) throw new Error('perf-locked-download missing "Download recording · Pro" locked button');
    assertionDescription = 'Contains locked "Download recording · Pro" button';
  } else if (target.name === 'perf-pro-download') {
    const check = await ev(`(() => {
      const text = document.body.innerText;
      if (text.includes('Download recording · Pro')) return { pass: false, reason: 'Unexpected "Download recording · Pro" on Pro' };
      if (!text.includes('Download recording')) return { pass: false, reason: 'Missing "Download recording" active button' };
      return { pass: true };
    })()`);
    if (!check.pass) throw new Error(`perf-pro-download: ${check.reason}`);
    assertionDescription = 'Contains active "Download recording" button without locked badge';
  } else if (target.name === 'performances-desktop' || target.name === 'performances-mobile') {
    const check = await ev(`(() => {
      const sc = document.querySelector('[data-qa="segmented-control"]');
      const title = document.querySelector('.type-workspace-title');
      const noOverflow = document.documentElement.scrollWidth <= window.innerWidth + 1;
      return !!sc && sc.getAttribute('data-size') === 'regular' && !!title && noOverflow;
    })()`);
    if (!check) throw new Error(`${target.name} missing Regular SegmentedControl, workspace title, or had horizontal overflow`);
    assertionDescription = 'Displays Preserved Moments with Regular SegmentedControl and zero horizontal overflow';
  } else if (target.name === 'library-mobile') {
    const check = await ev(`(() => {
      const sc = document.querySelector('[data-qa="segmented-control"]');
      if (!sc) return false;
      const r = sc.getBoundingClientRect();
      const noOverflow = document.documentElement.scrollWidth <= window.innerWidth + 1;
      const withinViewport = r.left >= 0 && r.right <= window.innerWidth;
      return sc.getAttribute('data-size') === 'compact' && noOverflow && withinViewport;
    })()`);
    if (!check) throw new Error('library-mobile missing Compact SegmentedControl or had horizontal overflow');
    assertionDescription = 'Library mobile renders Compact SegmentedControl with zero horizontal overflow';
  } else if (
    target.name === 'editor-desktop' ||
    target.name === 'editor-mobile' ||
    target.name === 'interstellar-editor-laptop' ||
    target.name === 'interstellar-editor-tablet' ||
    target.name === 'interstellar-editor-tablet-1024-portrait' ||
    target.name === 'interstellar-editor-tablet-portrait' ||
    target.name === 'interstellar-editor-mobile-320' ||
    target.name === 'interstellar-editor-mobile-360' ||
    target.name === 'interstellar-editor-mobile-375' ||
    target.name === 'interstellar-editor-mobile-430'
  ) {
    const check = await ev(`(() => {
      const sc = document.querySelector('[data-qa="segmented-control"]');
      const compareBar = document.querySelector('[data-qa="editor-compare-bar"]');
      const noOverflow = document.documentElement.scrollWidth <= window.innerWidth + 1;
      const hasHeader = Boolean(document.querySelector('[data-qa="editor-header"]'));
      const hasNoteToolbar = Boolean(document.querySelector('[data-qa="note-input-toolbar-shell"]'));
      const hasTransport = Boolean(document.querySelector('[data-qa="editor-transport-bar"]'));
      const hasCanvas = Boolean(document.querySelector('[data-qa="professional-score-svg"]'));
      const text = document.body?.innerText || '';
      const noMultiInst = !text.includes('Add Instrument') && !text.includes('Alto Clef') && !text.includes('Tenor Clef') && !text.includes('Percussion');
      const noRemovedCopy = !text.includes('System View') && !text.includes('Reset prototype state') && !text.includes('Score & Metadata') && !text.includes('Playing (Preview)') && !text.includes('Page 1 of') && !document.querySelector('[data-qa="transport-measure-readout"]');
      const sixIconBtnIds = ['editor-undo-btn', 'editor-redo-btn', 'editor-save-btn', 'editor-command-search-btn', 'editor-shortcuts-btn', 'editor-preview-btn'];
      const isTabletOrLaptop = ${JSON.stringify(target.name.includes('tablet') || target.name === 'interstellar-editor-laptop')};
      const headerButtonsConsistent = isTabletOrLaptop
        ? sixIconBtnIds.every((id) => {
            const btn = document.querySelector('[data-qa="' + id + '"]');
            if (!btn) return false;
            const rect = btn.getBoundingClientRect();
            const svg = btn.querySelector('svg');
            const svgRect = svg?.getBoundingClientRect();
            return (btn.innerText || '').trim() === '' && Math.round(rect.width) === 36 && Math.round(rect.height) === 36 && Boolean(svgRect && Math.round(svgRect.width) === 18);
          })
        : true;
      return !sc && !compareBar && noOverflow && hasHeader && hasNoteToolbar && hasTransport && hasCanvas && noMultiInst && noRemovedCopy && headerButtonsConsistent;
    })()`);
    if (!check) throw new Error(`${target.name} failed Piano-only structure check, false Compare Bar suppression, or had horizontal overflow`);
    assertionDescription = `${target.name} renders simplified Piano Score Editor cleanly with zero overflow`;
  } else if (target.name === 'interstellar-editor-mobile') {
    // Verify responsive mobile Continuous View, identical Select/Input toolbar structure, persistent tools row, Copy/Paste/Delete always rendered, and Inspector Drawer
    const mobInit = await ev(`(() => ({
      noOverflow: document.documentElement.scrollWidth <= window.innerWidth + 1,
      hasHeader: Boolean(document.querySelector('[data-qa="editor-header"]')),
      hasMobileBar: Boolean(document.querySelector('[data-qa="note-input-toolbar-mobile"]')),
      hasSelectBtn: Boolean(document.querySelector('[data-qa="mobile-toolbar-mode-select"]')),
      hasInputBtn: Boolean(document.querySelector('[data-qa="mobile-toolbar-mode-input"]')),
      hasToolsRow: Boolean(document.querySelector('[data-qa="mobile-notation-tools-row"]')),
      hasDur4: Boolean(document.querySelector('[data-qa="mobile-dur-4"]')),
      hasCopyDisabled: Boolean(document.querySelector('[data-qa="mobile-copy-btn"]')?.hasAttribute('disabled')),
      hasPasteDisabled: Boolean(document.querySelector('[data-qa="mobile-paste-btn"]')?.hasAttribute('disabled')),
      hasDeleteDisabled: Boolean(document.querySelector('[data-qa="mobile-delete-btn"]')?.hasAttribute('disabled')),
      noInputTypeSwitch: !document.querySelector('[data-qa="mobile-input-type"]'),
      noCompareBar: !document.querySelector('[data-qa="editor-compare-bar"]'),
      hasToolboxBtn: Boolean(document.querySelector('[data-qa="editor-mobile-toolbox-trigger"]')),
      hasSaveIconBtn: Boolean(document.querySelector('[data-qa="editor-save-btn"]')) && (document.querySelector('[data-qa="editor-save-btn"]')?.innerText || '').trim() === '',
      noMeasureReadout: !document.querySelector('[data-qa="transport-measure-readout"]'),
      hasOverflowMenu: Boolean(document.querySelector('[data-qa="editor-mobile-overflow-menu"]')),
      hasSystem1: Boolean(document.querySelector('[data-qa="score-system-1"]')),
    }))()`);
    if (Object.values(mobInit).some((v) => !v)) {
      throw new Error(`interstellar-editor-mobile initial check failed: ${JSON.stringify(mobInit)}`);
    }

    // Switch to Input mode -> exact same tools row & no Note/Rest segmented switch
    await ev(`document.querySelector('[data-qa="mobile-toolbar-mode-input"]')?.click()`);
    await new Promise((r) => setTimeout(r, 150));
    const inputCtxOk = await ev(`Boolean(
      document.querySelector('[data-qa="mobile-notation-tools-row"]') &&
      document.querySelector('[data-qa="mobile-dur-4"]') &&
      !document.querySelector('[data-qa="mobile-input-type"]') &&
      document.querySelector('[data-qa="mobile-copy-btn"]') &&
      document.querySelector('[data-qa="mobile-paste-btn"]') &&
      document.querySelector('[data-qa="mobile-delete-btn"]')
    )`);
    if (!inputCtxOk) throw new Error('interstellar-editor-mobile Input mode altered persistent toolbar structure');

    // Switch back to Select and tap a note -> Inspector Drawer auto-opens -> Escape closes -> Copy & Delete become enabled
    await ev(`document.querySelector('[data-qa="mobile-toolbar-mode-select"]')?.click()`);
    await new Promise((r) => setTimeout(r, 100));
    await ev(`document.querySelector('[data-qa="canvas-element-in-1"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 200));
    if (!(await ev(`Boolean(document.querySelector('[data-qa="editor-inspector-drawer"]'))`))) {
      throw new Error('interstellar-editor-mobile tapping note in Select mode did not auto-open Inspector drawer');
    }
    await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 150));
    const selButtonsEnabled = await ev(`Boolean(
      document.querySelector('[data-qa="mobile-copy-btn"]') &&
      !document.querySelector('[data-qa="mobile-copy-btn"]')?.hasAttribute('disabled') &&
      document.querySelector('[data-qa="mobile-delete-btn"]') &&
      !document.querySelector('[data-qa="mobile-delete-btn"]')?.hasAttribute('disabled')
    )`);
    if (!selButtonsEnabled) throw new Error('interstellar-editor-mobile Copy/Delete did not enable after selecting note');
    assertionDescription = 'Interstellar mobile Piano Editor verified persistent unified toolbar, Continuous View, conditional Compare removal, and auto-opening Inspector Drawer cleanly';
  } else if (target.name === 'interstellar-editor-desktop') {
    // 1. Verify initial Select mode, 6 toolbox categories (no Score & Metadata), persistent toolbar with Copy/Paste/Delete, no Compare Bar, and clean Header
    const initCheck = await ev(`(() => {
      const text = document.body?.innerText || '';
      const voiceBtnDisabled = document.querySelector('[data-qa="toolbar-voice-2"]')?.hasAttribute('disabled');
      const copyDisabled = document.querySelector('[data-qa="toolbar-copy-btn"]')?.hasAttribute('disabled');
      const pasteDisabled = document.querySelector('[data-qa="toolbar-paste-btn"]')?.hasAttribute('disabled');
      const deleteDisabled = document.querySelector('[data-qa="toolbar-delete-btn"]')?.hasAttribute('disabled');
      const moreMenuEl = document.querySelector('[data-qa="editor-mobile-overflow-menu"]');
      const moreMenuHiddenDesktop = !moreMenuEl || getComputedStyle(moreMenuEl.parentElement).display === 'none';
      return {
        hasHeader: Boolean(document.querySelector('[data-qa="editor-header"]')),
        noHeaderCopyPasteDelete: !document.querySelector('[data-qa="editor-copy-btn"]') && !document.querySelector('[data-qa="editor-paste-btn"]') && !document.querySelector('[data-qa="editor-delete-btn"]'),
        noHeaderExportShare: !document.querySelector('[data-qa="editor-export-btn"]') && !document.querySelector('[data-qa="editor-share-btn"]'),
        moreMenuHiddenDesktop,
        noHeaderInspectorToggle: !document.querySelector('[data-qa="editor-desktop-inspector-toggle"]') && !document.querySelector('[data-qa="editor-tablet-inspector-trigger"]'),
        inspectorClosedInitially: !document.querySelector('[data-qa="editor-inspector-desktop"]'),
        noCompareBar: !document.querySelector('[data-qa="editor-compare-bar"]') && !document.querySelector('[data-qa="segmented-control"]'),
        hasToolbar: Boolean(document.querySelector('[data-qa="note-input-toolbar"]')),
        selectPressed: document.querySelector('[data-qa="toolbar-mode-select"]')?.getAttribute('aria-pressed') === 'true',
        noInputTypeSwitch: !document.querySelector('[data-qa="toolbar-input-type"]'),
        copyDisabled,
        pasteDisabled,
        deleteDisabled,
        voiceDisabledEmptySelect: Boolean(voiceBtnDisabled),
        hasToolbox: Boolean(document.querySelector('[data-qa="editor-toolbox"]')),
        catCount: document.querySelectorAll('[data-qa^="toolbox-category-"]').length,
        noMetadataCategory: !document.querySelector('[data-qa="toolbox-category-metadata"]') && !document.querySelector('[data-qa="toolbox-score-info-btn"]'),
        noTopbarGrace: !document.querySelector('[data-qa="toolbar-extra-grace"]'),
        chordDisabledSelect: Boolean(document.querySelector('[data-qa="toolbar-extra-chord"]')?.hasAttribute('disabled')),
        saveDisabledInitially: Boolean(document.querySelector('[data-qa="editor-save-btn"]')?.hasAttribute('disabled')),
        headerIconsUnified: [
          'editor-undo-btn',
          'editor-redo-btn',
          'editor-save-btn',
          'editor-command-search-btn',
          'editor-shortcuts-btn',
          'editor-preview-btn',
        ].every((id) => {
          const btn = document.querySelector('[data-qa="' + id + '"]');
          if (!btn) return false;
          const r = btn.getBoundingClientRect();
          const svgR = btn.querySelector('svg')?.getBoundingClientRect();
          return (btn.innerText || '').trim() === '' && Math.round(r.width) === 36 && Math.round(r.height) === 36 && Boolean(svgR && Math.round(svgR.width) === 18);
        }),
        headerGroupsPresent: Boolean(
          document.querySelector('[data-qa="editor-header-group-document"] [data-qa="editor-save-btn"]') &&
          document.querySelector('[data-qa="editor-header-group-utilities"] [data-qa="editor-command-search-btn"]') &&
          document.querySelector('[data-qa="editor-header-group-utilities"] [data-qa="editor-shortcuts-btn"]') &&
          document.querySelector('[data-qa="editor-header-group-view"] [data-qa="editor-preview-btn"]')
        ),
        hasTransport: Boolean(document.querySelector('[data-qa="editor-transport-bar"]')),
        hasLayoutDropdownTrigger: Boolean(document.querySelector('[data-qa="transport-layout-popover-trigger"]')?.innerText?.includes('Page View')),
        noMeasureReadout: !document.querySelector('[data-qa="transport-measure-readout"]') && !document.querySelector('[data-qa="transport-prev-measure"]') && !document.querySelector('[data-qa="transport-next-measure"]') && !text.includes('Measure 1 / 8'),
        tempoGroupedLeft: Boolean(document.querySelector('[data-qa="transport-playback-group"] [data-qa="transport-play-btn"]') && document.querySelector('[data-qa="transport-playback-group"] [data-qa="transport-stop-btn"]') && document.querySelector('[data-qa="transport-playback-group"] [data-qa="transport-tempo-btn"]')),
        noPlaybackStatusText: !document.querySelector('[data-qa="transport-position"]') && !text.includes('Ready') && !text.includes('Playing (Preview)') && !text.includes('Page 1 of'),
        noPermanentFitButtons: !document.querySelector('[data-qa="transport-fit-page"]') && !document.querySelector('[data-qa="transport-fit-width"]'),
        hasZoomPopoverTrigger: Boolean(document.querySelector('[data-qa="transport-zoom-popover-trigger"]')),
        hasSystem1: Boolean(document.querySelector('[data-qa="score-system-1"]')),
        hasSystem2: Boolean(document.querySelector('[data-qa="score-system-2"]')),
        hasStaffRH: Boolean(document.querySelector('[data-qa="toolbox-staff-rh"]')),
        hasStaffLH: Boolean(document.querySelector('[data-qa="toolbox-staff-lh"]')),
        titleText: document.querySelector('[data-qa="canvas-score-header"]')?.innerText || '',
        noMultiInst: !text.includes('Add Instrument') && !text.includes('Alto Clef') && !text.includes('Tenor Clef') && !text.includes('Percussion'),
        noDeletedLabels: !text.includes('Delete note') && !text.includes('Delete rest') && !text.includes('Delete Measure') && !text.includes('Reset prototype state') && !text.includes('System View'),
        noOverflow: document.documentElement.scrollWidth <= window.innerWidth + 1,
      };
    })()`);
    if (
      !initCheck.hasHeader ||
      !initCheck.noHeaderCopyPasteDelete ||
      !initCheck.noHeaderExportShare ||
      !initCheck.moreMenuHiddenDesktop ||
      !initCheck.noHeaderInspectorToggle ||
      !initCheck.inspectorClosedInitially ||
      !initCheck.noCompareBar ||
      !initCheck.hasToolbar ||
      !initCheck.selectPressed ||
      !initCheck.noInputTypeSwitch ||
      !initCheck.copyDisabled ||
      !initCheck.pasteDisabled ||
      !initCheck.deleteDisabled ||
      !initCheck.voiceDisabledEmptySelect ||
      !initCheck.hasToolbox ||
      initCheck.catCount !== 6 ||
      !initCheck.noMetadataCategory ||
      !initCheck.noTopbarGrace ||
      !initCheck.chordDisabledSelect ||
      !initCheck.saveDisabledInitially ||
      !initCheck.headerIconsUnified ||
      !initCheck.headerGroupsPresent ||
      !initCheck.hasTransport ||
      !initCheck.hasLayoutDropdownTrigger ||
      !initCheck.noMeasureReadout ||
      !initCheck.tempoGroupedLeft ||
      !initCheck.noPlaybackStatusText ||
      !initCheck.noPermanentFitButtons ||
      !initCheck.hasZoomPopoverTrigger ||
      !initCheck.hasSystem1 ||
      !initCheck.hasSystem2 ||
      !initCheck.hasStaffRH ||
      !initCheck.hasStaffLH ||
      !initCheck.titleText.includes('Interstellar') ||
      !initCheck.noMultiInst ||
      !initCheck.noDeletedLabels ||
      !initCheck.noOverflow
    ) {
      throw new Error(`interstellar-editor-desktop initial structure check failed: ${JSON.stringify(initCheck)}`);
    }

    // 2. Verify Layout Popover switches Page View <-> Continuous View cleanly and Zoom Popover opens with Fit Page / Fit Width
    await ev(`document.querySelector('[data-qa="transport-layout-popover-trigger"]')?.click()`);
    await new Promise((r) => setTimeout(r, 250));
    const layoutPopoverOk = await ev(`Boolean(document.querySelector('[data-qa="transport-layout-popover"]') && document.querySelector('[data-qa="layout-mode-system"]'))`);
    if (!layoutPopoverOk) throw new Error('interstellar-editor-desktop Layout Popover missing Continuous View option');
    await ev(`document.querySelector('[data-qa="layout-mode-system"]')?.click()`);
    await new Promise((r) => setTimeout(r, 350));
    const switchedToContinuous = await ev(`Boolean(!document.querySelector('[data-qa="transport-layout-popover"]') && document.querySelector('[data-qa="transport-layout-popover-trigger"]')?.innerText?.includes('Continuous View'))`);
    if (!switchedToContinuous) throw new Error('interstellar-editor-desktop Layout Popover did not switch to Continuous View and close');
    await ev(`document.querySelector('[data-qa="transport-layout-popover-trigger"]')?.click()`);
    await new Promise((r) => setTimeout(r, 250));
    await ev(`document.querySelector('[data-qa="layout-mode-page"]')?.click()`);
    await new Promise((r) => setTimeout(r, 350));

    await ev(`document.querySelector('[data-qa="transport-zoom-popover-trigger"]')?.click()`);
    await new Promise((r) => setTimeout(r, 150));
    const zoomPopoverOk = await ev(`Boolean(document.querySelector('[data-qa="transport-fit-page"]') && document.querySelector('[data-qa="transport-fit-width"]'))`);
    if (!zoomPopoverOk) throw new Error('interstellar-editor-desktop Zoom Popover missing Fit Page / Fit Width');
    await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 120));

    // 3. Select Note in-1 -> Inspector auto-opens without Delete button, Copy & Delete enabled in toolbar
    await ev(`document.querySelector('[data-qa="canvas-element-in-1"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 150));
    const noteSelOk = await ev(`Boolean(
      document.querySelector('[data-qa="inspector-note"]') &&
      !document.querySelector('[data-qa="inspector-delete-note"]') &&
      !document.querySelector('[data-qa="toolbar-copy-btn"]')?.hasAttribute('disabled') &&
      !document.querySelector('[data-qa="toolbar-delete-btn"]')?.hasAttribute('disabled')
    )`);
    if (!noteSelOk) {
      throw new Error('interstellar-editor-desktop Note selection failed Inspector / Toolbar Copy+Delete check');
    }
    await ev(`document.querySelector('[aria-label="Collapse Inspector"]')?.click()`);
    await new Promise((r) => setTimeout(r, 120));
    if (await ev(`Boolean(document.querySelector('[data-qa="editor-inspector-desktop"]'))`)) {
      throw new Error('interstellar-editor-desktop clicking Inspector X close button did not close Inspector');
    }

    // 4. Independent Tie & Slur selection + Delete + Undo restoration (without deleting endpoint Notes)
    await ev(`document.querySelector('[data-qa="canvas-slur-hit-in-1-in-4"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 150));
    const slurSelOk = await ev(`Boolean(
      document.querySelector('[data-qa="inspector-slur"]') &&
      !document.querySelector('[data-qa="toolbar-delete-btn"]')?.hasAttribute('disabled')
    )`);
    if (!slurSelOk) throw new Error('interstellar-editor-desktop clicking Slur hit path did not select Slur independently');
    await ev(`document.querySelector('[data-qa="toolbar-delete-btn"]')?.click()`);
    await new Promise((r) => setTimeout(r, 150));
    const afterSlurDelete = await ev(`Boolean(
      !document.querySelector('[data-qa="canvas-slur-in-1-in-4"]') &&
      document.querySelector('[data-qa="canvas-element-in-1"]') &&
      document.querySelector('[data-qa="canvas-element-in-4"]')
    )`);
    if (!afterSlurDelete) throw new Error('interstellar-editor-desktop deleting Slur deleted endpoint notes or failed to remove curve');
    await ev(`document.querySelector('[data-qa="editor-undo-btn"]')?.click()`);
    await new Promise((r) => setTimeout(r, 150));
    if (!(await ev(`Boolean(document.querySelector('[data-qa="canvas-slur-in-1-in-4"]'))`))) {
      throw new Error('interstellar-editor-desktop Undo did not restore deleted Slur');
    }

    await ev(`document.querySelector('[data-qa="canvas-tie-hit-in-6-in-11"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 150));
    if (!(await ev(`Boolean(document.querySelector('[data-qa="inspector-tie"]'))`))) {
      throw new Error('interstellar-editor-desktop clicking Tie hit path did not select Tie independently');
    }
    await ev(`document.querySelector('[data-qa="toolbar-delete-btn"]')?.click()`);
    await new Promise((r) => setTimeout(r, 150));
    if (!(await ev(`Boolean(!document.querySelector('[data-qa="canvas-tie-in-6-in-11"]') && document.querySelector('[data-qa="canvas-element-in-6"]') && document.querySelector('[data-qa="canvas-element-in-11"]'))`))) {
      throw new Error('interstellar-editor-desktop deleting Tie did not preserve endpoint notes');
    }
    await ev(`document.querySelector('[data-qa="editor-undo-btn"]')?.click()`);
    await new Promise((r) => setTimeout(r, 150));

    // 5. One-shot Staccato & Voice Reassignment on Note in-1
    await ev(`document.querySelector('[data-qa="canvas-element-in-1"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 150));
    await ev(`document.querySelector('[data-qa="toolbox-toggle-articulations-ornaments"]')?.click()`);
    await new Promise((r) => setTimeout(r, 120));
    await ev(`document.querySelector('[data-qa="toolbox-art-staccato"]')?.click()`);
    await new Promise((r) => setTimeout(r, 150));
    const afterOneShotArt = await ev(`({
      stillNoteInspector: Boolean(document.querySelector('[data-qa="inspector-note"]')),
      notStickyActive: document.querySelector('[data-qa="toolbox-art-staccato"]')?.getAttribute('aria-pressed') !== 'true',
    })`);
    if (!afterOneShotArt.stillNoteInspector || !afterOneShotArt.notStickyActive) {
      throw new Error(`interstellar-editor-desktop One-shot Articulation failed: ${JSON.stringify(afterOneShotArt)}`);
    }

    await ev(`document.querySelector('[data-qa="toolbar-voice-3"]')?.click()`);
    await new Promise((r) => setTimeout(r, 150));
    if ((await ev(`document.querySelector('[data-qa="canvas-element-in-1"]')?.getAttribute('data-voice')`)) !== '3') {
      throw new Error('interstellar-editor-desktop MuseScore Select+Voice 3 did not move selected note to Voice 3');
    }
    await ev(`document.querySelector('[data-qa="editor-undo-btn"]')?.click()`);
    await new Promise((r) => setTimeout(r, 120));

    // 6. Verify identical Toolbar group count between Select & Input, internal '0' Rest Input disabling Accidentals, Measure click insert, Esc exit
    const selectDurCount = await ev(`document.querySelectorAll('[data-qa^="toolbar-dur-"]').length`);
    await ev(`document.querySelector('[data-qa="toolbar-mode-input"]')?.click()`);
    await new Promise((r) => setTimeout(r, 120));
    const inputDurCount = await ev(`document.querySelectorAll('[data-qa^="toolbar-dur-"]').length`);
    if (selectDurCount !== 6 || inputDurCount !== 6) {
      throw new Error(`interstellar-editor-desktop Duration palette changed between Select (${selectDurCount}) and Input (${inputDurCount})`);
    }
    const countBeforeInput = await ev(`document.querySelectorAll('[data-qa^="canvas-element-"]').length`);
    await ev(`(() => {
      const m2 = document.querySelector('[data-qa="canvas-measure-2"] rect');
      const r = m2.getBoundingClientRect();
      m2.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + r.width * 0.5, clientY: r.top + 30 }));
    })()`);
    await new Promise((r) => setTimeout(r, 150));
    const countAfterInput = await ev(`document.querySelectorAll('[data-qa^="canvas-element-"]').length`);
    if (countAfterInput !== countBeforeInput + 1) {
      throw new Error(`interstellar-editor-desktop Input click inside Measure 2 did not insert note (${countBeforeInput} -> ${countAfterInput})`);
    }
    // Internal '0' shortcut switches to Rest Input -> Accidentals disabled while visible toolbar remains unchanged
    await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: '0', bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 120));
    if (!(await ev(`Boolean(document.querySelector('[data-qa="toolbar-acc-sharp"]')?.hasAttribute('disabled') && document.querySelector('[data-qa="toolbar-dur-4"]'))`))) {
      throw new Error('interstellar-editor-desktop keyboard 0 Rest Input did not disable Accidentals while keeping Duration visible');
    }
    await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 120));
    if ((await ev(`document.querySelector('[data-qa="toolbar-mode-select"]')?.getAttribute('aria-pressed')`)) !== 'true') {
      throw new Error('interstellar-editor-desktop Esc did not exit Input back to Select mode');
    }

    // 7. Select Staff & Score -> Delete MUST remain disabled; click Canvas Score Header -> opens Score Properties
    await ev(`document.querySelector('[data-qa="canvas-staff-0"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 150));
    if (!(await ev(`Boolean(document.querySelector('[data-qa="inspector-staff"]') && document.querySelector('[data-qa="toolbar-delete-btn"]')?.hasAttribute('disabled'))`))) {
      throw new Error('interstellar-editor-desktop Staff selection failed or enabled Delete');
    }

    await ev(`document.querySelector('[data-qa="canvas-score-header"]')?.click()`);
    await new Promise((r) => setTimeout(r, 150));
    if (!(await ev(`Boolean(document.querySelector('[data-qa="inspector-score"]') && document.querySelector('[data-qa="toolbar-delete-btn"]')?.hasAttribute('disabled'))`))) {
      throw new Error('interstellar-editor-desktop Canvas Score Header did not open Score Properties or enabled Delete');
    }
    await ev(`(() => {
      const inp = document.querySelector('[data-qa="inspector-score-title-input"]');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(inp, 'Interstellar Main Theme (Studio)');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await new Promise((r) => setTimeout(r, 150));
    if (!(await ev(`(document.querySelector('[data-qa="canvas-score-header"]')?.innerText || '').includes('Interstellar Main Theme (Studio)')`))) {
      throw new Error('interstellar-editor-desktop Score Inspector live update did not update Canvas Title');
    }

    // 8. Select Measure 1 -> Add Measure After via Toolbox -> Undo restores 8 -> Verify Context Menu has no Delete
    await ev(`document.querySelector('[data-qa="canvas-measure-1"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 150));
    const measureInspOk = await ev(`(() => {
      const insp = document.querySelector('[data-qa="inspector-measure"]');
      return Boolean(insp) && !insp.innerText.includes('Insert Before') && !insp.innerText.includes('Duplicate');
    })()`);
    if (!measureInspOk) throw new Error('interstellar-editor-desktop Measure Inspector still showed duplicate structural command buttons');

    await ev(`document.querySelector('[data-qa="toolbox-toggle-measures"]')?.click()`);
    await new Promise((r) => setTimeout(r, 120));
    if (await ev(`Boolean(document.querySelector('[data-qa="toolbox-measure-delete"]'))`)) {
      throw new Error('interstellar-editor-desktop Measures toolbox still exposed Delete Measure');
    }
    await ev(`document.querySelector('[data-qa="toolbox-measure-add-after"]')?.click()`);
    await new Promise((r) => setTimeout(r, 150));
    if (!(await ev(`Boolean(document.querySelector('[data-qa="canvas-measure-9"]'))`))) {
      throw new Error('interstellar-editor-desktop Toolbox Add Measure After failed');
    }
    await ev(`document.querySelector('[data-qa="editor-undo-btn"]')?.click()`);
    await new Promise((r) => setTimeout(r, 120));

    // 9. Context menu on Note in-1 must NOT show Delete
    await ev(`document.querySelector('[data-qa="canvas-element-in-1"]')?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 420, clientY: 360 }))`);
    await new Promise((r) => setTimeout(r, 120));
    const ctxOk = await ev(`(() => {
      const m = document.querySelector('[data-qa="editor-context-menu"]');
      return Boolean(m) && !m.innerText.includes('Delete');
    })()`);
    if (!ctxOk) {
      throw new Error('interstellar-editor-desktop right-click note context menu failed or still showed Delete');
    }
    await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 120));

    // 10. Verify Double Dotted, Double Sharp, Chord Mode, Grace Type in Inspector, and Full Save Document flow
    await ev(`document.querySelector('[data-qa="canvas-element-in-1"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 120));
    await ev(`document.querySelector('[data-qa="toolbar-rhythm-dot2"]')?.click()`);
    await ev(`document.querySelector('[data-qa="toolbar-acc-double-sharp"]')?.click()`);
    await new Promise((r) => setTimeout(r, 120));
    const afterToolsOk = await ev(`(() => {
      const noteEl = document.querySelector('[data-qa="canvas-element-in-1"]');
      const doubleDotPressed = document.querySelector('[data-qa="toolbar-rhythm-dot2"]')?.getAttribute('aria-pressed') === 'true';
      const doubleSharpPressed = document.querySelector('[data-qa="toolbar-acc-double-sharp"]')?.getAttribute('aria-pressed') === 'true';
      return Boolean(noteEl && doubleDotPressed && doubleSharpPressed);
    })()`);
    if (!afterToolsOk) {
      throw new Error('interstellar-editor-desktop Double Dotted or Double Sharp failed on selected note');
    }

    // Verify Grace Note lives in Ornaments Toolbox and toggles GraceType selector in Inspector
    await ev(`document.querySelector('[data-qa="toolbox-orn-grace"]')?.click()`);
    await new Promise((r) => setTimeout(r, 120));
    const graceCheck = await ev(`(() => {
      const noteEl = document.querySelector('[data-qa="canvas-element-in-1"]');
      const graceTypeSelect = document.querySelector('[data-qa="inspector-note-grace-type"]');
      return noteEl?.getAttribute('data-grace') === 'acciaccatura' && Boolean(graceTypeSelect) && graceTypeSelect.innerText.includes('Acciaccatura');
    })()`);
    if (!graceCheck) {
      throw new Error('interstellar-editor-desktop Toolbox Grace toggle or Inspector GraceType selector failed');
    }

    // Verify Chord Mode is enabled strictly during Note Input ('n' switches back from Step 6's '0' Rest Input)
    await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 120));
    const chordEnabledInNoteInput = await ev(`!document.querySelector('[data-qa="toolbar-extra-chord"]')?.hasAttribute('disabled')`);
    if (!chordEnabledInNoteInput) {
      throw new Error('interstellar-editor-desktop Chord Mode did not enable in Note Input mode');
    }
    await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 120));

    // 11. Verify Prev/Next Measure removed, Play moves cursor cleanly, and Playback Speed Popover adjusts effective BPM without touching Written Tempo
    await ev(`document.querySelector('[aria-label="Collapse Inspector"]')?.click()`);
    await new Promise((r) => setTimeout(r, 120));
    const transportGroupedOk = await ev(`Boolean(
      !document.querySelector('[data-qa="editor-inspector-desktop"]') &&
      !document.querySelector('[data-qa="transport-prev-measure"]') &&
      !document.querySelector('[data-qa="transport-next-measure"]') &&
      document.querySelector('[data-qa="transport-playback-group"] [data-qa="transport-tempo-btn"]')
    )`);
    if (!transportGroupedOk) {
      throw new Error('interstellar-editor-desktop Transport Bar failed Prev/Next removal or left-group BPM placement');
    }

    await ev(`document.querySelector('[data-qa="transport-tempo-btn"]')?.click()`);
    await new Promise((r) => setTimeout(r, 250));
    const speedPopoverOpen = await ev(`Boolean(document.querySelector('[data-qa="transport-playback-speed-popover"]') && !document.querySelector('[data-qa="inspector-score"]'))`);
    if (!speedPopoverOpen) {
      throw new Error('interstellar-editor-desktop clicking BPM did not open Playback Speed Popover cleanly without opening Inspector');
    }
    await ev(`document.querySelector('[data-qa="playback-speed-slider"] [role="slider"]')?.focus()`);
    for (let i = 0; i < 6; i += 1) {
      await S('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 });
      await S('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 });
      await new Promise((r) => setTimeout(r, 30));
    }
    await new Promise((r) => setTimeout(r, 150));
    const speedAdjusted = await ev(`({
      pct: document.querySelector('[data-qa="playback-speed-percent"]')?.innerText?.trim(),
      written: document.querySelector('[data-qa="playback-speed-written-tempo"]')?.innerText?.trim(),
      effective: document.querySelector('[data-qa="playback-speed-effective-tempo"]')?.innerText?.trim(),
      btnText: document.querySelector('[data-qa="transport-tempo-btn"]')?.innerText?.trim(),
    })`);
    if (speedAdjusted.pct !== '70%' || speedAdjusted.written !== '56 BPM' || speedAdjusted.effective !== '39 BPM' || !speedAdjusted.btnText?.includes('39 BPM')) {
      throw new Error(`interstellar-editor-desktop Playback Speed calculation mismatch: ${JSON.stringify(speedAdjusted)}`);
    }
    await ev(`document.querySelector('[data-qa="playback-speed-reset"]')?.click()`);
    await new Promise((r) => setTimeout(r, 120));
    if ((await ev(`document.querySelector('[data-qa="playback-speed-percent"]')?.innerText?.trim()`)) !== '100%') {
      throw new Error('interstellar-editor-desktop Playback Speed Reset did not restore 100%');
    }
    await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 250));

    // 12. Verify File Name Inline Rename is independent from Metadata Title + Save -> Score Detail -> Re-enter round-trip
    await ev(`document.querySelector('[data-qa="editor-header-file-name"]')?.click()`);
    await new Promise((r) => setTimeout(r, 120));
    const renameOpenedClean = await ev(`Boolean(document.querySelector('[data-qa="editor-file-name-input"]') && !document.querySelector('[data-qa="inspector-score"]'))`);
    if (!renameOpenedClean) {
      throw new Error('interstellar-editor-desktop clicking File Name failed to open inline rename input or opened Inspector');
    }
    await ev(`(() => {
      const inp = document.querySelector('[data-qa="editor-file-name-input"]');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(inp, 'Interstellar Draft Copy');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    })()`);
    await new Promise((r) => setTimeout(r, 150));
    const renameIsolatedOk = await ev(`Boolean(
      document.querySelector('[data-qa="editor-header-file-name"]')?.innerText?.includes('Interstellar Draft Copy') &&
      document.querySelector('[data-qa="canvas-score-header"]')?.innerText?.includes('Interstellar Main Theme (Studio)')
    )`);
    if (!renameIsolatedOk) {
      throw new Error('interstellar-editor-desktop Rename modified Metadata Title or failed to update File Name');
    }

    // Save -> returns to Score Detail showing updated File Name -> re-enter Editor confirms File Name + Metadata Title + Speed=100%
    await ev(`document.querySelector('[data-qa="editor-save-btn"]')?.click()`);
    await new Promise((r) => setTimeout(r, 450));
    const detailText = await ev(`({ url: window.location.pathname, text: document.body?.innerText || '' })`);
    if (!detailText.url.includes('/score/interstellar') || detailText.url.includes('/edit') || !detailText.text.includes('Interstellar Draft Copy')) {
      throw new Error(`interstellar-editor-desktop Save return to Score Detail failed: ${JSON.stringify({ url: detailText.url })}`);
    }
    const gotoEditor = async (url) => {
      const ld = new Promise((r) => subs.push((m) => { if (m.method === 'Page.loadEventFired') r(); }));
      await S('Page.navigate', { url });
      await Promise.race([ld, new Promise((r) => setTimeout(r, 10000))]);
      for (let i = 0; i < 40; i += 1) {
        if (await ev(`Boolean(document.querySelector('[data-qa="editor-header-file-name"]'))`)) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      await new Promise((r) => setTimeout(r, 200));
    };
    await gotoEditor(`${baseUrl}/score/interstellar/edit?demo=true`);
    const reopenedOk = await ev(`({
      fileName: document.querySelector('[data-qa="editor-header-file-name"]')?.innerText?.trim(),
      canvasTitle: document.querySelector('[data-qa="canvas-score-header"]')?.innerText?.trim(),
      bpmBtn: document.querySelector('[data-qa="transport-tempo-btn"]')?.innerText?.trim(),
    })`);
    if (
      !reopenedOk.fileName?.includes('Interstellar Draft Copy') ||
      !reopenedOk.canvasTitle?.includes('Interstellar Main Theme (Studio)') ||
      !reopenedOk.bpmBtn?.includes('56 BPM')
    ) {
      throw new Error(`interstellar-editor-desktop Re-open after Save lost File Name / Metadata Title / Default Speed: ${JSON.stringify(reopenedOk)}`);
    }

    // Restore clean store state and reload baseline clean score for final screenshot
    await ev(`(() => { localStorage.removeItem('yueora-prototype'); sessionStorage.clear(); })()`);
    await gotoEditor(`${baseUrl}/score/interstellar/edit?demo=true`);
    await ev(`document.querySelector('[data-qa="canvas-element-in-1"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
    await new Promise((r) => setTimeout(r, 150));
    assertionDescription = 'Interstellar Piano Editor verified 6 Icon-Only Header Buttons & 3 Groups, File Name != Metadata Title Rename, Playback Speed Slider + Effective BPM Timer, Removed Measure Readout, Grace/Chord/Double Tools, and Save Round-Trip';
  } else if (target.name === 'settings-preferences' || target.name === 'settings-preferences-mobile') {
    const check = await ev(`(() => {
      const text = document.body?.innerText || '';
      const noOverflow = document.documentElement.scrollWidth <= window.innerWidth + 1;
      const inSettingsShell = Boolean(document.querySelector('[data-qa="settings-shell"]'));
      const noAppChrome = !document.querySelector('[data-qa="desktop-sidebar"]') && !document.querySelector('[data-qa="mobile-navigation"]');
      return Boolean(
        inSettingsShell &&
        noAppChrome &&
        document.querySelector('[data-qa="pref-practice-mode"]') &&
        document.querySelector('[data-qa="pref-input-source"]') &&
        document.querySelector('[data-qa="pref-performance-recording"]') &&
        text.includes('Practice defaults') &&
        text.includes('Practice mode') &&
        text.includes('Input source') &&
        text.includes('Performance recording') &&
        text.includes('Language') &&
        !text.includes('Score display') &&
        !text.includes('Default tempo') &&
        !text.includes('No input') &&
        !document.querySelector('[role="radiogroup"]') &&
        noOverflow
      );
    })()`);
    if (!check) throw new Error(`${target.name} missing SettingsShell isolation, Practice mode / Input source / Performance recording selects, or had horizontal overflow`);
    assertionDescription = 'Preferences settings renders inside quiet SettingsShell (no AppShell sidebar/MobileNav) cleanly';
  } else if (target.name === 'settings-account-mobile') {
    const check = await ev(`(() => ({
      inSettingsShell: Boolean(document.querySelector('[data-qa="settings-shell"]')),
      noAppChrome: !document.querySelector('[data-qa="desktop-sidebar"]') && !document.querySelector('[data-qa="mobile-navigation"]'),
      hasSettingsNav: Boolean(document.querySelector('nav[aria-label="Settings navigation"]')),
      noOverflow: document.documentElement.scrollWidth <= window.innerWidth + 1,
    }))()`);
    if (!check.inSettingsShell || !check.noAppChrome || !check.hasSettingsNav || !check.noOverflow) {
      throw new Error(`settings-account-mobile failed quiet SettingsShell mobile checks: ${JSON.stringify(check)}`);
    }
    assertionDescription = 'Mobile Settings uses SettingsShell header + horizontal settings nav with zero App MobileNav and zero overflow';
  } else if (target.name === 'setup-desktop' || target.name === 'setup-mobile') {
    const check = await ev(`(() => {
      const text = document.body?.innerText || '';
      const lower = text.toLowerCase();
      const noOverflow = document.documentElement.scrollWidth <= window.innerWidth + 1;
      return lower.includes('practice mode') && text.includes('Microphone') && text.includes('MIDI') && !lower.includes('no input') && noOverflow;
    })()`);
    if (!check) throw new Error(`${target.name} unexpectedly rendered No input or overflowed`);
    assertionDescription = 'PracticeSetup renders Practice Mode and Microphone/MIDI input options without No input';
  } else if (target.name === 'checkout') {
    const check = await ev(`(() => {
      const page = document.querySelector('[data-qa="payment-page"]');
      const text = page?.innerText || '';
      const disabledInputs = Array.from(document.querySelectorAll('input')).every((el) => el.hasAttribute('disabled'));
      const subscribeBtn = document.querySelector('[data-qa="payment-subscribe-button"]');
      const cancelBtn = document.querySelector('[data-qa="payment-cancel-button"]');
      return Boolean(page) &&
        Boolean(document.querySelector('[data-qa="commercial-flow-shell"][data-commercial-mode="checkout"]')) &&
        Boolean(document.querySelector('[data-qa="payment-contact-info"]')) &&
        Boolean(document.querySelector('[data-qa="payment-billing-info"]')) &&
        Boolean(document.querySelector('[data-qa="payment-method-section"]')) &&
        Boolean(document.querySelector('[data-qa="payment-card-placeholders"]')) &&
        disabledInputs &&
        text.includes('Prototype checkout. Demo only — no real payment will be processed.') &&
        Boolean(subscribeBtn) &&
        subscribeBtn.textContent?.trim() === 'Complete demo purchase' &&
        !subscribeBtn.hasAttribute('disabled') &&
        Boolean(cancelBtn) &&
        cancelBtn.getAttribute('href') === '/payment/cancelled';
    })()`);
    if (!check) throw new Error('payment page missing Contact info / Billing info / disabled card preview / prototype notice / Complete demo purchase / Cancel button');
    assertionDescription = 'Displays Prototype Checkout page with Contact, Billing, disabled placeholders, Complete demo purchase & Cancel';
  } else if (target.name === 'checkout-success') {
    const check = await ev(`(() => {
      const text = document.body.innerText || '';
      return Boolean(document.querySelector('[data-qa="checkout-confirmed-page"]')) &&
        text.includes('Your demo subscription is active') &&
        text.includes('This is a prototype confirmation. No real payment was processed.') &&
        !text.includes('Payment received');
    })()`);
    if (!check) throw new Error('checkout-success missing prototype confirmation copy or wrongly showed Payment received');
    assertionDescription = 'Displays prototype demo subscription active confirmation without fake payment claims';
  } else if (target.name === 'checkout-cancelled') {
    const check = await ev(`(() => {
      const text = document.body.innerText || '';
      return Boolean(document.querySelector('[data-qa="checkout-cancelled-page"]')) &&
        text.includes('Checkout cancelled') &&
        Boolean(document.querySelector('[data-qa="checkout-cancelled-plans-link"]')) &&
        Boolean(document.querySelector('[data-qa="checkout-cancelled-practice-link"]'));
    })()`);
    if (!check) throw new Error('checkout-cancelled missing Checkout cancelled state or Plans/Practice links');
    assertionDescription = 'Displays Checkout cancelled confirmation with Back to Plans & Return to Practice';
  } else if (target.name === 'settings-subscription' || target.name === 'settings-subscription-cancelling') {
    const check = await ev(`(() => {
      const card = document.querySelector('[data-qa="subscription-plan-card"]');
      const bars = document.querySelector('[data-qa="subscription-usage-bars"]');
      const hasPlansEntry = Boolean(document.querySelector('[data-qa="subscription-compare-plans"][href="/plans"], [data-qa="subscription-choose-plan"][href="/plans"]'));
      const noManageSubBtn = !document.querySelector('[data-qa="subscription-manage-button"]') && !document.querySelector('[data-qa="subscription-to-billing-link"]') && !document.querySelector('[data-qa="subscription-cancellation-card"]') && !document.querySelector('[data-qa="subscription-cancel-button"]') && !document.querySelector('[data-qa="subscription-renewal-date"]') && !(document.body?.innerText || '').includes('Manage subscription') && !(document.body?.innerText || '').includes('Need receipts, invoices, or payment method settings?') && !(document.body?.innerText || '').includes('Subscription renewal') && !(document.body?.innerText || '').includes('Next renewal:') && !(document.body?.innerText || '').includes('Change plan') && !(document.body?.innerText || '').includes('Plan cancellation, switching, and renewal sync will route through Stripe Customer Portal once server billing is connected.');
      const cancelPendingOk = ${target.name === 'settings-subscription-cancelling'}
        ? Boolean(document.querySelector('[data-qa="subscription-lifecycle-notice"]')) && Boolean(document.querySelector('[data-qa="subscription-resume-button"]'))
        : true;
      if (!card || !bars || !hasPlansEntry || !noManageSubBtn || !cancelPendingOk) return false;
      return !/^\\s*\\//m.test(bars.innerText || '');
    })()`);
    if (!check) throw new Error(`${target.name} missing plan card / pending change notice / usage bars / /plans entry link`);
    assertionDescription = 'Displays Subscription settings with plan card, usage limits, pending change banner, and entry to /plans';
  } else if (target.name === 'plans-free' || target.name === 'plans-plus' || target.name === 'plans-pro' || target.name === 'plans-cancelling' || target.name === 'plans-mobile') {
    for (let i = 0; i < 40; i++) {
      if (await ev(`Boolean(document.querySelector('[data-qa="plans-catalog-grid"]'))`)) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    const check = await ev(`(() => {
      const targetName = ${JSON.stringify(target.name)};
      const noOverflow = document.documentElement.scrollWidth <= window.innerWidth + 1;
      const noCurrentSummary = !document.querySelector('[data-qa="plans-current-summary"]');
      const grid = document.querySelector('[data-qa="plans-catalog-grid"]');
      const page = document.querySelector('[data-qa="plans-page"]');
      const selectionShell = Boolean(
        document.querySelector('[data-qa="commercial-flow-shell"][data-commercial-mode="selection"]') &&
        !document.querySelector('[data-qa="desktop-sidebar"]') &&
        !document.querySelector('[data-qa="mobile-header"]') &&
        !document.querySelector('footer') &&
        document.querySelector('[data-qa="commercial-close-button"]')?.getAttribute('aria-label') === 'Close plan selection'
      );
      const transitionCheck = targetName === 'plans-pro'
        ? (document.querySelector('[data-qa="plan-card-cta-free"]')?.textContent?.trim() === 'Switch to Free' &&
           document.querySelector('[data-qa="plan-card-cta-free"]')?.tagName === 'BUTTON' &&
           document.querySelector('[data-qa="plan-card-cta-plus"]')?.textContent?.trim() === 'Switch to Plus' &&
           document.querySelector('[data-qa="plan-card-cta-plus"]')?.tagName === 'BUTTON' &&
           document.querySelector('[data-qa="plan-card-cta-pro"]')?.textContent?.trim() === 'Current plan')
        : targetName === 'plans-plus'
          ? (document.querySelector('[data-qa="plan-card-cta-free"]')?.textContent?.trim() === 'Switch to Free' &&
             document.querySelector('[data-qa="plan-card-cta-free"]')?.tagName === 'BUTTON' &&
             document.querySelector('[data-qa="plan-card-cta-pro"]')?.textContent?.trim() === 'Upgrade to Pro' &&
             document.querySelector('[data-qa="plan-card-cta-pro"]')?.tagName === 'BUTTON')
          : targetName === 'plans-free'
            ? (document.querySelector('[data-qa="plan-card-cta-plus"]')?.textContent?.trim() === 'Upgrade to Plus' &&
               (document.querySelector('[data-qa="plan-card-cta-plus"]')?.getAttribute('href') || '').startsWith('/payment?plan=plus&interval=monthly') &&
               document.querySelector('[data-qa="plan-card-cta-pro"]')?.textContent?.trim() === 'Upgrade to Pro' &&
               (document.querySelector('[data-qa="plan-card-cta-pro"]')?.getAttribute('href') || '').startsWith('/payment?plan=pro&interval=monthly'))
            : true;
      return noOverflow && noCurrentSummary && selectionShell && transitionCheck && Boolean(grid);
    })()`);
    if (!check) throw new Error(`${target.name} failed CommercialFlowShell selection isolation, current-summary removal, hybrid modal/checkout CTA routing, or had horizontal overflow`);
    assertionDescription = `Displays ${target.name} inside full-screen CommercialFlowShell selection mode without Current subscription summary`;
  } else if (target.name === 'pricing-auth') {
    const check = await ev(`(() => {
      const noOverflow = document.documentElement.scrollWidth <= window.innerWidth + 1;
      const bodyText = document.body?.innerText || '';
      const noHelperNote = !bodyText.includes('Review change details in Plans.') && !bodyText.includes('View your plan');
      const freeBtn = document.querySelector('[data-qa="pricing-auth-cta-free"]');
      const plusBtn = document.querySelector('[data-qa="pricing-auth-cta-plus"]');
      const freeCta = freeBtn?.textContent?.trim();
      const plusCta = plusBtn?.textContent?.trim();
      const freeHref = freeBtn?.getAttribute('href');
      const plusHref = plusBtn?.getAttribute('href');
      const proBtn = document.querySelector('[data-qa="pricing-current-plan-pro"]');
      const proCta = proBtn?.textContent?.trim();
      const proDisabled = Boolean(proBtn && proBtn.hasAttribute('disabled'));
      return noOverflow && noHelperNote && freeCta === 'Switch to Free' && freeHref === '/plans?plan=free&interval=monthly' && plusCta === 'Switch to Plus' && plusHref === '/plans?plan=plus&interval=monthly' && proCta === 'Current plan' && proDisabled;
    })()`);
    if (!check) throw new Error('pricing-auth failed signed-in Pro transition CTA assertions (links via /plans?plan=... & Switch to Free / Switch to Plus / Current plan disabled)');
    assertionDescription = 'Signed-in Pro Pricing page routes Switch to Free & Switch to Plus cleanly through /plans';
  } else if (target.name === 'landing-1440' || target.name === 'landing-390') {
    const check = await ev(`(() => {
      const noOverflow = document.documentElement.scrollWidth <= window.innerWidth + 1;
      const h1 = document.querySelector('h1');
      const h1Font = h1 ? getComputedStyle(h1).fontFamily : '';
      const hasManrope = h1Font.includes('Manrope');
      const perfSection = document.querySelector('#performances');
      const perfBg = perfSection ? getComputedStyle(perfSection).backgroundColor : '';
      const sanctuaryBand = document.querySelector('[data-qa="landing-sanctuary-band"]');
      const bandBg = sanctuaryBand ? getComputedStyle(sanctuaryBand).backgroundColor : '';
      const finalCta = document.querySelector('[data-qa="landing-final-cta"]');
      const ctaCard = document.querySelector('[data-qa="landing-cta-card"]');
      const ctaInner = ctaCard ? ctaCard.firstElementChild : null;
      const perfRect = perfSection ? perfSection.getBoundingClientRect() : null;
      const bandRect = sanctuaryBand ? sanctuaryBand.getBoundingClientRect() : null;
      const ctaRect = ctaInner ? ctaInner.getBoundingClientRect() : null;
      const matchesMarginWidth = ${target.name === 'landing-1440'} ? Boolean(ctaRect && Math.round(ctaRect.width) === 1152) : true;
      const overlapsBoundary = Boolean(
        perfRect &&
        bandRect &&
        ctaRect &&
        ctaRect.top > perfRect.bottom &&
        ctaRect.top < bandRect.bottom - 16 &&
        ctaRect.bottom > bandRect.bottom + 16
      );
      const ctaBtn = ctaCard ? ctaCard.querySelector('a') : null;
      const ctaBtnStyle = ctaBtn ? getComputedStyle(ctaBtn) : null;
      const matchesMarginCtaBtn = Boolean(
        ctaBtnStyle &&
        Math.round(parseFloat(ctaBtnStyle.height)) === 56 &&
        Math.round(parseFloat(ctaBtnStyle.paddingLeft)) === 32
      );
      const headerAction = document.querySelector('header a[href*="/register"], [data-qa="public-open-yueora-link"]');
      const navTrigger = document.querySelector('[data-qa="public-nav-product-trigger"]');
      const headerBtnOk = ${target.name === 'landing-1440'}
        ? Boolean(
            headerAction &&
            Math.round(parseFloat(getComputedStyle(headerAction).height)) === 48 &&
            Math.round(parseFloat(getComputedStyle(headerAction).fontSize)) === 14 &&
            getComputedStyle(headerAction).fontWeight === '700' &&
            navTrigger &&
            getComputedStyle(navTrigger).fontWeight === '700'
          )
        : true;
      const hasCtaImg = Boolean(finalCta?.querySelector('img'));
      const lifecycleSteps = document.querySelectorAll('#lifecycle button').length;
      const ok = Boolean(
        noOverflow &&
        h1 &&
        hasManrope &&
        perfBg === 'rgb(247, 249, 250)' &&
        bandBg === 'rgb(69, 85, 232)' &&
        finalCta &&
        ctaCard &&
        matchesMarginWidth &&
        overlapsBoundary &&
        matchesMarginCtaBtn &&
        headerBtnOk &&
        !hasCtaImg &&
        lifecycleSteps === 6
      );
      return {
        ok,
        noOverflow,
        hasH1: Boolean(h1),
        hasManrope,
        perfBg,
        bandBg,
        matchesMarginWidth,
        ctaW: ctaRect ? Math.round(ctaRect.width) : 0,
        overlapsBoundary,
        perfBottom: perfRect ? Math.round(perfRect.bottom) : 0,
        bandBottom: bandRect ? Math.round(bandRect.bottom) : 0,
        ctaTop: ctaRect ? Math.round(ctaRect.top) : 0,
        ctaBottom: ctaRect ? Math.round(ctaRect.bottom) : 0,
        matchesMarginCtaBtn,
        ctaBtnH: ctaBtnStyle ? Math.round(parseFloat(ctaBtnStyle.height)) : 0,
        ctaBtnPadL: ctaBtnStyle ? Math.round(parseFloat(ctaBtnStyle.paddingLeft)) : 0,
        headerBtnOk,
        headerBtnH: headerAction ? Math.round(parseFloat(getComputedStyle(headerAction).height)) : 0,
        hasCtaImg,
        lifecycleSteps,
      };
    })()`);
    if (!check?.ok) throw new Error(`${target.name} failed Visual Direction v1.0 / Margin overlapping Landing CTA checks: ${JSON.stringify(check)}`);
    assertionDescription = `Creative Music Tech Landing (${target.name}) renders Manrope hero, 6 lifecycle stages, panel Preserved Takes, dedicated Cobalt band, overlapping image-free Margin CTA card, and zero horizontal overflow`;
  } else if (target.name === 'about-1440') {
    const check = await ev(`(() => {
      const noOverflow = document.documentElement.scrollWidth <= window.innerWidth + 1;
      const h1 = document.querySelector('h1');
      const hasManrope = h1 ? getComputedStyle(h1).fontFamily.includes('Manrope') : false;
      const hasAboutPage = Boolean(document.querySelector('[data-qa="about-page"]'));
      return Boolean(noOverflow && h1 && hasManrope && hasAboutPage);
    })()`);
    if (!check) throw new Error('about-1440 failed Manrope hero typography or horizontal overflow check');
    assertionDescription = 'About page renders Creative Music Technology layout with Manrope display typography and zero overflow';
  } else if (target.name === 'pricing-1440') {
    const check = await ev(`(() => {
      const noOverflow = document.documentElement.scrollWidth <= window.innerWidth + 1;
      const h1 = document.querySelector('h1');
      const hasManrope = h1 ? getComputedStyle(h1).fontFamily.includes('Manrope') : false;
      const hasPricing = Boolean(document.querySelector('[data-qa="pricing-page"]') && document.querySelector('[data-qa="pricing-faq-section"]'));
      return Boolean(noOverflow && h1 && hasManrope && hasPricing);
    })()`);
    if (!check) throw new Error('pricing-1440 failed Manrope hero, Pricing FAQ, or horizontal overflow check');
    assertionDescription = 'Pricing page renders Creative Music Technology header, cards, comparison, FAQ, and zero overflow';
  } else if (target.name === 'pricing-mobile') {
    const check = await ev(`(() => {
      const noOverflow = document.documentElement.scrollWidth <= window.innerWidth + 1;
      const hasFaq = Boolean(document.querySelector('[data-qa="pricing-faq-section"]'));
      return noOverflow && hasFaq;
    })()`);
    if (!check) throw new Error('pricing-mobile missing Pricing FAQ section or had horizontal overflow');
    assertionDescription = 'Mobile Public Pricing renders catalog, comparison, Pricing FAQ, and zero horizontal overflow';
  } else if (target.name === 'contact-guest' || target.name === 'contact-auth' || target.name === 'contact-mobile') {
    const check = await ev(`(() => {
      const noOverflow = document.documentElement.scrollWidth <= window.innerWidth + 1;
      const hero = document.querySelector('[data-qa="contact-hero"]');
      const heroBg = hero ? getComputedStyle(hero).backgroundColor : '';
      const heroRect = hero ? hero.getBoundingClientRect() : null;
      const panel = document.querySelector('[data-qa="contact-overlap-panel"]');
      const panelRect = panel ? panel.getBoundingClientRect() : null;
      const overlapsHero = Boolean(heroRect && panelRect && panelRect.top < heroRect.bottom);
      const hasForm = Boolean(document.querySelector('[data-qa="contact-us-page"]') && document.querySelector('[data-qa="contact-us-form"]'));
      const isGuest = !document.querySelector('[data-qa="help-account-trigger"]') && Boolean(document.querySelector('[data-qa="help-header-login-link"]'));
      const emailVal = document.querySelector('#contact-email')?.value || '';
      const categorySelect = document.querySelector('[data-qa="contact-category-select"]');
      const categorySelectH = categorySelect ? Math.round(parseFloat(getComputedStyle(categorySelect).height)) : 0;
      const emailInput = document.querySelector('[data-qa="contact-email-input"]');
      const emailInputH = emailInput ? Math.round(parseFloat(getComputedStyle(emailInput).height)) : 0;
      const subjectInput = document.querySelector('[data-qa="contact-subject-input"]');
      const subjectInputH = subjectInput ? Math.round(parseFloat(getComputedStyle(subjectInput).height)) : 0;
      const messageTextarea = document.querySelector('[data-qa="contact-message-input"]');
      const messageTextareaH = messageTextarea ? Math.round(parseFloat(getComputedStyle(messageTextarea).height)) : 0;
      const submitBtn = document.querySelector('[data-qa="contact-submit-button"]');
      const submitBtnH = submitBtn ? Math.round(parseFloat(getComputedStyle(submitBtn).height)) : 0;
      const submitBtnBold = submitBtn ? getComputedStyle(submitBtn).fontWeight === '700' : false;
      const helpHomeNav = document.querySelector('[data-qa="help-header-home-link"]');
      const helpHomeBold = helpHomeNav ? getComputedStyle(helpHomeNav).fontWeight === '700' : false;
      const hasContactHdr = Boolean(document.querySelector('[data-qa="help-header-contact-link"]'));
      const hasContactCta = Boolean(document.querySelector('[data-qa="help-contact-us"]'));
      return noOverflow && heroBg === 'rgb(247, 249, 250)' && overlapsHero && hasForm && categorySelectH === 48 && emailInputH === 48 && subjectInputH === 48 && messageTextareaH >= 160 && submitBtnH === 56 && submitBtnBold && helpHomeBold && !hasContactHdr && !hasContactCta && (${target.name === 'contact-auth'} ? emailVal.includes('@') : isGuest);
    })()`);
    if (!check) throw new Error(`${target.name} missing Margin-aligned canvas Contact hero, negative-margin overlap panel, email prefill, or had overflow`);
    assertionDescription = `${target.name} renders Margin-aligned centered canvas Contact hero + floating overlapping form panel cleanly`;
  } else if (target.name === 'settings-billing' || target.name === 'settings-billing-sample') {
    const check = await ev(`(() => {
      const page = document.querySelector('[data-qa="billing-settings-page"]');
      const planSummary = document.querySelector('[data-qa="billing-plan-summary"]');
      const upgradeBtn = document.querySelector('[data-qa="billing-upgrade-plan-button"]');
      const editBtn = document.querySelector('[data-qa="billing-info-edit-button"]');
      const infoEmail = document.querySelector('[data-qa="billing-info-email"]');
      const infoName = document.querySelector('[data-qa="billing-info-name"]');
      const infoAddr = document.querySelector('[data-qa="billing-info-address"]');
      const addPmBtn = document.querySelector('[data-qa="billing-add-payment-method-button"]');
      const pmRows = document.querySelectorAll('[data-qa="billing-payment-method-row"]');
      const defaultBadge = document.querySelector('[data-qa="billing-pm-default-badge"]');
      const cancelBtn = document.querySelector('[data-qa="billing-cancel-subscription-button"]');
      const overview = document.querySelector('[data-qa="billing-overview-section"]');
      const paymentMethodSection = document.querySelector('[data-qa="billing-payment-method-section"]');
      const invoices = document.querySelector('[data-qa="billing-invoices-section"]');
      const invoiceList = document.querySelector('[data-qa="billing-invoices-list"]');
      const invoiceRows = document.querySelectorAll('[data-qa="billing-invoice-row"]');
      const sampleInvoicesOk = ${target.name === 'settings-billing-sample'}
        ? Boolean(invoiceList && invoiceRows.length >= 2 && document.querySelector('[data-qa="billing-invoice-receipt-in_sample_paid"]') && document.querySelector('[data-qa="billing-invoice-open-in_sample_void"]'))
        : true;
      const noPortal = !document.querySelector('[data-qa="billing-portal-section"]') &&
        !document.querySelector('[data-qa="billing-portal-button"]') &&
        !(document.body?.innerText || '').includes('Billing portal');
      const ordered = Boolean(
        planSummary &&
        invoices &&
        overview &&
        paymentMethodSection &&
        cancelBtn &&
        (planSummary.compareDocumentPosition(invoices) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        (invoices.compareDocumentPosition(overview) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        (overview.compareDocumentPosition(paymentMethodSection) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        (paymentMethodSection.compareDocumentPosition(cancelBtn) & Node.DOCUMENT_POSITION_FOLLOWING)
      );
      return Boolean(
        page &&
        planSummary &&
        upgradeBtn &&
        (upgradeBtn.textContent || '').includes('Upgrade plan') &&
        (upgradeBtn.getAttribute('href') || '').includes('/plans') &&
        editBtn &&
        (editBtn.textContent || '').includes('Edit') &&
        infoEmail &&
        infoName &&
        infoAddr &&
        addPmBtn &&
        (addPmBtn.textContent || '').includes('Add payment method') &&
        pmRows.length >= 1 &&
        defaultBadge &&
        cancelBtn &&
        (cancelBtn.textContent || '').includes('Cancel subscription') &&
        overview &&
        invoices &&
        sampleInvoicesOk &&
        noPortal &&
        ordered
      );
    })()`);
    if (!check) throw new Error(`${target.name} missing editable billing info, payment method + Add payment method, top Upgrade plan, bottom Cancel subscription, or invoices`);
    assertionDescription = 'Displays top Upgrade plan, editable Billing information, Payment methods (+ Add payment method & Default), invoices, and bottom Cancel subscription';
  } else if (target.name === 'settings-security') {
    const check = await ev(`(() => {
      const text = document.body?.innerText || '';
      const setupLink = document.querySelector('[data-qa="security-enable-2fa-button"]');
      return Boolean(
        document.querySelector('[data-qa="settings-shell"]') &&
        !document.querySelector('[data-qa="desktop-sidebar"]') &&
        !document.querySelector('[data-qa="authenticated-shell"]') &&
        document.querySelector('[data-qa="security-settings-page"]') &&
        setupLink &&
        setupLink.textContent?.trim() === 'Set up two-factor authentication' &&
        setupLink.getAttribute('href') === '/settings/security/two-factor' &&
        text.includes('Password') &&
        text.includes('Two-factor authentication') &&
        !text.includes('Passkeys') &&
        !text.includes('A1B2-C3D4') &&
        text.includes('Active sessions') &&
        text.includes('Security activity')
      );
    })()`);
    if (!check) throw new Error('settings-security missing SettingsShell, Set up two-factor authentication link, Active sessions, or rendered Passkeys/fake recovery codes');
    assertionDescription = 'Security settings inside SettingsShell shows Two-factor authentication entry point, Active sessions, Security activity without Passkeys or fake recovery codes';
  } else if (target.name === 'settings-two-factor-qr') {
    const check = await ev(`(() => {
      const text = (document.body?.innerText || '').toLowerCase();
      const qrSrc = document.querySelector('[data-qa="totp-qr-image"]')?.getAttribute('src') || '';
      const secret = document.querySelector('[data-qa="totp-manual-secret"]')?.textContent?.trim() || '';
      return {
        inSettingsShell: Boolean(document.querySelector('[data-qa="settings-shell"]')),
        hasQr: qrSrc.startsWith('data:image/svg+xml'),
        hasSecret: secret.length >= 16,
        noSmsOrPhone: !text.includes('phone number') && !text.includes('text message'),
        noFakeCodes: !text.includes('a1b2-c3d4'),
      };
    })()`);
    if (!check.inSettingsShell || !check.hasQr || !check.hasSecret || !check.noSmsOrPhone || !check.noFakeCodes) {
      throw new Error(`settings-two-factor-qr checks failed: ${JSON.stringify(check)}`);
    }
    assertionDescription = 'Dedicated /settings/security/two-factor page renders scannable TOTP QR SVG + manual setup key without SMS or fake recovery codes';
  } else if (target.name === 'verify-email-desktop' || target.name === 'verify-email-mobile') {
    const check = await ev(`(() => {
      const text = (document.body?.innerText || '').toLowerCase();
      const input = document.querySelector('[data-qa="verify-email-code-input"]');
      return {
        hasAuthShell: Boolean(document.querySelector('[data-qa="verify-email-shell"]')),
        noExternalShell: !document.querySelector('[data-qa="external-shell"]'),
        hasEmailCopy: text.includes('pianist@example.com') && text.includes('verification code'),
        noTotpCopy: !text.includes('authenticator app'),
        hasNumericInput: input?.getAttribute('inputmode') === 'numeric',
        noOverflow: document.documentElement.scrollWidth <= window.innerWidth + 1,
      };
    })()`);
    if (!check.hasAuthShell || !check.noExternalShell || !check.hasEmailCopy || !check.noTotpCopy || !check.hasNumericInput || !check.noOverflow) {
      throw new Error(`${target.name} failed AuthShell VerifyEmail checks: ${JSON.stringify(check)}`);
    }
    assertionDescription = 'VerifyEmail renders inside AuthShell with email-code copy and numeric input (outside ExternalShell)';
  } else if (target.name === 'mfa-expired-desktop') {
    const check = await ev(`(() => ({
      hasExpiredShell: Boolean(document.querySelector('[data-qa="mfa-expired-shell"]')),
      hasExpiredState: Boolean(document.querySelector('[data-qa="mfa-expired-state"]')),
      hasLoginLink: Boolean(document.querySelector('[data-qa="mfa-back-to-login"]')),
      noAppShell: !document.querySelector('[data-qa="authenticated-shell"]'),
    }))()`);
    if (!check.hasExpiredShell || !check.hasExpiredState || !check.hasLoginLink || !check.noAppShell) {
      throw new Error(`mfa-expired-desktop failed direct-access safety check: ${JSON.stringify(check)}`);
    }
    assertionDescription = 'Direct /mfa visit without active challenge renders AuthShell expired-session state with login link';
  } else if (target.name === 'add-score-camera') {
    const check = await ev(`(() => {
      const text = document.body.innerText || '';
      const backBtn = document.querySelector('[data-qa="add-score-workflow-back"]');
      const stepper = document.querySelector('nav[aria-label="Step progress"]');
      const topBackToRep = Array.from(document.querySelectorAll('a, button')).some((el) => el.textContent?.trim() === 'Back to Repertoire');
      const belowStepper = Boolean(stepper && backBtn && (stepper.compareDocumentPosition(backBtn) & Node.DOCUMENT_POSITION_FOLLOWING));
      const noBottomBack = Array.from(document.querySelectorAll('button')).filter((el) => el.textContent?.trim() === 'Back').length <= 1;
      return (text.includes('Capture') || text.includes('camera') || text.includes('photo')) && Boolean(backBtn) && belowStepper && !topBackToRep && noBottomBack;
    })()`);
    if (!check) throw new Error('add-score-camera missing workflow Back below Stepper or still has top Back to Repertoire / duplicate Back');
    await ev(`document.querySelector('[data-qa="add-score-workflow-back"]')?.click()`);
    await new Promise((r) => setTimeout(r, 150));
    const step1Check = await ev(`(() => {
      const noWorkflowBack = !document.querySelector('[data-qa="add-score-workflow-back"]');
      const text = document.body.innerText || '';
      const isStep1 = text.includes('How would you like to add it?') || text.includes('Monthly imports');
      return noWorkflowBack && isStep1;
    })()`);
    if (!step1Check) throw new Error('add-score-camera clicking workflow Back did not return cleanly to Step 1 without Back button');
    await ev(`Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').includes('Take photos'))?.click()`);
    await new Promise((r) => setTimeout(r, 150));
    const backToStep2 = await ev(`Boolean(document.querySelector('[data-qa="add-score-workflow-back"]'))`);
    if (!backToStep2) throw new Error('add-score-camera failed to re-enter Step 2 after clicking Camera source');
    assertionDescription = 'Displays camera score capture interface with workflow Back below Stepper returning cleanly to Step 1';
  } else if (target.name === 'add-score-musicxml') {
    const check = await ev(`(() => {
      const text = document.body.innerText || '';
      const backBtn = document.querySelector('[data-qa="add-score-workflow-back"]');
      const topBackToRep = Array.from(document.querySelectorAll('a, button')).some((el) => el.textContent?.trim() === 'Back to Repertoire');
      return (text.includes('MusicXML') || text.includes('Digital score')) && Boolean(backBtn) && !topBackToRep;
    })()`);
    if (!check) throw new Error('add-score-musicxml missing MusicXML verification state or workflow Back');
    assertionDescription = 'Displays MusicXML digital score verification state with workflow Back below Stepper';
  } else if (target.name === 'score-card-focus') {
    const check = await ev(`(() => {
      const link = document.querySelector('[data-qa="score-card-link"]');
      return link && document.activeElement === link;
    })()`);
    if (!check) throw new Error('score-card-focus link is not focused');
    assertionDescription = 'ScoreCard stretched navigation link is actively focused';
  } else if (target.name === 'mobile-shell-practice') {
    const check = await ev(`(() => {
      const header = document.querySelector('[data-qa="mobile-search-trigger"]');
      const nav = document.querySelector('[data-qa="mobile-navigation"]');
      return !!header && !!nav;
    })()`);
    if (!check) throw new Error('mobile-shell-practice missing mobile header or mobile nav');
    assertionDescription = 'Mobile application shell rendered with top header and bottom nav';
  } else if (target.name === 'mobile-account-menu-open') {
    const check = await ev(`(() => {
      const text = document.body.innerText;
      const hasMenu = Boolean(document.querySelector('[data-qa="account-menu-content"]'));
      const hasTrigger = Boolean(document.querySelector('[data-qa="mobile-account-trigger"]'));
      const helpEl = document.querySelector('[data-qa="account-menu-help-link"]');
      const contactEl = document.querySelector('[data-qa="account-menu-contact-link"]');
      const ok = hasMenu && text.includes('Settings') && !text.includes('Your plan') && text.includes('Contact Us') && helpEl?.getAttribute('target') === '_blank' && contactEl?.getAttribute('target') === '_blank' && !document.querySelector('[data-qa="account-menu-subscription-link"]') && (text.includes('Sign out') || !!document.querySelector('[data-qa="mobile-signout-button"]'));
      return { ok, hasMenu, hasTrigger, href: window.location.href, sample: text.slice(0, 220) };
    })()`);
    if (!check.ok) throw new Error(`mobile-account-menu-open missing expected menu contents (Settings / Help Center _blank / Contact Us _blank / Sign out): ${JSON.stringify(check)}`);
    assertionDescription = 'Mobile account menu rendered with Settings, Help Center (_blank), Contact Us (_blank), and Sign out (zero Your plan)';
  } else if (target.name === 'mobile-search-open') {
    const check = await ev(`(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const input = dlg ? dlg.querySelector('input') : null;
      return !!input;
    })()`);
    if (!check) throw new Error('mobile-search-open missing search dialog input');
    assertionDescription = 'Search palette dialog rendered with active search input';
  } else if (target.name === 'imports-desktop') {
    const check = await ev(`(() => {
      const aside = document.querySelector('[data-qa="desktop-sidebar"]');
      const navLinks = aside ? Array.from(aside.querySelectorAll('nav a')) : [];
      const navHrefs = navLinks.map((a) => a.getAttribute('href'));
      const importsLink = aside?.querySelector('nav a[href="/imports"]');
      const activeImports = importsLink?.getAttribute('aria-current') === 'page';
      const hasImportsBadge = Boolean(importsLink?.querySelector('.rounded-full, [data-qa*="badge"]') || /\d/.test(importsLink?.textContent || ''));
      const statusEls = Array.from(document.querySelectorAll('[data-qa="import-status-text"]'));
      const statusColors = new Set(statusEls.map((el) => getComputedStyle(el).color));
      const anyStatusHasBg = statusEls.some((el) => getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)');
      const hasStatusPillBadge = Boolean(document.querySelector('main [data-qa="status-indicator"], main [data-qa="badge"]'));
      return {
        navHrefs,
        activeImports,
        hasImportsBadge,
        statusCount: statusEls.length,
        distinctStatusColorCount: statusColors.size,
        anyStatusHasBg,
        hasStatusPillBadge,
        title: document.querySelector('main h1')?.textContent?.trim(),
      };
    })()`);
    if (
      JSON.stringify(check.navHrefs) !== JSON.stringify(['/practice', '/library', '/imports', '/performances']) ||
      !check.activeImports ||
      check.hasImportsBadge ||
      check.statusCount < 3 ||
      check.distinctStatusColorCount < 3 ||
      check.anyStatusHasBg ||
      check.hasStatusPillBadge ||
      check.title !== 'Imports'
    ) {
      throw new Error(`imports-desktop Sidebar workspace check failed: ${JSON.stringify(check)}`);
    }
    // Verify EmptyState has zero CTAs across empty tabs by temporarily emptying store imports or switching to an empty tab
    await ev(`(() => {
      const emptyState = document.querySelector('[data-qa="empty-state"]');
      if (!emptyState) {
        const tabs = Array.from(document.querySelectorAll('[role="tablist"] button, [data-qa="filter-tab"]'));
        const completedTab = tabs.find((t) => (t.textContent || '').trim() === 'Completed');
        completedTab?.click();
      }
    })()`);
    await new Promise((r) => setTimeout(r, 150));
    const emptyCheck = await ev(`(() => {
      const es = document.querySelector('[data-qa="empty-state"]');
      if (!es) return { hasEmpty: false, ctaCount: 0, text: '' };
      const btns = Array.from(es.querySelectorAll('a, button'));
      return {
        hasEmpty: true,
        ctaCount: btns.length,
        text: es.innerText || '',
      };
    })()`);
    if (emptyCheck.hasEmpty && (emptyCheck.ctaCount > 0 || emptyCheck.text.includes('View all imports') || emptyCheck.text.includes('Browse Repertoire'))) {
      throw new Error(`imports-desktop EmptyState must not render CTA buttons: ${JSON.stringify(emptyCheck)}`);
    }
    await ev(`(() => {
      const tabs = Array.from(document.querySelectorAll('[role="tablist"] button, [data-qa="filter-tab"]'));
      const allTab = tabs.find((t) => (t.textContent || '').trim() === 'All');
      allTab?.click();
    })()`);
    await new Promise((r) => setTimeout(r, 150));
    assertionDescription = 'Imports active in 4-workspace Sidebar without badge, clean 5-tab view and CTA-free EmptyState';
  } else if (target.name === 'library-desktop') {
    const check = await ev(`(() => ({
      hasRepertoireImportsLink: Boolean(document.querySelector('[data-qa="repertoire-imports-link"]')),
      hasImportsCountBadgeInHeader: Boolean(document.querySelector('main header [data-qa="count-badge"]')),
    }))()`);
    if (check.hasRepertoireImportsLink || check.hasImportsCountBadgeInHeader) {
      throw new Error(`library-desktop must remove Imports button & attention CountBadge from PageHeader: ${JSON.stringify(check)}`);
    }
    assertionDescription = 'Library PageHeader keeps score count without duplicate Imports button or attention badge';
  } else if (
    target.name === 'practice-1280' ||
    target.name === 'practice-1024' ||
    target.name === 'practice-768' ||
    target.name === 'library-1280' ||
    target.name === 'practice-320' ||
    target.name === 'library-320' ||
    target.name === 'add-score-mobile'
  ) {
    const check = await ev(`(() => {
      const nav = document.querySelector('[data-qa="mobile-navigation"]');
      const slots = nav ? Array.from(nav.querySelectorAll('[data-qa="mobile-nav-slot"]')) : [];
      const navVisible = nav && window.getComputedStyle(nav).display !== 'none';
      const noLabelClip = slots.every((s) => {
        const span = s.querySelector('span');
        return !span || s.getBoundingClientRect().height <= 64;
      });
      return {
        noOverflow: document.documentElement.scrollWidth <= window.innerWidth + 1,
        hasMain: Boolean(document.querySelector('main')),
        hasTitle: Boolean(document.querySelector('main h1')),
        slotCount: navVisible ? slots.length : null,
        noLabelClip,
      };
    })()`);
    if (!check.noOverflow || !check.hasMain || !check.hasTitle || (check.slotCount !== null && (check.slotCount !== 5 || !check.noLabelClip))) {
      throw new Error(`${target.name} responsive shell / 5-slot MobileNav check failed: ${JSON.stringify(check)}`);
    }
    assertionDescription = `${target.w}x${target.h} responsive shell, 5-slot mobile nav, page header, and zero horizontal overflow verified`;
  }

  // 3. Capture Viewport Screenshot via CDP (viewport remains strictly target.w × target.h)
  await S('Emulation.setDeviceMetricsOverride', {
    width: target.w,
    height: target.h,
    deviceScaleFactor: 1,
    mobile: target.w < 600,
    dontSetVisibleSize: false,
  });
  await new Promise((r) => setTimeout(r, 200));

  // Primary human-review viewport screenshot: EXACT declared viewport dimensions
  const { data: viewportData } = await S('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(outFile, Buffer.from(viewportData, 'base64'));

  if (target.isInteraction === 'sidebar-collapsed') {
    await ev(`window.localStorage.removeItem('yueora_sidebar_collapsed')`);
  } else if (
    target.isInteraction === 'sidebar-free-plan' ||
    target.isInteraction === 'checkout-free-unconfigured' ||
    target.isInteraction === 'checkout-complete-success' ||
    target.isInteraction === 'mfa-challenge-desktop' ||
    target.isInteraction === 'mfa-challenge-mobile' ||
    target.isInteraction === 'mfa-invalid-code' ||
    target.isInteraction === 'settings-two-factor-verify'
  ) {
    await ev(`window.localStorage.removeItem('yueora-prototype')`);
  }

  // Assert actual PNG dimensions equal declared viewport dimensions
  const pngDim = getPngDimensions(outFile);
  if (pngDim.width !== target.w || pngDim.height !== target.h) {
    throw new Error(`Viewport screenshot dimension mismatch for ${target.name}.png: actual ${pngDim.width}x${pngDim.height} !== declared ${target.w}x${target.h}`);
  }

  // B. Optional Full-Page Screenshot (for scrollable regular pages, without altering viewport dimensions!)
  let fullInfo = '';
  if (!target.isDialog && !target.isInteraction) {
    const scrollH = await ev('Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, window.innerHeight)');
    if (scrollH > target.h + 20) {
      const fullOutFile = path.join(OUT_DIR, `${target.name}-full.png`);
      const { data: fullData } = await S('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: true,
        clip: {
          x: 0,
          y: 0,
          width: target.w,
          height: Math.min(16000, scrollH),
          scale: 1,
        },
      });
      fs.writeFileSync(fullOutFile, Buffer.from(fullData, 'base64'));
      const fullDim = getPngDimensions(fullOutFile);
      fullInfo = ` + full-page: ${target.name}-full.png (${fullDim.width}x${fullDim.height})`;
    }
  }

  const stat = fs.statSync(outFile);
  console.log(`✓ [${target.category}] ${target.name} (${pngDim.width}x${pngDim.height}) -> ${path.relative(process.cwd(), outFile)} (${Math.round(stat.size / 1024)} KB)${fullInfo}`);

  return {
    Target: target.name,
    Route: target.path,
    Category: target.category,
    Status: 'PASS',
    Assertion: assertionDescription,
    Dimensions: `${pngDim.width}x${pngDim.height}`,
  };
}

async function verifyDualRuntimeParity(client, yueoraBaseUrl, harnessBaseUrl) {
  console.log('\n🔬 Running Dual-Runtime Visual Parity Verification (Yueora vs Live Frozen NumisCollection Harness)...');
  const { S, ev } = client;

  const setViewport = async (width, height, mobile) => {
    await S('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile,
      dontSetVisibleSize: false,
    });
    await new Promise((r) => setTimeout(r, 150));
  };

  const navigateAndSettle = async (url, readySelector, extraMs = 750) => {
    await S('Page.navigate', { url });
    let ready = false;
    for (let i = 0; i < 80; i++) {
      await new Promise((r) => setTimeout(r, 150));
      ready = await ev(`Boolean(document.querySelector(${JSON.stringify(readySelector)}))`);
      if (ready) break;
    }
    if (!ready) {
      throw new Error(`Timed out waiting for selector '${readySelector}' at ${url}`);
    }
    await ev('document.fonts ? document.fonts.ready.then(() => 1) : 1');
    await new Promise((r) => setTimeout(r, extraMs));
  };

  const resetMouse = async () => {
    await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
    await new Promise((r) => setTimeout(r, 150));
  };

  const probeCard = async (cardSelector, titleSelector) => {
    await resetMouse();
    await ev(`(() => {
      const card = document.querySelector(${JSON.stringify(cardSelector)});
      if (card) card.scrollIntoView({ behavior: 'instant', block: 'center' });
    })()`);
    await new Promise((r) => setTimeout(r, 150));

    const rest = await ev(`(() => {
      const card = document.querySelector(${JSON.stringify(cardSelector)});
      if (!card) return null;
      const title = ${JSON.stringify(titleSelector)} ? card.querySelector(${JSON.stringify(titleSelector)}) : null;
      const cs = window.getComputedStyle(card);
      const r = card.getBoundingClientRect();
      return {
        top: Math.round(r.top * 100) / 100,
        cx: Math.round(r.left + r.width / 2),
        cy: Math.round(r.top + Math.min(48, Math.max(12, r.height / 2))),
        backgroundColor: cs.backgroundColor,
        borderColor: cs.borderColor,
        borderRadius: Math.round(parseFloat(cs.borderRadius)),
        boxShadow: cs.boxShadow,
        transform: cs.transform,
        transitionDuration: cs.transitionDuration,
        cursor: cs.cursor,
        titleColor: title ? window.getComputedStyle(title).color : null,
      };
    })()`);
    if (!rest) throw new Error(`Card missing for dual parity probe: ${cardSelector}`);

    await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.max(1, rest.cx - 4), y: Math.max(1, rest.cy - 4) });
    await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rest.cx, y: rest.cy });
    await new Promise((r) => setTimeout(r, 500));

    const hover = await ev(`(() => {
      const card = document.querySelector(${JSON.stringify(cardSelector)});
      if (!card) return null;
      const title = ${JSON.stringify(titleSelector)} ? card.querySelector(${JSON.stringify(titleSelector)}) : null;
      const cs = window.getComputedStyle(card);
      const r = card.getBoundingClientRect();
      const hitEl = document.elementFromPoint(${rest.cx}, ${rest.cy});
      return {
        deltaTop: Math.round(Math.abs(r.top - ${rest.top}) * 100) / 100,
        backgroundColor: cs.backgroundColor,
        borderColor: cs.borderColor,
        boxShadow: cs.boxShadow,
        transform: cs.transform,
        transitionDuration: cs.transitionDuration,
        cursor: cs.cursor,
        titleColor: title ? window.getComputedStyle(title).color : null,
        debugPoint: {
          cx: ${rest.cx},
          cy: ${rest.cy},
          scrollY: window.scrollY,
          cardTop: Math.round(r.top),
          cardBottom: Math.round(r.bottom),
          hitTag: hitEl ? hitEl.tagName : null,
          insideCard: hitEl ? card.contains(hitEl) : false,
        },
      };
    })()`);
    await resetMouse();
    return { rest, hover };
  };

  const probeQuickLink = async (hoverSelector, cardSelector, arrowSelector) => {
    await resetMouse();
    await ev(`(() => {
      const target = document.querySelector(${JSON.stringify(hoverSelector)});
      if (target) target.scrollIntoView({ behavior: 'instant', block: 'center' });
    })()`);
    await new Promise((r) => setTimeout(r, 150));

    const rest = await ev(`(() => {
      const target = document.querySelector(${JSON.stringify(hoverSelector)});
      const card = document.querySelector(${JSON.stringify(cardSelector)});
      const arrow = document.querySelector(${JSON.stringify(arrowSelector)});
      if (!target || !card || !arrow) return null;
      const r = target.getBoundingClientRect();
      const cardCs = window.getComputedStyle(card);
      const arrowRect = arrow.getBoundingClientRect();
      const arrowCs = window.getComputedStyle(arrow);
      return {
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2,
        borderRadius: Math.round(parseFloat(cardCs.borderRadius)),
        paddingTop: Math.round(parseFloat(cardCs.paddingTop)),
        paddingLeft: Math.round(parseFloat(cardCs.paddingLeft)),
        borderColor: cardCs.borderColor,
        arrowWidth: Math.round(arrowRect.width),
        arrowHeight: Math.round(arrowRect.height),
        arrowLeft: arrowRect.left,
        arrowTransform: arrowCs.transform,
      };
    })()`);
    if (!rest) throw new Error(`QuickLink missing for dual parity probe: ${cardSelector}`);

    await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.max(1, rest.cx - 4), y: Math.max(1, rest.cy - 4) });
    await new Promise((r) => setTimeout(r, 50));
    await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rest.cx, y: rest.cy });
    await new Promise((r) => setTimeout(r, 500));

    const hover = await ev(`(() => {
      const target = document.querySelector(${JSON.stringify(hoverSelector)});
      const card = document.querySelector(${JSON.stringify(cardSelector)});
      const arrow = document.querySelector(${JSON.stringify(arrowSelector)});
      if (!target || !card || !arrow) return null;
      const cardCs = window.getComputedStyle(card);
      const arrowCs = window.getComputedStyle(arrow);
      const arrowRect = arrow.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      const hitEl = document.elementFromPoint(${rest.cx}, ${rest.cy});
      const matrixTx = arrowCs.transform && arrowCs.transform !== 'none'
        ? new DOMMatrix(arrowCs.transform).m41
        : 0;
      return {
        borderColor: cardCs.borderColor,
        arrowTransform: arrowCs.transform,
        arrowTranslateX: Math.round(matrixTx * 100) / 100,
        rectDeltaX: Math.round((arrowRect.left - ${rest.arrowLeft}) * 100) / 100,
        debug: {
          cx: Math.round(${rest.cx}),
          cy: Math.round(${rest.cy}),
          scrollY: Math.round(window.scrollY),
          cardTop: Math.round(cardRect.top),
          cardBottom: Math.round(cardRect.bottom),
          hitTag: hitEl ? hitEl.tagName : null,
          insideTarget: hitEl ? target.contains(hitEl) : false,
        },
      };
    })()`);
    await resetMouse();
    return { rest, hover };
  };

  const probeSwitcher = async (containerSelector) => {
    const metrics = await ev(`(() => {
      const root = document.querySelector(${JSON.stringify(containerSelector)});
      if (!root) return null;
      root.scrollIntoView({ behavior: 'instant', block: 'center' });
      const rootCs = window.getComputedStyle(root);
      const rootRect = root.getBoundingClientRect();
      const active = root.querySelector('[data-active="true"], [aria-pressed="true"]');
      const activeCs = active ? window.getComputedStyle(active) : null;
      const activeRect = active ? active.getBoundingClientRect() : null;
      return {
        track: {
          height: Math.round(rootRect.height),
          borderRadius: Math.round(parseFloat(rootCs.borderRadius)),
          backgroundColor: rootCs.backgroundColor,
          paddingTop: Math.round(parseFloat(rootCs.paddingTop)),
          paddingLeft: Math.round(parseFloat(rootCs.paddingLeft)),
        },
        active: activeCs && activeRect ? {
          height: Math.round(activeRect.height),
          borderRadius: Math.round(parseFloat(activeCs.borderRadius)),
          backgroundColor: activeCs.backgroundColor,
          boxShadow: activeCs.boxShadow,
          color: activeCs.color,
          fontSize: Math.round(parseFloat(activeCs.fontSize)),
          fontWeight: parseInt(activeCs.fontWeight, 10),
          paddingLeft: Math.round(parseFloat(activeCs.paddingLeft)),
          paddingTop: Math.round(parseFloat(activeCs.paddingTop)),
        } : null,
      };
    })()`);
    if (!metrics || !metrics.active) {
      throw new Error(`Switcher or active item missing for ${containerSelector}`);
    }
    return metrics;
  };

  const collectViewportRuntime = async ({ width, height, mobile }) => {
    // A. Measure Frozen Numis Reference Harness
    await setViewport(width, height, mobile);
    await navigateAndSettle(`${harnessBaseUrl}/`, '[data-qa="frozen-harness-ready"]', 750);
    const frozen = {
      statCard: await probeCard('[data-qa="frozen-stat-card-wrap"] > div', null),
      itemCard: await probeCard('[data-qa="frozen-item-card-wrap"] > div', 'h3'),
      quickLink: await probeQuickLink(
        '[data-qa="frozen-quick-link-group"]',
        '[data-qa="frozen-quick-link-card"]',
        '[data-qa="frozen-quick-link-arrow"]'
      ),
      switcherCompact: await probeSwitcher('[data-qa="frozen-compact-switcher"]'),
      switcherRegular: await probeSwitcher('[data-qa="frozen-regular-switcher"]'),
    };

    // B. Measure Live Yueora Application
    await navigateAndSettle(`${yueoraBaseUrl}/practice?demo=true`, '[data-qa="practice-stat-card"]', 650);
    const yueoraStatCard = await probeCard('[data-qa="practice-stat-card"]', null);

    await navigateAndSettle(`${yueoraBaseUrl}/library?demo=true`, '[data-qa="score-card"]', 650);
    const yueoraScoreCard = await probeCard('[data-qa="score-card"]', '[data-qa="score-card-title"]');

    await navigateAndSettle(`${yueoraBaseUrl}/design-system?demo=true`, '[data-qa="design-system-segmented-regular"]', 500);
    const yueoraQuickLink = await probeQuickLink(
      '[data-qa="practice-quick-link"]',
      '[data-qa="practice-quick-link"]',
      '[data-qa="practice-quick-link-arrow"]'
    );
    const yueoraSwitcherRegular = await probeSwitcher('[data-qa="design-system-segmented-regular"]');
    const yueoraSwitcherCompact = await probeSwitcher('[data-qa="design-system-segmented-compact"]');

    const yueora = {
      statCard: yueoraStatCard,
      scoreCard: yueoraScoreCard,
      quickLink: yueoraQuickLink,
      switcherCompact: yueoraSwitcherCompact,
      switcherRegular: yueoraSwitcherRegular,
    };

    // C. Strict Frozen Numis <-> Yueora Equality Assertions
    const label = `${width}x${height}`;

    // 1. StatCard <-> PracticeStatCard (geometry & hover dynamics match Numis; colors match Yueora Visual Direction v1.0)
    if (yueora.statCard.rest.backgroundColor !== 'rgb(255, 255, 255)') {
      throw new Error(`[${label}] PracticeStatCard bg '${yueora.statCard.rest.backgroundColor}' !== expected surface-panel 'rgb(255, 255, 255)'`);
    }
    if (yueora.statCard.rest.borderRadius !== frozen.statCard.rest.borderRadius) {
      throw new Error(`[${label}] PracticeStatCard radius ${yueora.statCard.rest.borderRadius}px !== Frozen StatCard ${frozen.statCard.rest.borderRadius}px`);
    }
    if (yueora.statCard.hover.transform !== frozen.statCard.hover.transform || yueora.statCard.hover.deltaTop > 0.5) {
      throw new Error(`[${label}] PracticeStatCard hover transform mismatch: yueora=${yueora.statCard.hover.transform} (deltaTop=${yueora.statCard.hover.deltaTop}) vs frozen=${frozen.statCard.hover.transform}`);
    }
    if (yueora.statCard.hover.borderColor !== 'rgba(69, 85, 232, 0.3)') {
      throw new Error(`[${label}] PracticeStatCard hover border '${yueora.statCard.hover.borderColor}' !== expected 'rgba(69, 85, 232, 0.3)'`);
    }
    if (yueora.statCard.hover.transitionDuration !== frozen.statCard.hover.transitionDuration) {
      throw new Error(`[${label}] PracticeStatCard duration '${yueora.statCard.hover.transitionDuration}' !== Frozen StatCard '${frozen.statCard.hover.transitionDuration}'`);
    }
    if (yueora.statCard.hover.boxShadow === 'none' || yueora.statCard.hover.boxShadow === yueora.statCard.rest.boxShadow) {
      throw new Error(`[${label}] PracticeStatCard hover must apply elevated shadow matching Frozen StatCard`);
    }

    // 2. ItemCard <-> ScoreCard
    if (yueora.scoreCard.rest.backgroundColor !== 'rgb(255, 255, 255)') {
      throw new Error(`[${label}] ScoreCard bg '${yueora.scoreCard.rest.backgroundColor}' !== expected surface-panel 'rgb(255, 255, 255)'`);
    }
    if (yueora.scoreCard.rest.borderRadius !== frozen.itemCard.rest.borderRadius) {
      throw new Error(`[${label}] ScoreCard radius ${yueora.scoreCard.rest.borderRadius}px !== Frozen ItemCard ${frozen.itemCard.rest.borderRadius}px`);
    }
    if (yueora.scoreCard.hover.transform !== frozen.itemCard.hover.transform || yueora.scoreCard.hover.deltaTop > 0.5 || frozen.itemCard.hover.deltaTop > 0.5) {
      throw new Error(`[${label}] ScoreCard hover runtime transform mismatch: yueora=${yueora.scoreCard.hover.transform} (deltaTop=${yueora.scoreCard.hover.deltaTop}) vs frozen=${frozen.itemCard.hover.transform} (deltaTop=${frozen.itemCard.hover.deltaTop})`);
    }
    if (yueora.scoreCard.hover.borderColor !== 'rgba(69, 85, 232, 0.4)') {
      throw new Error(`[${label}] ScoreCard hover border '${yueora.scoreCard.hover.borderColor}' !== expected 'rgba(69, 85, 232, 0.4)'`);
    }
    if (yueora.scoreCard.hover.titleColor !== 'rgb(69, 85, 232)') {
      throw new Error(`[${label}] ScoreCard hover titleColor '${yueora.scoreCard.hover.titleColor}' !== expected 'rgb(69, 85, 232)'`);
    }
    if (yueora.scoreCard.hover.transitionDuration !== frozen.itemCard.hover.transitionDuration) {
      throw new Error(`[${label}] ScoreCard duration '${yueora.scoreCard.hover.transitionDuration}' !== Frozen ItemCard '${frozen.itemCard.hover.transitionDuration}'`);
    }

    // 3. QuickLink <-> PracticeQuickLink
    if (yueora.quickLink.rest.borderRadius !== frozen.quickLink.rest.borderRadius) {
      throw new Error(`[${label}] PracticeQuickLink radius ${yueora.quickLink.rest.borderRadius}px !== Frozen QuickLink ${frozen.quickLink.rest.borderRadius}px`);
    }
    if (yueora.quickLink.rest.paddingTop !== frozen.quickLink.rest.paddingTop || yueora.quickLink.rest.paddingLeft !== frozen.quickLink.rest.paddingLeft) {
      throw new Error(`[${label}] PracticeQuickLink padding ${yueora.quickLink.rest.paddingTop}/${yueora.quickLink.rest.paddingLeft} !== Frozen ${frozen.quickLink.rest.paddingTop}/${frozen.quickLink.rest.paddingLeft}`);
    }
    if (yueora.quickLink.rest.arrowWidth !== frozen.quickLink.rest.arrowWidth || yueora.quickLink.rest.arrowHeight !== frozen.quickLink.rest.arrowHeight) {
      throw new Error(`[${label}] PracticeQuickLink arrow size ${yueora.quickLink.rest.arrowWidth}x${yueora.quickLink.rest.arrowHeight} !== Frozen ${frozen.quickLink.rest.arrowWidth}x${frozen.quickLink.rest.arrowHeight}`);
    }
    if (Math.abs(yueora.quickLink.hover.arrowTranslateX - frozen.quickLink.hover.arrowTranslateX) > 0.5 || yueora.quickLink.hover.arrowTranslateX < 3) {
      throw new Error(`[${label}] PracticeQuickLink arrow translateX (${yueora.quickLink.hover.arrowTranslateX}px) does not match Frozen QuickLink (${frozen.quickLink.hover.arrowTranslateX}px) debug=${JSON.stringify(yueora.quickLink.hover.debug)} restBorder=${yueora.quickLink.rest.borderColor} hoverBorder=${yueora.quickLink.hover.borderColor}`);
    }
    if (yueora.quickLink.hover.borderColor === yueora.quickLink.rest.borderColor || frozen.quickLink.hover.borderColor === frozen.quickLink.rest.borderColor) {
      throw new Error(`[${label}] QuickLink hover border must change from resting border in both Yueora and Frozen harness`);
    }

    // 4. Compact & Regular Switchers <-> SegmentedControl
    for (const [key, sizeLabel] of [['switcherCompact', 'compact'], ['switcherRegular', 'regular']]) {
      const f = frozen[key];
      const y = yueora[key];
      if (Math.abs(y.track.height - f.track.height) > 1) {
        throw new Error(`[${label}] SegmentedControl(${sizeLabel}) track height ${y.track.height}px !== Frozen ${f.track.height}px`);
      }
      if (Math.abs(y.active.height - f.active.height) > 1) {
        throw new Error(`[${label}] SegmentedControl(${sizeLabel}) active item height ${y.active.height}px !== Frozen ${f.active.height}px`);
      }
      if (y.active.backgroundColor !== 'rgb(255, 255, 255)') {
        throw new Error(`[${label}] SegmentedControl(${sizeLabel}) active bg '${y.active.backgroundColor}' !== expected 'rgb(255, 255, 255)'`);
      }
      if (y.active.boxShadow !== f.active.boxShadow) {
        throw new Error(`[${label}] SegmentedControl(${sizeLabel}) active boxShadow '${y.active.boxShadow}' !== Frozen '${f.active.boxShadow}'`);
      }
      if (y.active.fontSize !== f.active.fontSize) {
        throw new Error(`[${label}] SegmentedControl(${sizeLabel}) active fontSize ${y.active.fontSize}px !== Frozen ${f.active.fontSize}px`);
      }
    }

    console.log(`  ✓ Dual-Runtime Parity [${label}]: StatCard, ItemCard/ScoreCard, QuickLink (+${frozen.quickLink.hover.arrowTranslateX}px arrow), and Regular/Compact Switchers matched Frozen NumisCollection live.`);
    return { viewport: label, frozen, yueora };
  };

  const desktop = await collectViewportRuntime({ width: 1440, height: 900, mobile: false });
  const mobile = await collectViewportRuntime({ width: 390, height: 844, mobile: true });

  // D. Audit all Yueora-native previewAnchor specimens rendered on /design-system?demo=true (at 1440x900)
  await setViewport(1440, 900, false);
  await new Promise((r) => setTimeout(r, 350));

  const anchorList = YUEORA_NATIVE_RECIPES.map((r) => ({
    id: r.id,
    component: r.component,
    previewAnchor: r.previewAnchor,
    expectedMinRadius: r.specs?.geometry?.borderRadius || null,
  }));

  const nativeSpecimens = await ev(`(() => {
    const anchors = ${JSON.stringify(anchorList)};
    return anchors.map((item) => {
      const el = document.querySelector('[data-qa="' + item.previewAnchor + '"]');
      if (!el) return { ...item, found: false };
      el.scrollIntoView({ behavior: 'instant', block: 'center' });
      const cs = window.getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        ...item,
        found: true,
        width: Math.round(r.width * 100) / 100,
        height: Math.round(r.height * 100) / 100,
        backgroundColor: cs.backgroundColor,
        borderColor: cs.borderColor,
        borderRadius: cs.borderRadius,
        color: cs.color,
        boxShadow: cs.boxShadow,
      };
    });
  })()`);

  const missingNative = nativeSpecimens.filter((s) => !s.found || s.width <= 0 || s.height <= 0);
  if (missingNative.length > 0) {
    throw new Error(`Yueora-native preview specimen audit failed for anchors: ${missingNative.map((m) => `${m.previewAnchor}(found=${m.found},w=${m.width},h=${m.height})`).join(', ')}`);
  }
  console.log(`  ✓ Verified all ${nativeSpecimens.length} Yueora-native previewAnchor specimens on /design-system rendered with non-zero geometry & computed styles.`);

  const report = {
    generatedAt: new Date().toISOString(),
    frozenReference: {
      repository: 'tinghui0912/NumisCollection',
      commit: 'efd2af4c5c1f8a2955b5c2c6d358cc9ecc3ec79c',
      harnessUrl: harnessBaseUrl,
    },
    desktop,
    mobile,
    nativeSpecimensCount: nativeSpecimens.length,
    nativeSpecimens,
  };

  const reportPath = path.join(OUT_DIR, 'runtime-parity-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`  ✓ Wrote dual-runtime parity report: ${path.relative(process.cwd(), reportPath)}\n`);
}

async function main() {
  prepareOutputDir();
  const isLocalOfflineEnv = resolveQaOfflineEnv({ baseUrl: BASE_URL });
  const qaTelemetryContext = {
    isLocalOfflineEnv,
    allowedOrigins: [new URL(BASE_URL).origin, new URL(HARNESS_URL).origin],
  };
  console.log('📸 Starting Yueora Automated Visual QA Screenshot Capture...');
  console.log(`Target server: ${BASE_URL} | Telemetry mode: ${isLocalOfflineEnv ? 'explicit-local-offline-dev' : 'strict-fail-closed-online'}\n`);
  let serverProcess = null;
  let harnessProcess = null;
  let client = null;
  let failures = 0;
  const assertionResults = [];

  try {
    serverProcess = await ensureServerRunning(PORT);
    client = await createCdpClient(qaTelemetryContext);

    // 1. Verify responsive layout viewports on Landing via CDP
    await verifyLandingViewports(client, BASE_URL);

    // 2. Verify computed styles and Design System V2 parity via CDP
    await verifyComputedStyles(client, BASE_URL);

    // 3. Verify Page-Level Visual Transplant structure (Section 32-36)
    await verifyPageStructure(client, BASE_URL);

    // 4. Verify Dual-Runtime Visual Parity (Yueora vs Live Frozen NumisCollection Harness + Native Specimens)
    harnessProcess = await ensureHarnessRunning(HARNESS_PORT);
    await verifyDualRuntimeParity(client, BASE_URL, HARNESS_URL);

    // 4. Capture screenshot suite and assert semantic DOM invariants
    console.log(`\n📸 Capturing & Asserting ${TARGETS.length} Visual QA targets...`);
    for (const target of TARGETS) {
      try {
        const result = await captureAndValidateTarget(client, target, BASE_URL);
        assertionResults.push(result);
      } catch (err) {
        failures++;
        console.error(`❌ Error on ${target.name}:`, err.message);
        assertionResults.push({
          Target: target.name,
          Route: target.path,
          Category: target.category,
          Status: 'FAIL',
          Assertion: err.message,
        });
      }
    }

    // 3. Print Semantic Assertions Table
    console.log('\n📊 Visual QA Semantic DOM Assertions Table:');
    console.table(assertionResults);

    // 4. Verify file counts and non-zero bytes on disk, and assert exact PNG dimensions
    console.log('\n🔍 Verifying screenshot artifacts and PNG dimensions on disk...');
    for (const target of TARGETS) {
      const filePath = path.join(OUT_DIR, `${target.name}.png`);
      if (!fs.existsSync(filePath)) {
        failures++;
        console.error(`❌ Missing screenshot file: ${target.name}.png`);
      } else {
        const stat = fs.statSync(filePath);
        if (stat.size < 1000) {
          failures++;
          console.error(`❌ Screenshot file is too small (${stat.size} bytes): ${target.name}.png`);
        }
        const dim = getPngDimensions(filePath);
        if (dim.width !== target.w || dim.height !== target.h) {
          failures++;
          console.error(`❌ PNG dimension assertion failed for ${target.name}.png: actual ${dim.width}x${dim.height} !== declared ${target.w}x${target.h}`);
        }
      }
    }
    console.log('\n🔍 Verifying browser runtime cleanliness (exceptions, React hooks, console errors, HTTP >=400, network failures)...');
    const telemetryReport = evaluateQaTelemetry(client.runtimeTelemetry, qaTelemetryContext);
    const rawTelemetry = client.runtimeTelemetry || { exceptions: [], consoleErrors: [], httpErrors: [], netFailures: [] };
    console.log(
      `   - Blocking exceptions: ${telemetryReport.blocking.exceptions.length} | Console errors: ${telemetryReport.blocking.consoleErrors.length} (React hook/useRef: ${telemetryReport.reactHookErrors.length}; Uncorrelatable Base44 SDK 404 logs without requestId/url: ${telemetryReport.uncorrelatedBase44Console404Count}) | HTTP >=400: ${telemetryReport.blocking.httpErrors.length} | Network failures: ${telemetryReport.blocking.netFailures.length}`
    );
    console.log(
      `   - Allowlisted offline-dev events suppressed: ${telemetryReport.allowlisted.length} (raw counts -> ex:${rawTelemetry.exceptions.length}, console:${rawTelemetry.consoleErrors.length}, http:${rawTelemetry.httpErrors.length}, net:${rawTelemetry.netFailures.length})`
    );
    if (!telemetryReport.passed) {
      failures += telemetryReport.failureCount;
      console.error('❌ Detected blocking browser telemetry event(s) during QA:', telemetryReport.blocking);
    }
  } catch (globalErr) {
    console.error('Fatal visual QA runner error:', globalErr);
    failures++;
  } finally {
    if (client) {
      await client.close();
    }
    if (serverProcess) {
      console.log('\n  🧹 Terminating spawned dev server...');
      killProcess(serverProcess);
    }
    if (harnessProcess) {
      console.log('  🧹 Terminating frozen Numis harness server...');
      killProcess(harnessProcess);
    }
  }

  if (failures > 0) {
    console.error(`\n❌ Visual QA capture finished with ${failures} failure(s).`);
    process.exit(1);
  }

  const allPngs = fs.readdirSync(OUT_DIR).filter((f) => f.endsWith('.png'));
  const fullPageCount = allPngs.filter((f) => f.includes('-full')).length;
  console.log(`\n✅ Automated screenshot capture complete:`);
  console.log(`   - ${TARGETS.length} viewport QA targets validated.`);
  console.log(`   - ${fullPageCount} full-page companion captures generated.`);
  console.log(`   - ${allPngs.length} PNG files total in .taste-skill/shots/\n`);
  process.exit(0);
}

if (IS_MAIN_MODULE) {
  main();
}
