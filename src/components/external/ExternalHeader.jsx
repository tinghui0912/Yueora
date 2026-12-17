import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import BrandHomeLink from '@/components/brand/BrandHomeLink';
import Logo from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * ExternalHeader — top header for shared score / invite pages (/s/:token, /invite/:token).
 * Aligned with Margin, PublicHeader, and HelpCenterHeader fixed scroll-shrink grammar
 * (transparent py-5 lg:py-12 at rest, compact sticky py-3 panel bar on scroll), spacing (xl:px-20),
 * and brand scale (lg wordmark), while preserving task-focused actions without marketing navigation links.
 *
 * @param {{ sharedBy?: string, headerMode?: 'default' | 'invite' }} props
 */
export default function ExternalHeader({ sharedBy, headerMode = 'default' }) {
  const { isAuthenticated } = useAuth();
  const isInviteMode = headerMode === 'invite';
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 transition-all duration-300',
        scrolled
          ? 'border-b border-line-subtle bg-surface-panel/95 backdrop-blur-xl'
          : 'border-b border-transparent bg-transparent'
      )}
      data-qa="external-header"
      data-header-mode={headerMode}
    >
      <div
        className={cn(
          'flex w-full items-center justify-between gap-2 sm:gap-3 px-4 sm:px-6 lg:px-10 xl:px-20 transition-all duration-300',
          scrolled ? 'py-3 lg:py-3' : 'py-5 lg:py-12'
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <BrandHomeLink
            data-qa="external-header-brand-link"
            className="min-h-control-xl md:min-h-control-md shrink-0 rounded-full py-1"
          >
            <span className="sm:hidden">
              <Logo variant="mark" size="md" />
            </span>
            <span className="hidden sm:inline">
              <Logo variant="full" size="lg" />
            </span>
          </BrandHomeLink>
          {!isInviteMode && sharedBy && (
            <span className="hidden type-body-small text-ink-tertiary sm:inline">Shared by {sharedBy}</span>
          )}
        </div>
        {!isInviteMode && (
          isAuthenticated ? (
            <Button asChild intent="primary" size="sm">
              <Link to="/library" data-qa="external-header-open-library">Open library</Link>
            </Button>
          ) : (
            <Button asChild intent="secondary" size="sm">
              <Link to="/login" data-qa="external-header-login">Log in</Link>
            </Button>
          )
        )}
      </div>
    </header>
  );
}
