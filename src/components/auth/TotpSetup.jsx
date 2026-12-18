import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/patterns/Surface';
import { CodeField, CopyKeyButton, TotpNotice, isTouchDevice } from '@/components/auth/TotpParts';
import { generateTotpQrDataUrl } from '@/lib/totpQr';

const FULL_CODE_ERROR = 'Enter the full 6-digit code from your authenticator app.';

function formatSecret(secret) {
  if (!secret) return '';
  return String(secret)
    .replace(/\s+/g, '')
    .replace(/(.{4})/g, '$1 ')
    .trim();
}

/**
 * TotpSetup — dedicated authenticator-app (TOTP) setup wizard.
 * Shared across Settings -> Security -> Two-factor authentication and
 * server-enforced sign-in enrollment. Contains zero SMS or phone MFA UI.
 */
export default function TotpSetup({
  session,
  onDone,
  onBack = undefined,
  signInPath = '/login',
  onReauthenticate = undefined,
  heading = 'Set up two-factor authentication',
  submitLabel = 'Verify',
}) {
  const [setup, setSetup] = useState(null);
  const [step, setStep] = useState('qr'); // 'qr' | 'verify'
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  const run = async (action, onError) => {
    setBusy(true);
    try {
      return await action();
    } catch (err) {
      onError(err);
      return null;
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!session || started.current) return;
    started.current = true;
    run(() => session.setupAuthenticator(), setError).then((result) => {
      if (!result) return;
      const qrSrc = result.qr_code || (result.uri ? generateTotpQrDataUrl(result.uri) : '');
      const secretFormatted = result.secret_formatted || formatSecret(result.secret);
      setSetup({
        ...result,
        qr_code: qrSrc,
        secret_formatted: secretFormatted,
      });
    });
  }, [session]);

  const confirm = async (value = code) => {
    if (busy) return;
    if (!value || value.length < 6) {
      setFieldError(FULL_CODE_ERROR);
      return;
    }
    setFieldError('');
    setError(null);
    const result = await run(
      () => session.confirmAuthenticator(value),
      (err) => {
        if (err?.mustSignInAgain) setError(err);
        else setFieldError(err?.message || 'Invalid verification code. Try again.');
      }
    );
    if (result) onDone?.(result);
  };

  const backToQr = () => {
    setStep('qr');
    setCode('');
    setFieldError('');
    setError(null);
  };

  if (step === 'qr') {
    return (
      <div className="space-y-5" data-qa="totp-setup-qr-step">
        <div className="space-y-1">
          <h2 className="type-section-title text-ink-primary">{heading}</h2>
          <p className="type-body-small text-ink-secondary">
            Scan the QR code below with an authenticator app such as 1Password, Google Authenticator, or Authy.
          </p>
        </div>

        <TotpNotice error={error} signInPath={signInPath} onReauthenticate={onReauthenticate} />

        {!setup && !error && (
          <div className="flex justify-center py-6">
            <Loader2 className="icon-md animate-spin text-ink-secondary" aria-label="Loading authenticator setup" />
          </div>
        )}

        {setup && (
          isTouchDevice() ? (
            <div className="space-y-3 type-body-small text-ink-primary">
              <ol className="list-decimal pl-5 space-y-1 text-ink-secondary">
                <li>Copy the setup key below.</li>
                <li>Open your authenticator app, add a new account, and paste the key.</li>
                <li>Continue to enter the 6-digit authentication code shown in the app.</li>
              </ol>
              {setup.secret_formatted && (
                <Surface tone="canvas" padding="sm" radius="control">
                  {/* ds-allow: monospace TOTP setup secret letter-spacing */}
                  <code className="block text-center font-mono font-medium tracking-wider break-all text-ink-primary">
                    {setup.secret_formatted}
                  </code>
                </Surface>
              )}
              {setup.secret_formatted && <CopyKeyButton text={setup.secret_formatted} wide />}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 text-center">
              {setup.qr_code && (
                <Surface tone="panel" padding="sm" radius="control" data-qa="totp-qr-container">
                  <img
                    src={setup.qr_code}
                    alt="QR code for authenticator app setup"
                    className="h-36 w-36"
                    data-qa="totp-qr-image"
                  />
                </Surface>
              )}
              {setup.secret_formatted && (
                <div className="space-y-1">
                  <p className="type-metadata text-ink-secondary">
                    Can&apos;t scan the QR code? Enter this setup key manually:
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {/* ds-allow: monospace TOTP setup secret letter-spacing */}
                    <code
                      className="font-mono type-body-small font-medium tracking-wider break-all text-ink-primary"
                      data-qa="totp-manual-secret"
                    >
                      {setup.secret_formatted}
                    </code>
                    <CopyKeyButton text={setup.secret_formatted} />
                  </div>
                </div>
              )}
            </div>
          )
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {onBack && (
            <Button type="button" intent="secondary" size="md" disabled={busy} onClick={onBack}>
              Cancel
            </Button>
          )}
          <Button
            type="button"
            intent="primary"
            size="md"
            disabled={busy || !setup}
            onClick={() => setStep('verify')}
            data-qa="totp-setup-continue"
          >
            Continue
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5" data-qa="totp-setup-verify-step">
      <div className="space-y-1">
        <h2 className="type-section-title text-ink-primary">Confirm your authenticator app</h2>
        <p className="type-body-small text-ink-secondary">
          Enter the 6-digit authentication code generated by your authenticator app. Codes refresh every 30 seconds.
        </p>
      </div>

      <TotpNotice error={error} signInPath={signInPath} onReauthenticate={onReauthenticate} />

      <div className="flex flex-col items-center gap-2 py-1">
        <CodeField
          id="totp-setup-code"
          label="Verification code"
          value={code}
          onChange={(val) => {
            setCode(val);
            setFieldError('');
          }}
          onComplete={confirm}
          hasError={Boolean(fieldError)}
        />
        {fieldError && (
          <p role="alert" className="type-caption text-danger" data-qa="totp-setup-field-error">
            {fieldError}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        <Button type="button" intent="secondary" size="md" disabled={busy} onClick={backToQr}>
          Back
        </Button>
        <Button
          type="button"
          intent="primary"
          size="md"
          disabled={busy || code.length < 6}
          onClick={() => confirm()}
          data-qa="totp-setup-verify"
        >
          {busy && <Loader2 className="icon-sm animate-spin" aria-hidden="true" />}
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
