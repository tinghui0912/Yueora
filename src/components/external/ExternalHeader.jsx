import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import BrandHomeLink from '@/components/brand/BrandHomeLink';
import Logo from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';

/**
 * ExternalHeader — top header for shared score / invite pages (/s/:token, /invite/:token).
 * Aligned with HelpCenterHeader surface, spacing (xl:px-20), and brand scale (lg wordmark),
 * while preserving task-focused actions without marketing navigation links.
 *
 * @param {{ sharedBy?: string, headerMode?: 'default' | 'invite' }} props
 */
export default function ExternalHeader({ sharedBy, headerMode = 'default' }) {
  const { isAuthenticated } = useAuth();
  const isInviteMode = headerMode === 'invite';

  return (
    <header
      className="sticky top-0 z-40 shrink-0 border-b border-line-subtle bg-surface-panel/95 backdrop-blur-xl"
      data-qa="external-header"
      data-header-mode={headerMode}
    >
      <div className="flex h-16 lg:h-20 w-full items-center justify-between gap-2 sm:gap-3 px-4 sm:px-6 lg:px-10 xl:px-20">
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
