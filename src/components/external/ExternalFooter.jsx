import { Link } from 'react-router-dom';
import BrandHomeLink from '@/components/brand/BrandHomeLink';

/**
 * ExternalFooter — lightweight footer for shared score / invite pages.
 * Aligns horizontal container spacing (max-w-7xl px-4 sm:px-6 md:px-10) and link wording
 * (Help Center, Privacy Policy, Terms of Service) with PublicFooter without full marketing columns.
 */
export default function ExternalFooter() {
  return (
    <footer className="shrink-0 border-t border-line-subtle bg-surface-panel" data-qa="external-footer">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:px-6 md:px-10 py-6 md:py-8 type-body-small text-ink-tertiary sm:flex-row">
        <span className="flex items-center gap-2">
          <BrandHomeLink
            variant="mark"
            size="sm"
            tone="muted"
            label="Yueora"
            data-qa="external-footer-brand-link"
          />
          © 2026 Yueora
        </span>
        <nav
          aria-label="External footer navigation"
          className="flex flex-wrap items-center justify-center gap-x-6 sm:gap-x-8 gap-y-2 text-ink-secondary"
        >
          <Link
            to="/help"
            className="min-h-control-xl sm:min-h-0 inline-flex items-center transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Help Center
          </Link>
          <Link
            to="/legal/privacy"
            className="min-h-control-xl sm:min-h-0 inline-flex items-center transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Privacy Policy
          </Link>
          <Link
            to="/legal/terms"
            className="min-h-control-xl sm:min-h-0 inline-flex items-center transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Terms of Service
          </Link>
        </nav>
      </div>
    </footer>
  );
}
