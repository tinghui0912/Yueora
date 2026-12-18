import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import TotpSetup from '@/components/auth/TotpSetup';
import { CodeField, RememberDevice, TotpNotice } from '@/components/auth/TotpParts';
import { finishSignIn, mfaSession } from '@/lib/authMfaFlow';
import { createPrototypeMfaSession } from '@/lib/prototypeMfaAdapter';
import { useAuth } from '@/lib/AuthContext';

/**
 * TotpChallenge — TOTP-only sign-in challenge rendered inside AuthShell at /mfa.
 * Supports verifying a 6-digit authenticator code or completing required TOTP enrollment
 * when policy enforces it during login. Never offers SMS, phone, or multi-method pickers.
 */
export default function TotpChallenge({ challenge, returnTo = '/practice', onVerified = undefined }) {
  const { loginViaDemo } = useAuth();
  const navigate = useNavigate();
  const isPrototype = Boolean(challenge?.mode === 'prototype');

  const session = useMemo(
    () => (isPrototype ? createPrototypeMfaSession() : mfaSession(challenge)),
    [challenge, isPrototype]
  );

  const [code, setCode] = useState('');
  const [remember, setRemember] = useState(Boolean(session?.supportsRememberDevice));
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const loginBackHref = returnTo && returnTo !== '/'
    ? `/login?returnTo=${encodeURIComponent(returnTo)}`
    : '/login';

  const completeAuth = (result) => {
    if (onVerified) {
      onVerified(result);
      return;
    }
    if (isPrototype) {
      if (import.meta.env.DEV) {
        loginViaDemo(challenge.email);
        navigate(returnTo || '/practice', { replace: true });
      }
      return;
    }
    if (result?.access_token) {
      finishSignIn(result.access_token, returnTo || '/practice');
    }
  };

  if (challenge?.next_step === 'enroll') {
    return (
      <div className="session-record-block" data-qa="totp-challenge-enroll">
        <TotpSetup
          session={session}
          heading="Set up your authenticator app"
          submitLabel="Verify and continue"
          signInPath="/login"
          onDone={completeAuth}
        />
        <div className="mt-4 text-center">
          <Link to={loginBackHref} className="type-body-small text-ink-secondary hover:text-ink-primary hover:underline">
            Back to log in
          </Link>
        </div>
      </div>
    );
  }

  const verify = async (value = code) => {
    if (busy || !value || value.length < 6) return;
    setError(null);
    setBusy(true);
    try {
      const result = isPrototype
        ? await session.verify(value)
        : await session.verify(value, remember);
      completeAuth(result);
    } catch (err) {
      setError(err);
      setCode('');
      setBusy(false);
    }
  };

  return (
    <div className="session-record-block space-y-4" data-qa="totp-challenge-form">
      <TotpNotice error={error} signInPath="/login" />

      <CodeField
        id="mfa-code"
        label="6-digit authentication code"
        value={code}
        onChange={(next) => {
          setCode(next);
          if (error) setError(null);
        }}
        onComplete={verify}
        hasError={Boolean(error)}
      />

      {Boolean(session?.supportsRememberDevice) && (
        <RememberDevice checked={remember} onChange={setRemember} />
      )}

      <Button
        type="button"
        intent="primary"
        size="lg"
        className="w-full"
        disabled={busy || code.length < 6}
        onClick={() => verify()}
        data-qa="totp-challenge-submit"
      >
        {busy && <Loader2 className="icon-sm animate-spin" aria-hidden="true" />}
        {busy ? 'Verifying…' : 'Continue'}
      </Button>

      <div className="text-center">
        <Link
          to={loginBackHref}
          className="type-body-small text-ink-secondary hover:text-ink-primary hover:underline"
          data-qa="totp-back-to-login"
        >
          Back to log in
        </Link>
      </div>
    </div>
  );
}
