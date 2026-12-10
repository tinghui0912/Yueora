import { useState } from 'react';
import {
  Check,
  Copy,
  Monitor,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import SettingsSection from '@/components/patterns/SettingsSection';
import { Surface } from '@/components/patterns/Surface';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const recoveryCodes = [
  'A1B2-C3D4',
  'E5F6-G7H8',
  'I9J0-K1L2',
  'M3N4-O5P6',
  'Q7R8-S9T0',
  'U1V2-W3X4',
];

export default function SecuritySettings() {
  const account = usePrototypeStore((s) => s.account);
  const signOutSession = usePrototypeStore((s) => s.signOutSession);
  const signOutAllOtherSessions = usePrototypeStore((s) => s.signOutAllOtherSessions);
  const setMfaMethod = usePrototypeStore((s) => s.setMfaMethod);

  const twoFactor = Boolean(account?.mfa?.totp);
  const [pwSaved, setPwSaved] = useState(false);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [setupStep, setSetupStep] = useState(0); // 0 closed, 1 qr, 2 otp, 3 codes
  const [otp, setOtp] = useState('');
  const [copied, setCopied] = useState(false);

  const changePw = (e) => {
    e.preventDefault();
    setPwSaved(true);
    setCurPw('');
    setNewPw('');
    setTimeout(() => setPwSaved(false), 1500);
  };

  const startEnable = () => setSetupStep(1);
  const cancelSetup = () => {
    setSetupStep(0);
    setOtp('');
  };
  const verifyOtp = () => setSetupStep(3);
  const finishSetup = () => {
    setMfaMethod?.('totp', true);
    setSetupStep(0);
    setOtp('');
  };
  const disable = () => setMfaMethod?.('totp', false);

  const copyCodes = () => {
    navigator.clipboard?.writeText(recoveryCodes.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const sessions = account?.sessions || [];
  const otherSessions = sessions.filter((s) => !s.current);

  return (
    <>
      <Surface asChild divided border="none" tone="panel" radius="none">
        <div data-qa="security-settings-page">
          <SettingsSection
            title="Password"
            desc="Choose a strong password you don't use elsewhere."
          >
            <form onSubmit={changePw} className="max-w-sm space-y-4">
              <Field label="Current password" htmlFor="cur">
                <Input
                  id="cur"
                  type="password"
                  value={curPw}
                  onChange={(e) => setCurPw(e.target.value)}
                  placeholder="••••••••"
                />
              </Field>
              <Field label="New password" htmlFor="new">
                <Input
                  id="new"
                  type="password"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                />
              </Field>
              <div className="flex items-center gap-3">
                <Button type="submit" intent="primary" size="md">
                  Update password
                </Button>
                {pwSaved && (
                  <span className="type-body-small text-brand">Updated</span>
                )}
              </div>
            </form>
          </SettingsSection>

          <SettingsSection
            title="Two-factor authentication"
            desc="Add an extra layer of security to your account."
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className={
                    twoFactor ? 'icon-md text-brand' : 'icon-md text-ink-secondary'
                  }
                />
                <span
                  className="type-body-small text-ink-primary"
                  data-qa="security-2fa-status"
                >
                  {twoFactor ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              {twoFactor ? (
                <Button
                  type="button"
                  intent="secondary"
                  size="sm"
                  onClick={disable}
                  data-qa="security-disable-2fa-button"
                >
                  Disable
                </Button>
              ) : (
                <Button
                  type="button"
                  intent="primary"
                  size="sm"
                  onClick={startEnable}
                  data-qa="security-enable-2fa-button"
                >
                  Enable 2FA
                </Button>
              )}
            </div>
          </SettingsSection>

          <SettingsSection
            title="Active sessions"
            desc="Devices currently signed in to your account."
          >
            <Surface divided border="none" tone="panel" radius="none" padding="none">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex items-center gap-3">
                    {s.device?.includes('iPhone') ? (
                      <Smartphone className="icon-md text-ink-secondary shrink-0" />
                    ) : (
                      <Monitor className="icon-md text-ink-secondary shrink-0" />
                    )}
                    <div>
                      <p className="type-body-small font-medium text-ink-primary">
                        {s.device} · {s.browser}
                      </p>
                      <p className="type-caption text-ink-secondary">
                        {s.location}
                      </p>
                    </div>
                  </div>
                  {s.current ? (
                    <span className="type-caption text-brand shrink-0">
                      This device
                    </span>
                  ) : (
                    <Button
                      type="button"
                      intent="quiet"
                      size="sm"
                      onClick={() => signOutSession(s.id)}
                    >
                      Sign out
                    </Button>
                  )}
                </div>
              ))}
            </Surface>
            {otherSessions.length > 0 && (
              <Button
                type="button"
                intent="secondary"
                size="sm"
                className="mt-3"
                onClick={signOutAllOtherSessions}
              >
                Sign out all other sessions
              </Button>
            )}
          </SettingsSection>

          <SettingsSection
            title="Security activity"
            desc="Recent sign-ins and account changes."
          >
            <ul className="space-y-2 type-body-small">
              <li className="flex justify-between gap-4">
                <span className="text-ink-primary">New sign-in on Chrome</span>
                <span className="type-caption text-ink-secondary">1 day ago</span>
              </li>
              <li className="flex justify-between gap-4">
                <span className="text-ink-primary">Password updated</span>
                <span className="type-caption text-ink-secondary">2 weeks ago</span>
              </li>
            </ul>
          </SettingsSection>
        </div>
      </Surface>

      {/* 2FA setup dialog */}
      <Dialog open={setupStep > 0} onOpenChange={(o) => !o && cancelSetup()}>
        <DialogContent className="max-w-md" data-qa="security-2fa-dialog">
          <DialogHeader>
            <DialogTitle>
              {setupStep === 1
                ? 'Set up 2FA'
                : setupStep === 2
                  ? 'Enter code'
                  : 'Save recovery codes'}
            </DialogTitle>
          </DialogHeader>
          {setupStep === 1 && (
            <div className="space-y-3">
              <p className="type-body-small text-ink-secondary">
                Scan this QR code with an authenticator app like Authy or 1Password.
              </p>
              <Surface
                tone="canvas"
                radius="control"
                className="mx-auto flex h-40 w-40 items-center justify-center"
              >
                <span className="type-caption text-ink-secondary">QR code</span>
              </Surface>
              <DialogFooter>
                <Button
                  type="button"
                  intent="primary"
                  size="md"
                  onClick={() => setSetupStep(2)}
                  data-qa="security-2fa-next-button"
                >
                  Next
                </Button>
              </DialogFooter>
            </div>
          )}
          {setupStep === 2 && (
            <div className="space-y-3">
              <p className="type-body-small text-ink-secondary">
                Enter the 6-digit code from your app.
              </p>
              <Field label="6-digit verification code" htmlFor="security-2fa-otp">
                <Input
                  id="security-2fa-otp"
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="123456"
                  inputMode="numeric"
                  data-qa="security-2fa-otp-input"
                />
              </Field>
              <DialogFooter>
                <Button
                  type="button"
                  intent="secondary"
                  size="md"
                  onClick={cancelSetup}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  intent="primary"
                  size="md"
                  onClick={verifyOtp}
                  disabled={otp.length < 6}
                  data-qa="security-2fa-verify-button"
                >
                  Verify
                </Button>
              </DialogFooter>
            </div>
          )}
          {setupStep === 3 && (
            <div className="space-y-3">
              <p className="type-body-small text-ink-secondary">
                Save these one-time recovery codes somewhere safe. You can use them
                if you lose your device.
              </p>
              <Surface tone="canvas" padding="sm" radius="control">
                <div className="space-y-1 font-mono type-body-small text-ink-primary">
                  {recoveryCodes.map((c) => (
                    <div key={c}>{c}</div>
                  ))}
                </div>
              </Surface>
              <Button
                type="button"
                intent="secondary"
                size="sm"
                onClick={copyCodes}
                className="w-full"
              >
                {copied ? (
                  <>
                    <Check className="icon-xs text-brand" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="icon-xs" />
                    <span>Copy codes</span>
                  </>
                )}
              </Button>
              <DialogFooter>
                <Button
                  type="button"
                  intent="primary"
                  size="md"
                  onClick={finishSetup}
                  data-qa="security-2fa-finish-button"
                >
                  I&apos;ve saved them — finish
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
