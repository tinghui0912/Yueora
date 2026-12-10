import { Link } from 'react-router-dom';
import Logo from '@/components/brand/Logo';
import { ScoreSheetGlyph } from '@/components/brand/MusicalGlyphs';

/**
 * PublicFooter — shared marketing, company, support, and legal footer.
 */
export default function PublicFooter() {
  return (
    <footer className="border-t border-line-subtle bg-surface-panel" data-qa="public-footer">
      <div className="mx-auto max-w-7xl px-6 md:px-10 py-16 md:py-20">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-12 lg:gap-16">
          {/* Brand & Editorial Manifesto Block */}
          <div className="max-w-sm lg:max-w-xs xl:max-w-sm">
            <Link to="/" className="inline-flex items-center">
              <Logo variant="full" size="lg" />
            </Link>
            <p className="mt-5 type-editorial-quote text-ink-secondary">
              &ldquo;Bring the music that already matters to you. Keep it, play it, return to it, and preserve the moments you choose.&rdquo;
            </p>
            <div className="mt-6 flex items-center gap-2.5 type-caption text-ink-tertiary">
              <ScoreSheetGlyph className="h-4 w-4 text-ink-primary" />
              <span>喜欢，就弹。· Play what you love.</span>
            </div>
          </div>

          {/* 4-Column SaaS Navigation Architecture */}
          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 sm:grid-cols-4 gap-8 lg:gap-10 type-body-small"
            data-qa="public-footer-nav"
          >
            {/* 1. Product */}
            <div>
              <p className="type-eyebrow text-ink-primary mb-4">Product</p>
              <ul className="space-y-3 text-ink-secondary">
                <li>
                  <a href="/#lifecycle" className="hover:text-ink-primary transition-colors">
                    The Lifecycle
                  </a>
                </li>
                <li>
                  <a href="/#practice" className="hover:text-ink-primary transition-colors">
                    Practice Stand
                  </a>
                </li>
                <li>
                  <a href="/#repertoire" className="hover:text-ink-primary transition-colors">
                    Repertoire
                  </a>
                </li>
                <li>
                  <a href="/#performances" className="hover:text-ink-primary transition-colors">
                    Preserved Takes
                  </a>
                </li>
                <li>
                  <Link to="/pricing" className="hover:text-ink-primary transition-colors">
                    Pricing
                  </Link>
                </li>
              </ul>
            </div>

            {/* 2. Company */}
            <div>
              <p className="type-eyebrow text-ink-primary mb-4">Company</p>
              <ul className="space-y-3 text-ink-secondary">
                <li>
                  <Link
                    to="/about"
                    data-qa="public-footer-about-link"
                    className="hover:text-ink-primary transition-colors"
                  >
                    About Yueora
                  </Link>
                </li>
              </ul>
            </div>

            {/* 3. Support */}
            <div>
              <p className="type-eyebrow text-ink-primary mb-4">Support</p>
              <ul className="space-y-3 text-ink-secondary">
                <li>
                  <Link
                    to="/help"
                    data-qa="public-footer-help-link"
                    className="hover:text-ink-primary transition-colors"
                  >
                    Help Center
                  </Link>
                </li>
                <li>
                  <Link
                    to="/support/new"
                    data-qa="public-footer-support-link"
                    className="hover:text-ink-primary transition-colors"
                  >
                    Contact Support
                  </Link>
                </li>
                <li>
                  <Link
                    to="/feedback"
                    data-qa="public-footer-feedback-link"
                    className="hover:text-ink-primary transition-colors"
                  >
                    Send Feedback
                  </Link>
                </li>
              </ul>
            </div>

            {/* 4. Legal */}
            <div>
              <p className="type-eyebrow text-ink-primary mb-4">Legal</p>
              <ul className="space-y-3 text-ink-secondary">
                <li>
                  <Link
                    to="/legal/privacy"
                    data-qa="public-footer-privacy-link"
                    className="hover:text-ink-primary transition-colors"
                  >
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link
                    to="/legal/terms"
                    data-qa="public-footer-terms-link"
                    className="hover:text-ink-primary transition-colors"
                  >
                    Terms of Service
                  </Link>
                </li>
                <li>
                  <Link
                    to="/legal/copyright"
                    data-qa="public-footer-copyright-link"
                    className="hover:text-ink-primary transition-colors"
                  >
                    Copyright &amp; Takedown
                  </Link>
                </li>
              </ul>
            </div>
          </nav>
        </div>

        {/* Minimal Bottom Baseline */}
        <div className="mt-16 pt-8 border-t border-line-subtle flex flex-col sm:flex-row items-center justify-between gap-4 type-detail text-ink-tertiary">
          <p>© 2026 Yueora Inc. Made for musicians who love the pieces they play.</p>
          <p className="type-body-small italic text-ink-secondary">Every piece has a life in Yueora.</p>
        </div>
      </div>
    </footer>
  );
}
