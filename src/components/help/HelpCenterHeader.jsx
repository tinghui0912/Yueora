import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import BrandHomeLink from '@/components/brand/BrandHomeLink';
import Logo from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { MarketingButton } from '@/components/public/MarketingButton';
import { HelpHeaderSearch } from '@/components/help/HelpHeaderSearch';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import UserAccountMenu from '@/components/app-shell/UserAccountMenu';

/**
 * HelpCenterHeader — Shared Help Center top navigation aligned with Marketing Shell header styling.
 * Shows Yueora / Help Center identifier, inline live Help article search on article subpages,
 * Back to Yueora, and UserAccountMenu or Sign in.
 */
export default function HelpCenterHeader() {
  const { user, isAuthenticated, logout } = useAuth();
  const account = usePrototypeStore((s) => s.account);
  const { pathname } = useLocation();
  const showSearchEntry = pathname.startsWith('/help/') && pathname !== '/help';
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  useEffect(() => {
    setMobileSearchOpen(false);
  }, [pathname]);

  return (
    <header
      className="sticky top-0 z-40 border-b border-line-subtle bg-surface-panel/95 backdrop-blur-xl"
      data-qa="help-center-header"
    >
      <nav
        aria-label="Help Center navigation"
        className="flex h-16 lg:h-20 w-full items-center justify-between gap-2 sm:gap-3 px-4 sm:px-6 lg:px-10 xl:px-20"
      >
        {/* Left: Yueora / Help Center identifier (PublicHeader lg brand scale) */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          <BrandHomeLink
            data-qa="help-header-brand-link"
            className="min-h-control-xl md:min-h-control-md shrink-0 rounded-full py-1"
          >
            <span className="sm:hidden">
              <Logo variant="mark" size="md" />
            </span>
            <span className="hidden sm:inline">
              <Logo variant="full" size="lg" />
            </span>
          </BrandHomeLink>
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

        {/* Right: Direct inline Help search (article subpages) + Back to Yueora / Sign in + Account Menu */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {showSearchEntry && (
            <>
              <div className="hidden md:block">
                <HelpHeaderSearch variant="desktop" />
              </div>
              <div className="md:hidden">
                <IconButton
                  type="button"
                  icon={mobileSearchOpen ? X : Search}
                  label={mobileSearchOpen ? 'Close Help search' : 'Search Help articles'}
                  tone="quiet"
                  size="lg"
                  aria-expanded={mobileSearchOpen}
                  onClick={() => setMobileSearchOpen((prev) => !prev)}
                  data-qa="help-header-search-toggle"
                />
              </div>
            </>
          )}

          {isAuthenticated ? (
            <>
              <span className="hidden sm:inline-flex shrink-0">
                <MarketingButton asChild intent="quiet" size="md">
                  <Link to="/practice" data-qa="help-header-open-yueora">
                    Back to Yueora
                  </Link>
                </MarketingButton>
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
                <MarketingButton asChild intent="secondary" size="md">
                  <Link to="/login" data-qa="help-header-login-link">
                    Sign in
                  </Link>
                </MarketingButton>
              </span>
            </>
          )}
        </div>
      </nav>

      {showSearchEntry && mobileSearchOpen && (
        <div className="border-t border-line-subtle bg-surface-panel px-4 py-3 sm:px-6 md:hidden">
          <HelpHeaderSearch
            variant="mobile"
            autoFocus
            onSelectArticle={() => setMobileSearchOpen(false)}
          />
        </div>
      )}
    </header>
  );
}
