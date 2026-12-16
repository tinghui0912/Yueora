import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import BrandHomeLink from '@/components/brand/BrandHomeLink';
import { Button } from '@/components/ui/button';

/**
 * ExternalHeader — compact header for shared score / invite pages.
 * No marketing navigation (About/Pricing/Help). Just brand + task-appropriate auth CTA.
 *
 * @param {{ sharedBy?: string, headerMode?: 'default' | 'invite' }} props
 */
export default function ExternalHeader({ sharedBy, headerMode = 'default' }) {
  const { isAuthenticated } = useAuth();
  const isInviteMode = headerMode === 'invite';

  return (
    <header
      className="shrink-0 border-b border-line-subtle"
      data-qa="external-header"
      data-header-mode={headerMode}
    >
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5 md:px-8">
        <div className="flex items-center gap-3">
          <BrandHomeLink
            variant="compact"
            size="md"
            data-qa="external-header-brand-link"
          />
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
