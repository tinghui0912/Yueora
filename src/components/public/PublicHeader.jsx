import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cva } from 'class-variance-authority';
import { ChevronDown, Menu, X } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import PublicMobileMenu from '@/components/external/PublicMobileMenu';
import UserAccountMenu from '@/components/app-shell/UserAccountMenu';
import BrandHomeLink from '@/components/brand/BrandHomeLink';
import { MarketingButton } from '@/components/public/MarketingButton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const PRODUCT_SECTIONS = [
  { label: 'The Lifecycle', hash: '#lifecycle' },
  { label: 'Practice Stand', hash: '#practice' },
  { label: 'Repertoire', hash: '#repertoire' },
  { label: 'Preserved Takes', hash: '#performances' },
];

const headerNavLinkVariants = cva(
  'whitespace-nowrap rounded-control px-3 py-2 type-body-small font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
  {
    variants: {
      active: {
        true: 'text-brand',
        false: 'text-ink-primary hover:text-brand',
      },
    },
    defaultVariants: {
      active: false,
    },
  }
);

/**
 * PublicHeader — Fixed top marketing navigation inspired by Margin's Header grammar:
 * left-aligned primary links beside the brand mark, right-aligned action CTAs,
 * generous top breathing room at rest, and a crisp white/panel sticky bar after scroll.
 */
export default function PublicHeader() {
  const { isAuthenticated, user, logout } = useAuth();
  const account = usePrototypeStore((s) => s.account);
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isHome = location.pathname === '/';
  const isAbout = location.pathname === '/about';
  const isPricing = location.pathname === '/pricing';
  const isHelp = location.pathname === '/help' || location.pathname.startsWith('/help/');
  const isContact = location.pathname === '/contact';

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  return (
    <header
      data-qa="public-header"
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-300',
        scrolled || mobileOpen
          ? 'border-b border-line-subtle bg-surface-panel/95 backdrop-blur-xl'
          : 'border-b border-transparent bg-transparent'
      )}
    >
      <nav
        aria-label="Primary navigation"
        className={cn(
          'flex w-full items-center px-4 sm:px-6 lg:px-10 xl:px-20 transition-all duration-300',
          scrolled || mobileOpen ? 'h-16 lg:h-20' : 'h-20 lg:h-24'
        )}
      >
        {/* Brand Logo (Left Anchor — Margin scale via size="lg") */}
        <BrandHomeLink
          variant="full"
          size="lg"
          data-qa="public-header-brand-link"
          className="mr-6 shrink-0 rounded-full py-1 lg:mr-10 xl:mr-12"
        />

        {/* Margin-style Left Nav Links + Far-Right Actions */}
        <div className="flex w-full items-center justify-end lg:justify-between">
          {/* Desktop Left-Aligned Links */}
          <div className="hidden items-center gap-1 xl:gap-2 lg:flex">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  data-qa="public-nav-product-trigger"
                  className={headerNavLinkVariants({ active: isHome, className: 'inline-flex items-center gap-1' })}
                >
                  <span>Product</span>
                  <ChevronDown aria-hidden="true" className="icon-xs text-ink-tertiary" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {PRODUCT_SECTIONS.map((item) => (
                  <DropdownMenuItem key={item.hash} asChild>
                    {isHome ? (
                      <a href={item.hash}>{item.label}</a>
                    ) : (
                      <Link to={`/${item.hash}`}>{item.label}</Link>
                    )}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Link
              to="/about"
              aria-current={isAbout ? 'page' : undefined}
              className={headerNavLinkVariants({ active: isAbout })}
            >
              About
            </Link>

            <Link
              to="/pricing"
              aria-current={isPricing ? 'page' : undefined}
              className={headerNavLinkVariants({ active: isPricing })}
            >
              Pricing
            </Link>

            {!isAuthenticated && (
              <Link
                to="/help"
                aria-current={isHelp ? 'page' : undefined}
                data-qa="public-desktop-help-link"
                className={headerNavLinkVariants({ active: isHelp })}
              >
                Help Center
              </Link>
            )}

            <Link
              to="/contact"
              aria-current={isContact ? 'page' : undefined}
              className={headerNavLinkVariants({ active: isContact })}
            >
              Contact
            </Link>
          </div>

          {/* Right Action Area */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {isAuthenticated ? (
              <>
                <span className="hidden shrink-0 sm:inline-flex">
                  <MarketingButton asChild intent="quiet" size="md">
                    <Link to="/practice" data-qa="public-open-yueora-link">
                      Back to Yueora
                    </Link>
                  </MarketingButton>
                </span>
                <UserAccountMenu
                  isAuthenticated={isAuthenticated}
                  user={user}
                  account={account}
                  logout={logout}
                  testId="public-account-trigger"
                  signOutTestId="public-signout-button"
                />
              </>
            ) : (
              <>
                <span className="hidden shrink-0 lg:inline-flex">
                  <MarketingButton asChild intent="quiet" size="md">
                    <Link to="/login">
                      Log in
                    </Link>
                  </MarketingButton>
                </span>
                <span className="hidden shrink-0 sm:inline-flex">
                  <MarketingButton asChild intent="primary" size="md">
                    <Link to="/register?returnTo=%2Fadd-score">
                      Start playing
                    </Link>
                  </MarketingButton>
                </span>
              </>
            )}

            {/* Mobile expanding menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line-subtle text-ink-secondary transition-colors hover:border-line-strong hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </nav>

      {/* Header-owned expanding mobile panel */}
      <PublicMobileMenu open={mobileOpen} onClose={() => setMobileOpen(false)} />
    </header>
  );
}
