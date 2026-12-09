import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import PublicMobileMenu from '@/components/external/PublicMobileMenu';
import UserAccountMenu from '@/components/app-shell/UserAccountMenu';
import Logo from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';

/**
 * PublicHeader — Editorial, calm, product-led navigation.
 * Matches UGC Nav grammar:
 * - fixed top-0 inset-x-0 z-50
 * - max-w-7xl mx-auto px-6 md:px-10 h-16 md:h-20
 * - smooth scroll threshold at 40px
 * - warm ivory translucent backdrop blur with subtle border
 * - 40px high desktop CTA with 20px horizontal padding
 * - header-owned expanding mobile dropdown panel
 */
export default function PublicHeader() {
  const { isAuthenticated, user, logout } = useAuth();
  const account = usePrototypeStore((s) => s.account);
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const isHelp = location.pathname === '/help' || location.pathname.startsWith('/help/');

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const isHome = location.pathname === '/';

  return (
    <motion.header
      initial={shouldReduceMotion ? false : { y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed top-0 inset-x-0 z-50 transition-colors duration-500 ${
        scrolled || mobileOpen
          ? 'border-b border-line-subtle bg-surface-canvas backdrop-blur-xl'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <nav className="mx-auto flex h-16 md:h-20 max-w-7xl items-center justify-between px-4 sm:px-6 md:px-10">
        {/* Brand Logo */}
        <Link
          to="/"
          aria-label="Yueora home"
          className="inline-flex shrink-0 items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-full py-1"
        >
          <Logo variant="full" size="md" />
        </Link>

        {/* Primary Navigation — Focused on understanding the product */}
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-4 lg:gap-7 xl:gap-8 md:flex">
            {isHome ? (
              <>
                <a
                  href="#lifecycle"
                  className="whitespace-nowrap type-body-small text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-full"
                >
                  The Lifecycle
                </a>
                <a
                  href="#practice"
                  className="whitespace-nowrap type-body-small text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-full"
                >
                  Practice
                </a>
                <a
                  href="#repertoire"
                  className="whitespace-nowrap type-body-small text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-full"
                >
                  Repertoire
                </a>
              </>
            ) : (
              <>
                <Link
                  to="/#lifecycle"
                  className="whitespace-nowrap type-body-small text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-full"
                >
                  The Lifecycle
                </Link>
                <Link
                  to="/#practice"
                  className="whitespace-nowrap type-body-small text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-full"
                >
                  Practice
                </Link>
                <Link
                  to="/#repertoire"
                  className="whitespace-nowrap type-body-small text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-full"
                >
                  Repertoire
                </Link>
              </>
            )}

            <Link
              to="/about"
              className="whitespace-nowrap type-body-small text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-full"
            >
              About
            </Link>

            <Link
              to="/pricing"
              className="whitespace-nowrap type-body-small text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-full"
            >
              Pricing
            </Link>

            {!isAuthenticated && (
              <Link
                to="/help"
                aria-current={isHelp ? 'page' : undefined}
                data-qa="public-desktop-help-link"
                className={`whitespace-nowrap type-body-small transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-full ${
                  isHelp ? 'font-medium text-brand' : 'text-ink-secondary'
                }`}
              >
                Help Center
              </Link>
            )}
          </div>

          <div className="mx-2 hidden h-4 w-px bg-line-subtle md:block" aria-hidden="true" />

          {/* Action Area — UGC desktop Nav CTA scale: 40px high, 20px padding */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {isAuthenticated ? (
              <>
                <span className="hidden sm:inline-flex shrink-0">
                  <Button asChild intent="primary" size="lg">
                    <Link to="/practice" data-qa="public-open-yueora-link">
                      Open Yueora
                    </Link>
                  </Button>
                </span>
                <UserAccountMenu
                  context="public"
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
                <span className="hidden md:inline-flex shrink-0">
                  <Button asChild intent="quiet" size="lg">
                    <Link to="/login">
                      Log in
                    </Link>
                  </Button>
                </span>
                <span className="hidden sm:inline-flex shrink-0">
                  <Button asChild intent="primary" size="lg">
                    <Link to="/register?returnTo=%2Fadd-score">
                      Start playing
                    </Link>
                  </Button>
                </span>
              </>
            )}

            {/* Mobile expanding menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className="grid place-items-center w-10 h-10 shrink-0 rounded-full border border-line-subtle text-ink-secondary hover:text-ink-primary hover:border-line-strong transition-colors md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </nav>

      {/* Header-owned expanding mobile panel */}
      <PublicMobileMenu open={mobileOpen} onClose={() => setMobileOpen(false)} />
    </motion.header>
  );
}
