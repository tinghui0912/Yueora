import { usePrototypeStore } from '@/stores/prototypeStore';
import { generateTotpQrDataUrl } from '@/lib/totpQr';

const PROTOTYPE_TOTP_SECRET = 'YUEORA2FASECRETKEY77';
const PROTOTYPE_TOTP_SECRET_FORMATTED = 'YUEO RA2F ASEC RETK EY77';

function decodeBase32(secret) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const cleaned = String(secret || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = alphabet.indexOf(cleaned[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

async function computeTotpAt(secret, stepOffset = 0) {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  const keyData = decodeBase32(secret);
  const counter = Math.floor(Date.now() / 1000 / 30) + stepOffset;
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setUint32(0, Math.floor(counter / 0x100000000));
  view.setUint32(4, counter >>> 0);
  const key = await crypto.subtle.importKey('raw', keyData, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const hmac = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf));
  const offset = hmac[hmac.length - 1] & 0x0f;
  const bin =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(bin % 1000000).padStart(6, '0');
}

async function verifyPrototypeTotp(code) {
  if (!/^\d{6}$/.test(code || '')) {
    throw new Error('Enter the full 6-digit code from your authenticator app.');
  }
  if (code === '000000') {
    throw new Error('Invalid authentication code. Check your authenticator app and try again.');
  }
  for (const offset of [-1, 0, 1]) {
    const expected = await computeTotpAt(PROTOTYPE_TOTP_SECRET, offset);
    if (expected && expected === code) return true;
  }
  // In local prototype preview without a paired device, '123456' acts as the preview confirmation code.
  if (code === '123456') return true;
  throw new Error('Invalid authentication code. Check your authenticator app and try again.');
}

/**
 * Prototype two-factor (TOTP-only) session adapter.
 * Synchronizes authenticator-app state with prototypeStore.account.mfa.totp
 * and securityActivity for local development without a live Base44 backend.
 */
export function createPrototypeMfaSession() {
  return {
    isPrototype: true,

    async status() {
      const state = usePrototypeStore.getState();
      const enabled = Boolean(state.account?.mfa?.totp);
      return {
        methods: enabled ? ['totp'] : [],
        totp_enabled: enabled,
      };
    },

    async setupAuthenticator() {
      const email = usePrototypeStore.getState().account?.email || 'you@example.com';
      const uri = `otpauth://totp/Yueora:${encodeURIComponent(email)}?secret=${PROTOTYPE_TOTP_SECRET}&issuer=Yueora`;
      return {
        secret: PROTOTYPE_TOTP_SECRET,
        secret_formatted: PROTOTYPE_TOTP_SECRET_FORMATTED,
        uri,
        qr_code: generateTotpQrDataUrl(uri),
      };
    },

    async verify(code) {
      await verifyPrototypeTotp(code);
      return { authenticated: true };
    },

    async confirmAuthenticator(code) {
      await verifyPrototypeTotp(code);
      usePrototypeStore.getState().setMfaMethod('totp', true);
      usePrototypeStore.getState().addSecurityActivity({
        type: 'mfa',
        title: 'Two-factor authentication enabled',
        detail: 'Authenticator app activated',
      });
      return { success: true };
    },

    async removeMethod(method, code) {
      if (method !== 'totp') {
        throw new Error('Only authenticator-app two-factor authentication is supported.');
      }
      await verifyPrototypeTotp(code);
      usePrototypeStore.getState().setMfaMethod('totp', false);
      usePrototypeStore.getState().addSecurityActivity({
        type: 'mfa',
        title: 'Two-factor authentication disabled',
        detail: 'Authenticator app disabled',
      });
      return true;
    },
  };
}
