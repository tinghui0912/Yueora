import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Checkbox } from '@/components/ui/checkbox';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { Label } from '@/components/ui/label';
import { Notice } from '@/components/patterns/Notice';
import { safeReturnTo } from '@/lib/authReturnTo';

/**
 * Six-digit authenticator code input field with numeric keyboard & OTP autocomplete.
 */
export function CodeField({
  id = 'totp-code',
  label = '6-digit authentication code',
  value,
  onChange,
  onComplete = undefined,
  hasError = false,
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="block text-center type-label text-ink-primary">
        {label}
      </Label>
      <InputOTP
        id={id}
        maxLength={6}
        inputMode="numeric"
        autoFocus
        autoComplete="one-time-code"
        value={value}
        containerClassName="justify-center"
        aria-invalid={hasError || undefined}
        onChange={(raw) => {
          const next = String(raw || '').replace(/\D/g, '').slice(0, 6);
          onChange(next);
          if (next.length === 6) onComplete?.(next);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onComplete) {
            e.preventDefault();
            onComplete(value);
          }
        }}
      >
        <InputOTPGroup>
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <InputOTPSlot
              key={index}
              index={index}
              className={hasError ? 'border-danger' : undefined}
            />
          ))}
        </InputOTPGroup>
      </InputOTP>
    </div>
  );
}

/**
 * Copies the manual TOTP setup secret key cleanly to the clipboard.
 */
export function CopyKeyButton({ text, wide = false }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard?.writeText(String(text || '').replace(/\s/g, ''));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (wide) {
    return (
      <Button type="button" intent="secondary" size="lg" className="w-full" onClick={copy}>
        {copied ? 'Copied' : 'Copy key'}
      </Button>
    );
  }

  return (
    <IconButton
      icon={copied ? Check : Copy}
      label={copied ? 'Copied setup key' : 'Copy setup key'}
      tone="quiet"
      size="sm"
      onClick={copy}
    />
  );
}

/**
 * Accessible alert banner for two-factor authentication errors and expired sessions.
 */
export function TotpNotice({ error, signInPath = '/login', onReauthenticate = undefined }) {
  if (!error) return null;
  const returnTo = safeReturnTo();

  return (
    <Notice tone="danger" padding="sm" role="alert" className="type-caption text-center" data-qa="totp-error-notice">
      {error.mustSignInAgain ? (
        onReauthenticate ? (
          <span>
            Your verification session expired.{' '}
            <Button type="button" intent="link" size="xs" onClick={onReauthenticate}>
              Verify identity again
            </Button>
          </span>
        ) : (
          <span>
            This verification session has expired.{' '}
            <a
              href={signInPath + (returnTo !== '/' ? `?returnTo=${encodeURIComponent(returnTo)}` : '')}
              className="font-medium underline"
            >
              Sign in again
            </a>
          </span>
        )
      ) : (
        error.message || 'Invalid verification code. Please try again.'
      )}
    </Notice>
  );
}

/**
 * Remember-device toggle using canonical Checkbox primitive.
 */
export function RememberDevice({ checked, onChange }) {
  return (
    <label
      htmlFor="remember-device-checkbox"
      className="flex items-center justify-center gap-2 cursor-pointer type-body-small text-ink-secondary"
    >
      <Checkbox
        id="remember-device-checkbox"
        checked={checked}
        onCheckedChange={(val) => onChange(Boolean(val))}
      />
      <span>Remember this device</span>
    </label>
  );
}

export function isTouchDevice() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);
}
