import { Link, Outlet, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import BrandHomeLink from '@/components/brand/BrandHomeLink';
import Logo from '@/components/brand/Logo';
import UserAccountMenu from '@/components/app-shell/UserAccountMenu';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { getSafeCommercialReturnTo } from '@/lib/commercialNavigation';

function resolveSettingsBackDestination(rawReturnTo) {
  const safe = getSafeCommercialReturnTo(rawReturnTo, '/practice');
  if (safe === '/settings' || safe.startsWith('/settings/')) {
    return '/practice';
  }
  return safe;
}

/**
 * SettingsShell — quiet authenticated shell for all /settings/* routes.
 * Isolates account/security configuration from AppShell's desktop product sidebar,
 * mobile bottom navigation, and global command search so Settings keeps one navigation system.
 */
export default function SettingsShell({ children = null }) {
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const account = usePrototypeStore((s) => s.account);
  const subscription = usePrototypeStore((s) => s.subscription);
  const plans = usePrototypeStore((s) => s.plans);

  const backDestination = resolveSettingsBackDestination(location.state?.returnTo);

  return (
    <div className="flex min-h-dvh flex-col bg-surface-canvas" data-qa="settings-shell">
      <header
        className="sticky top-0 z-20 border-b border-line-subtle/50 bg-surface-panel/95 backdrop-blur-sm"
        data-qa="settings-header"
      >
        <div className="mx-auto flex h-14 max-w-page-standard items-center justify-between gap-3 px-6 md:px-10">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <BrandHomeLink
              data-qa="settings-header-brand-link"
              className="min-h-control-xl md:min-h-control-md shrink-0 py-1"
            >
              <span className="sm:hidden">
                <Logo variant="mark" size="md" />
              </span>
              <span className="hidden sm:inline">
                <Logo variant="full" size="md" />
              </span>
            </BrandHomeLink>
            <span aria-hidden="true" className="text-ink-tertiary">/</span>
            <span className="truncate type-body-small font-medium text-ink-secondary">
              Settings
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button asChild intent="quiet" size="sm">
              <Link to={backDestination} data-qa="settings-back-to-yueora">
                <ArrowLeft aria-hidden="true" />
                <span className="hidden sm:inline">Back to Yueora</span>
                <span className="sm:hidden">Back</span>
              </Link>
            </Button>

            <UserAccountMenu
              side="bottom"
              align="end"
              user={user}
              account={account}
              subscription={subscription}
              plans={plans}
              isAuthenticated={isAuthenticated}
              logout={logout}
              menuScope="settings"
              touchMobile
              testId="settings-account-trigger"
              signOutTestId="settings-signout-button"
            />
          </div>
        </div>
      </header>

      <main id="main-content" className="min-h-0 flex-1">
        {children || <Outlet />}
      </main>
    </div>
  );
}
