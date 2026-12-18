import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import BackLink from '@/components/patterns/BackLink';
import SettingsSection from '@/components/patterns/SettingsSection';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import TotpSetup from '@/components/auth/TotpSetup';
import TotpChallenge from '@/components/auth/TotpChallenge';
import { CodeField, TotpNotice } from '@/components/auth/TotpParts';
import GoogleIcon from '@/components/GoogleIcon';
import {
  clearActiveManagementSession,
  getActiveManagementSession,
  hasConfiguredLiveAuthBackend,
  mfaSession,
  setActiveManagementSession,
  signInToManageMfa,
  signInWithProvider,
} from '@/lib/authMfaFlow';
import { createPrototypeMfaSession } from '@/lib/prototypeMfaAdapter';

/**
 * TwoFactorSettings — /settings/security/two-factor.
 * Dedicated settings-level workflow for TOTP authenticator-app setup, replacement,
 * and removal. Preserves server reauthentication grants when live backend requires them.
 * Never exposes SMS/phone MFA or hard-coded recovery codes.
 */
export default function TwoFactorSettings() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const actionParam = params.get('action');

  const isLiveBackend = hasConfiguredLiveAuthBackend();
  const [session, setSession] = useState(() =>
    isLiveBackend ? getActiveManagementSession() : createPrototypeMfaSession()
  );
  const [reauthChallenge, setReauthChallenge] = useState(null);
  const [reauthEmail, setReauthEmail] = useState('');
  const [reauthPassword, setReauthPassword] = useState('');
  const [reauthError, setReauthError] = useState(null);
  const [reauthBusy, setReauthBusy] = useState(false);

  const [status, setStatus] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(Boolean(session));
  const [statusError, setStatusError] = useState(null);

  const [mode, setMode] = useState('auto'); // 'auto' | 'setup' | 'status' | 'just-enabled'
  const [disableOpen, setDisableOpen] = useState(false);
  const [disableCode, setDisableCode] = useState('');
  const [disableError, setDisableError] = useState(null);
  const [disableBusy, setDisableBusy] = useState(false);
  const [clearDevicesMsg, setClearDevicesMsg] = useState('');

  const loadStatus = useCallback(async (targetSession) => {
    if (!targetSession) return;
    setLoadingStatus(true);
    setStatusError(null);
    try {
      const next = await targetSession.status();
      setStatus(next);
      const totpEnabled = Boolean(next?.totp_enabled || next?.methods?.includes('totp'));
      if (totpEnabled && actionParam === 'disable') {
        setDisableOpen(true);
      }
      setMode((curr) => {
        if (curr === 'just-enabled') return 'just-enabled';
        return totpEnabled ? 'status' : 'setup';
      });
    } catch (err) {
      if (err?.mustSignInAgain && isLiveBackend) {
        clearActiveManagementSession();
        setSession(null);
      } else {
        setStatusError(err);
      }
    } finally {
      setLoadingStatus(false);
    }
  }, [actionParam, isLiveBackend]);

  useEffect(() => {
    if (session) {
      loadStatus(session);
    }
  }, [session, loadStatus]);

  const handlePasswordReauth = async (e) => {
    e.preventDefault();
    setReauthError(null);
    setReauthBusy(true);
    try {
      const res = await signInToManageMfa(reauthEmail, reauthPassword);
      setReauthPassword('');
      if (res?.mfa_management_token) {
        const nextSession = mfaSession(res);
        setActiveManagementSession(nextSession);
        setSession(nextSession);
      } else if (res?.mfa_session_token) {
        setReauthChallenge(res);
      }
    } catch (err) {
      setReauthError(err);
    } finally {
      setReauthBusy(false);
    }
  };

  const handleDisable = async (submittedCode = disableCode) => {
    if (!session || disableBusy || submittedCode.length < 6) return;
    setDisableError(null);
    setDisableBusy(true);
    try {
      await session.removeMethod('totp', submittedCode);
      setDisableOpen(false);
      setDisableCode('');
      if (actionParam) {
        const nextParams = new URLSearchParams(params);
        nextParams.delete('action');
        setParams(nextParams, { replace: true });
      }
      setMode('setup');
      await loadStatus(session);
      navigate('/settings/security');
    } catch (err) {
      if (err?.mustSignInAgain && isLiveBackend) {
        setDisableOpen(false);
        clearActiveManagementSession();
        setSession(null);
      } else {
        setDisableError(err);
        setDisableCode('');
      }
    } finally {
      setDisableBusy(false);
    }
  };

  const handleForgetDevices = async () => {
    if (!session?.forgetDevices) return;
    setClearDevicesMsg('');
    try {
      await session.forgetDevices('');
      setClearDevicesMsg('Remembered devices cleared.');
    } catch (err) {
      setStatusError(err);
    }
  };

  const totpEnabled = Boolean(status?.totp_enabled || status?.methods?.includes('totp'));

  if (!session) {
    return (
      <Surface asChild divided border="none" tone="panel" radius="none">
        <div data-qa="two-factor-settings-page">
          <div className="pb-4">
            <BackLink to="/settings/security" label="Back to Security" />
          </div>

          <SettingsSection
            title="Confirm your identity"
            desc="Reauthenticate before changing two-factor authentication settings."
          >
            {reauthChallenge ? (
              <div className="max-w-sm">
                <TotpChallenge
                  challenge={reauthChallenge}
                  returnTo="/settings/security/two-factor"
                  onVerified={(result) => {
                    const nextSession = mfaSession({
                      mfa_session_token: result?.mfa_management_token || reauthChallenge.mfa_session_token,
                      mfa_management_token: result?.mfa_management_token,
                    });
                    setActiveManagementSession(nextSession);
                    setReauthChallenge(null);
                    setSession(nextSession);
                  }}
                />
              </div>
            ) : (
              <div className="max-w-sm space-y-4">
                {reauthError && (
                  <Notice tone="danger" padding="sm" role="alert" className="type-caption">
                    {reauthError.message || 'Authentication failed. Please check your credentials.'}
                  </Notice>
                )}

                <Button
                  type="button"
                  intent="secondary"
                  size="md"
                  className="w-full"
                  onClick={() => signInWithProvider('google', '/settings/security/two-factor', { manage: true })}
                >
                  <GoogleIcon className="icon-sm mr-2" />
                  Continue with Google
                </Button>

                <form onSubmit={handlePasswordReauth} className="space-y-4">
                  <Field label="Email" htmlFor="reauth-email">
                    <Input
                      id="reauth-email"
                      type="email"
                      autoComplete="email"
                      value={reauthEmail}
                      onChange={(e) => setReauthEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                    />
                  </Field>
                  <Field label="Password" htmlFor="reauth-password">
                    <Input
                      id="reauth-password"
                      type="password"
                      autoComplete="current-password"
                      value={reauthPassword}
                      onChange={(e) => setReauthPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                    />
                  </Field>
                  <div className="flex items-center gap-3">
                    <Button type="submit" intent="primary" size="md" disabled={reauthBusy}>
                      {reauthBusy && <Loader2 className="icon-sm animate-spin" aria-hidden="true" />}
                      Continue
                    </Button>
                    <Button asChild intent="quiet" size="md">
                      <Link to="/settings/security">Cancel</Link>
                    </Button>
                  </div>
                </form>
              </div>
            )}
          </SettingsSection>
        </div>
      </Surface>
    );
  }

  return (
    <>
      <Surface asChild divided border="none" tone="panel" radius="none">
        <div data-qa="two-factor-settings-page">
          <div className="pb-4">
            <BackLink to="/settings/security" label="Back to Security" />
          </div>

          {loadingStatus && !status ? (
            <div className="flex justify-center py-8">
              <Loader2 className="icon-md animate-spin text-ink-secondary" aria-label="Loading two-factor status" />
            </div>
          ) : (
            <SettingsSection
              title="Two-factor authentication"
              desc="Protect your account with a 6-digit verification code from an authenticator app."
            >
              <TotpNotice
                error={statusError}
                onReauthenticate={isLiveBackend ? () => { clearActiveManagementSession(); setSession(null); } : undefined}
              />

              {mode === 'just-enabled' && (
                <div className="space-y-4" data-qa="two-factor-enabled-confirmation">
                  <Notice tone="muted" padding="md">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 aria-hidden="true" className="icon-md shrink-0 text-brand mt-0.5" />
                      <div className="space-y-1">
                        <p className="type-body-small font-medium text-ink-primary">
                          Two-factor authentication is enabled
                        </p>
                        <p className="type-body-small text-ink-secondary">
                          Your authenticator app will be required when signing in.
                        </p>
                      </div>
                    </div>
                  </Notice>
                  <Button asChild intent="primary" size="md">
                    <Link to="/settings/security">Back to Security</Link>
                  </Button>
                </div>
              )}

              {mode === 'setup' && (
                <TotpSetup
                  session={session}
                  heading={totpEnabled ? 'Replace authenticator app' : 'Set up authenticator app'}
                  submitLabel="Verify and enable"
                  onReauthenticate={isLiveBackend ? () => { clearActiveManagementSession(); setSession(null); } : undefined}
                  onBack={() => {
                    if (totpEnabled) setMode('status');
                    else navigate('/settings/security');
                  }}
                  onDone={async () => {
                    setMode('just-enabled');
                    await loadStatus(session);
                  }}
                />
              )}

              {mode === 'status' && totpEnabled && (
                <div className="space-y-5" data-qa="two-factor-enabled-panel">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck aria-hidden="true" className="icon-md text-brand shrink-0" />
                      <div>
                        <p className="type-body-small font-medium text-ink-primary">
                          Authenticator app
                        </p>
                        <p className="type-metadata text-ink-secondary" data-qa="two-factor-status-label">
                          Enabled · 6-digit authentication codes active
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        intent="secondary"
                        size="sm"
                        onClick={() => setMode('setup')}
                        data-qa="two-factor-replace-button"
                      >
                        Replace authenticator app
                      </Button>
                      <Button
                        type="button"
                        intent="danger"
                        size="sm"
                        onClick={() => {
                          setDisableCode('');
                          setDisableError(null);
                          setDisableOpen(true);
                        }}
                        data-qa="two-factor-disable-button"
                      >
                        Disable
                      </Button>
                    </div>
                  </div>

                  {!session.isPrototype && typeof session.forgetDevices === 'function' && (
                    <>
                      <Separator />
                      <div className="pt-4 flex flex-wrap items-center justify-between gap-3">
                        <p className="type-body-small text-ink-secondary">
                          Require a new 6-digit code on all previously remembered devices.
                        </p>
                        <Button type="button" intent="quiet" size="sm" onClick={handleForgetDevices}>
                          Clear remembered devices
                        </Button>
                      </div>
                    </>
                  )}

                  {clearDevicesMsg && (
                    <p className="type-body-small text-brand">{clearDevicesMsg}</p>
                  )}
                </div>
              )}
            </SettingsSection>
          )}
        </div>
      </Surface>

      <Dialog
        open={disableOpen}
        onOpenChange={(open) => {
          if (!open) {
            setDisableOpen(false);
            setDisableCode('');
            setDisableError(null);
          }
        }}
      >
        <DialogContent className="max-w-md" data-qa="two-factor-disable-dialog">
          <DialogHeader>
            <DialogTitle>Disable two-factor authentication?</DialogTitle>
            <DialogDescription>
              Enter the 6-digit code from your authenticator app to confirm removing two-factor protection.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <TotpNotice error={disableError} />
            <CodeField
              id="disable-totp-code"
              label="6-digit authentication code"
              value={disableCode}
              onChange={(val) => {
                setDisableCode(val);
                if (disableError) setDisableError(null);
              }}
              onComplete={handleDisable}
              hasError={Boolean(disableError)}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              intent="secondary"
              size="md"
              disabled={disableBusy}
              onClick={() => setDisableOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              intent="danger"
              size="md"
              disabled={disableBusy || disableCode.length < 6}
              onClick={() => handleDisable()}
              data-qa="two-factor-disable-confirm"
            >
              {disableBusy && <Loader2 className="icon-sm animate-spin" aria-hidden="true" />}
              Disable
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
