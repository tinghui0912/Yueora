import { Link, useLocation } from 'react-router-dom';
import { Search } from 'lucide-react';
import Logo from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import UserAccountMenu from '@/components/app-shell/UserAccountMenu';

/**
 * HelpCenterHeader — Shared Help Center and Contact Us top navigation.
 * Shows Yueora / Help Center identifier, optional Search Help on subpages,
 * Contact Us for both signed-in and guest visitors across desktop and mobile,
 * and UserAccountMenu or Sign in.
 */
export default function HelpCenterHeader() {
  const { user, isAuthenticated, logout } = useAuth();
  const account = usePrototypeStore((s) => s.account);
  const { pathname } = useLocation();
  const showSearchEntry = pathname.startsWith('/help/') && pathname !== '/help';

  return (
    <header
      className="sticky top-0 z-40 border-b border-line-subtle bg-surface-canvas backdrop-blur-xl"
      data-qa="help-center-header"
    >
      <nav
        aria-label="Help Center navigation"
        className="mx-auto flex h-16 md:h-20 max-w-7xl items-center justify-between gap-2 sm:gap-3 px-4 sm:px-6 md:px-10"
      >
        {/* Left: Yueora / Help Center identifier */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          <Link
            to="/"
            aria-label="Yueora home"
            data-qa="help-header-brand-link"
            className="inline-flex min-h-control-xl md:min-h-control-md shrink-0 items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <span className="sm:hidden">
              <Logo variant="mark" size="md" />
            </span>
            <span className="hidden sm:inline">
              <Logo variant="full" size="md" />
            </span>
          </Link>
          <span className="type-body-small text-ink-tertiary select-none" aria-hidden="true">
            /
          </span>
          <Link
            to="/help"
            data-qa="help-header-home-link"
            className="inline-flex min-h-control-xl md:min-h-control-md items-center truncate rounded-full type-body-small font-medium text-ink-primary transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Help Center
          </Link>
        </div>

        {/* Right: Search Help entry (on article subpages) + Contact Us (all users) + Back to Yueora / Sign in + Account Menu */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {showSearchEntry && (
            <Link
              to="/help#help-search"
              aria-label="Search Help"
              data-qa="help-header-search-link"
              className="inline-flex h-control-xl min-w-control-xl md:h-control-sm md:min-w-0 items-center justify-center gap-1.5 px-2 md:px-3 rounded-full type-body-small text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <Search aria-hidden="true" className="icon-sm shrink-0" />
              <span className="hidden sm:inline">Search Help</span>
            </Link>
          )}

          <Link
            to="/contact"
            data-qa="help-header-contact-link"
            className="inline-flex min-h-control-xl md:min-h-control-sm items-center whitespace-nowrap rounded-full px-2 sm:px-2.5 py-1.5 type-body-small text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Contact Us
          </Link>

          {isAuthenticated ? (
            <>
              <span className="hidden sm:inline-flex shrink-0">
                <Button asChild intent="quiet" size="sm">
                  <Link to="/practice" data-qa="help-header-open-yueora">
                    Back to Yueora
                  </Link>
                </Button>
              </span>
              <UserAccountMenu
                user={user}
                account={account}
                isAuthenticated={isAuthenticated}
                logout={logout}
                touchMobile
                testId="help-account-trigger"
                signOutTestId="help-signout-button"
              />
            </>
          ) : (
            <>
              <span className="sm:hidden shrink-0">
                <Button asChild intent="secondary" size="lg">
                  <Link to="/login" data-qa="help-header-login-link">
                    Sign in
                  </Link>
                </Button>
              </span>
              <span className="hidden sm:inline-flex shrink-0">
                <Button asChild intent="secondary" size="md">
                  <Link to="/login" data-qa="help-header-login-link">
                    Sign in
                  </Link>
                </Button>
              </span>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
