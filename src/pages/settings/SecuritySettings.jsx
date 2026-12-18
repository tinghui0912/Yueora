import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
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

/**
 * SecuritySettings — /settings/security.
 * Displays password settings, Two-factor authentication (TOTP authenticator app) entry point,
 * active sessions, and security activity. TOTP enrollment/management lives on /settings/security/two-factor.
 */
export default function SecuritySettings() {
  const account = usePrototypeStore((s) => s.account);
  const signOutSession = usePrototypeStore((s) => s.signOutSession);
  const signOutAllOtherSessions = usePrototypeStore((s) => s.signOutAllOtherSessions);

  const twoFactorEnabled = Boolean(account?.mfa?.totp);
  const [pwSaved, setPwSaved] = useState(false);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');

  const changePw = (e) => {
    e.preventDefault();
    setPwSaved(true);
    setCurPw('');
    setNewPw('');
    setTimeout(() => setPwSaved(false), 1500);
  };

  const sessions = account?.sessions || [];
  const otherSessions = sessions.filter((s) => !s.current);
  const activity = account?.securityActivity || [];

  return (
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
          desc="Use an authenticator app to protect your account with a second verification step."
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck
                aria-hidden="true"
                className={
                  twoFactorEnabled ? 'icon-md text-brand shrink-0' : 'icon-md text-ink-secondary shrink-0'
                }
              />
              <div>
                <p className="type-body-small font-medium text-ink-primary" data-qa="security-2fa-status">
                  {twoFactorEnabled ? 'Enabled' : 'Disabled'}
                </p>
                {twoFactorEnabled && (
                  <p className="type-metadata text-ink-secondary">
                    Authenticator app
                  </p>
                )}
              </div>
            </div>

            {twoFactorEnabled ? (
              <div className="flex items-center gap-2">
                <Button asChild intent="secondary" size="sm">
                  <Link to="/settings/security/two-factor" data-qa="security-manage-2fa-button">
                    Manage
                  </Link>
                </Button>
                <Button asChild intent="quiet" size="sm">
                  <Link to="/settings/security/two-factor?action=disable" data-qa="security-disable-2fa-button">
                    Disable
                  </Link>
                </Button>
              </div>
            ) : (
              <Button asChild intent="primary" size="sm">
                <Link to="/settings/security/two-factor" data-qa="security-enable-2fa-button">
                  Set up two-factor authentication
                </Link>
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
            {activity.length > 0 ? (
              activity.slice(0, 5).map((item) => (
                <li key={item.id} className="flex justify-between gap-4">
                  <span className="text-ink-primary">{item.title}</span>
                  <span className="type-caption text-ink-secondary">{item.timestamp}</span>
                </li>
              ))
            ) : (
              <>
                <li className="flex justify-between gap-4">
                  <span className="text-ink-primary">New sign-in on Chrome</span>
                  <span className="type-caption text-ink-secondary">1 day ago</span>
                </li>
                <li className="flex justify-between gap-4">
                  <span className="text-ink-primary">Password updated</span>
                  <span className="type-caption text-ink-secondary">2 weeks ago</span>
                </li>
              </>
            )}
          </ul>
        </SettingsSection>
      </div>
    </Surface>
  );
}
