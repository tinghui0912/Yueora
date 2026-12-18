import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2, RefreshCw } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import AuthShell from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Notice } from '@/components/patterns/Notice';
import { toast } from '@/components/ui/use-toast';
import { safeReturnTo } from '@/lib/authReturnTo';

/**
 * VerifyEmail — email-address verification step after registration.
 * Uses AuthShell (not ExternalShell) and safe same-origin returnTo resolution.
 * Accepts a 6-digit email verification code (separate from authenticator-app TOTP 2FA).
 */
export default function VerifyEmail() {
  const [params] = useSearchParams();
  const email = (params.get('email') || '').trim();
  const returnTo = safeReturnTo();
  const hasValidContext = Boolean(email && email.includes('@'));

  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const cooldownRef = useRef(null);

  useEffect(() => {
    if (cooldown > 0) {
      cooldownRef.current = setInterval(() => {
        setCooldown((c) => Math.max(0, c - 1));
      }, 1000);
      return () => clearInterval(cooldownRef.current);
    }
    return undefined;
  }, [cooldown]);

  if (!hasValidContext) {
    return (
      <AuthShell
        title="Verify your email"
        subtitle="Email verification required before continuing"
        dataQa="verify-email-shell"
        footer={
          <Link to="/login" className="text-brand font-medium hover:underline">
            Back to log in
          </Link>
        }
      >
        <div className="space-y-4" data-qa="verify-email-invalid">
          <Notice tone="danger" padding="sm" role="alert">
            Verification link is incomplete or expired.
          </Notice>
          <p className="type-body-small text-ink-secondary">
            Return to registration to create an account or request a new email verification code.
          </p>
          <Button asChild intent="primary" size="lg" className="w-full">
            <Link to="/register">Back to registration</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    if (code.length < 6) {
      setError('Enter the 6-digit code sent to your email.');
      return;
    }
    setError('');
    setVerifying(true);
    try {
      const result = await base44.auth.verifyOtp({ email, otpCode: code });
      if (result?.access_token) {
        base44.auth.setToken(result.access_token);
      }
      window.location.href = returnTo || '/';
    } catch (err) {
      setError(err?.message || 'Invalid or expired verification code. Try resending.');
    } finally {
      setVerifying(false);
    }
  };

  const resend = async () => {
    if (cooldown > 0) return;
    setSending(true);
    setError('');
    try {
      await base44.auth.resendOtp(email);
      toast({ title: 'Code sent', description: 'Check your email for the new 6-digit verification code.' });
      setCooldown(30);
    } catch (err) {
      setError(err?.message || 'Failed to resend code');
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthShell
      title="Check your email"
      subtitle={`We sent a 6-digit verification code to ${email}.`}
      dataQa="verify-email-shell"
      footer={
        <Link to="/login" className="text-brand font-medium hover:underline">
          Back to log in
        </Link>
      }
    >
      <div className="space-y-4" data-qa="verify-email-form-container">
        {error && (
          <Notice tone="danger" padding="sm" role="alert" className="type-caption" data-qa="verify-email-error">
            {error}
          </Notice>
        )}

        <form onSubmit={submit} className="space-y-4 text-left">
          <div className="space-y-1.5">
            <Label htmlFor="verify-email-code" className="type-label text-ink-primary">
              Verification code
            </Label>
            <Input
              id="verify-email-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={6}
              className="text-center font-mono"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                setError('');
              }}
              aria-invalid={Boolean(error)}
              placeholder="123456"
              autoFocus
              required
              data-qa="verify-email-code-input"
            />
          </div>
          <Button type="submit" intent="primary" size="lg" className="w-full" disabled={verifying || code.length < 6}>
            {verifying ? (
              <>
                <Loader2 className="mr-2 icon-sm animate-spin" aria-hidden="true" />
                Verifying…
              </>
            ) : (
              'Verify and continue'
            )}
          </Button>
        </form>

        <div className="flex items-center justify-center gap-2 type-body-small text-ink-secondary">
          {cooldown > 0 ? (
            <span className="text-ink-tertiary">Resend code in {cooldown}s</span>
          ) : (
            <Button type="button" intent="link" size="sm" onClick={resend} disabled={sending}>
              {sending ? (
                <>
                  <Loader2 className="icon-xs animate-spin" aria-hidden="true" />
                  Sending…
                </>
              ) : (
                <>
                  <RefreshCw className="icon-xs" aria-hidden="true" />
                  Resend code
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </AuthShell>
  );
}
