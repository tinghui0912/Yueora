import { Link } from 'react-router-dom';
import Logo from '@/components/brand/Logo';

/**
 * HelpCenterFooter — Focused support footer without duplicated Contact Support or Back to Yueora links.
 */
export default function HelpCenterFooter() {
  return (
    <footer
      className="border-t border-line-subtle bg-surface-panel"
      data-qa="help-center-footer"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-10 py-6 md:py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Link
            to="/help"
            data-qa="help-footer-brand-link"
            className="inline-flex w-fit items-center gap-2 rounded-full type-body-small font-medium text-ink-primary transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Logo variant="mark" size="sm" />
            <span>Yueora Help Center</span>
          </Link>

          <nav
            aria-label="Help Center footer navigation"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 type-body-small text-ink-secondary"
          >
            <Link
              to="/feedback"
              data-qa="help-footer-feedback-link"
              className="min-h-control-xl sm:min-h-0 inline-flex items-center rounded-full transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Send Feedback
            </Link>
            <Link
              to="/legal/privacy"
              data-qa="help-footer-privacy-link"
              className="min-h-control-xl sm:min-h-0 inline-flex items-center rounded-full transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Privacy
            </Link>
            <Link
              to="/legal/terms"
              data-qa="help-footer-terms-link"
              className="min-h-control-xl sm:min-h-0 inline-flex items-center rounded-full transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Terms
            </Link>
          </nav>
        </div>

        <div className="mt-5 pt-4 border-t border-line-subtle/50 flex items-center justify-between type-detail text-ink-tertiary">
          <p>© 2026 Yueora Inc.</p>
        </div>
      </div>
    </footer>
  );
}
