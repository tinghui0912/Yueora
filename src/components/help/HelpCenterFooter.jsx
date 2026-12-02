import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import Logo from '@/components/brand/Logo';

/**
 * HelpCenterFooter — Focused support footer without Marketing editorial manifesto or multi-column promo chrome.
 */
export default function HelpCenterFooter({ onContactSupport }) {
  const { isAuthenticated } = useAuth();
  const backPath = isAuthenticated ? '/practice' : '/';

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
            {typeof onContactSupport === 'function' ? (
              <button
                type="button"
                onClick={onContactSupport}
                data-qa="help-footer-contact-support"
                className="min-h-control-xl sm:min-h-0 inline-flex items-center rounded-full text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer"
              >
                Contact Support
              </button>
            ) : (
              <Link
                to="/help?contact=support"
                data-qa="help-footer-contact-support"
                className="min-h-control-xl sm:min-h-0 inline-flex items-center rounded-full transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                Contact Support
              </Link>
            )}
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
            <Link
              to={backPath}
              data-qa="help-footer-back-link"
              className="min-h-control-xl sm:min-h-0 inline-flex items-center rounded-full transition-colors hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Back to Yueora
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
