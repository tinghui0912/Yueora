import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '@/components/auth/AuthShell';
import TotpChallenge from '@/components/auth/TotpChallenge';
import RouteLoading from '@/components/patterns/RouteLoading';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { Button } from '@/components/ui/button';
import {
  consumePendingMfaChallenge,
  finishSignIn,
  mfaSession,
  resumeMfa,
  setActiveManagementSession,
} from '@/lib/authMfaFlow';
import { safeReturnTo } from '@/lib/authReturnTo';

/**
 * /mfa — TOTP two-factor authentication sign-in challenge route only.
 * Completes a pending password or OAuth/SSO TOTP challenge inside AuthShell.
 * Direct access without a valid verification session renders an expired-session notice
 * with a safe route back to /login (never a secondary login or settings manager).
 */
export default function Mfa() {
  const navigate = useNavigate();
  const rawReturnTo = safeReturnTo();
  const destination = rawReturnTo && rawReturnTo !== '/' && rawReturnTo !== '/login' ? rawReturnTo : '/practice';
  const [challenge, setChallenge] = useState(() => consumePendingMfaChallenge());
  const [resuming, setResuming] = useState(() => !challenge);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (challenge) {
      setResuming(false);
      return;
    }

    resumeMfa()
      .then((result) => {
        if (result?.mfa_management_token && destination.startsWith('/settings/security')) {
          setActiveManagementSession(mfaSession(result));
          navigate(destination, { replace: true });
          return;
        }
        if (result?.access_token) {
          finishSignIn(result.access_token, destination);
          return;
        }
        if (result) {
          setChallenge(result);
        }
        setResuming(false);
      })
      .catch((err) => {
        setError(err);
        setResuming(false);
      });
  }, [challenge, destination, navigate]);

  if (resuming) {
    return (
      <Surface tone="canvas" border="none" radius="none" padding="none" className="flex min-h-dvh items-center justify-center px-4">
        <RouteLoading message="Checking verification session…" />
      </Surface>
    );
  }

  if (!challenge) {
    return (
      <AuthShell
        title="Verification session expired"
        subtitle="A valid two-factor sign-in challenge is required to continue."
        dataQa="mfa-expired-shell"
      >
        <div className="space-y-4" data-qa="mfa-expired-state">
          <Notice tone="danger" padding="sm" role="alert">
            {error?.message || 'This verification session has expired. Sign in again to continue.'}
          </Notice>
          <Button asChild intent="primary" size="lg" className="w-full">
            <Link to="/login" data-qa="mfa-back-to-login">Back to log in</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  const isEnroll = challenge.next_step === 'enroll';

  return (
    <AuthShell
      title={isEnroll ? 'Set up two-factor authentication' : 'Two-factor authentication'}
      subtitle={
        isEnroll
          ? 'Your account requires an authenticator app before completing sign-in.'
          : 'Enter the 6-digit code from your authenticator app.'
      }
      dataQa="mfa-challenge-shell"
    >
      <TotpChallenge challenge={challenge} returnTo={destination} />
    </AuthShell>
  );
}
