import { Link } from 'react-router-dom';
import BrandHomeLink from '@/components/brand/BrandHomeLink';
import { ScoreSheetGlyph } from '@/components/brand/MusicalGlyphs';

/**
 * PublicFooter — Shared marketing, company, support, and legal footer.
 * Pairs Margin's spacious 12-column grid and full-bleed bottom baseline
 * with Yueora's 4-column SaaS IA and editorial brand signature.
 */
export default function PublicFooter() {
  return (
    <footer className="border-t border-line-subtle bg-surface-panel" data-qa="public-footer">
      <div className="mx-auto max-w-7xl px-6 md:px-10 pt-20 pb-14 md:pt-24 md:pb-16">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Brand & Editorial Manifesto Block */}
          <div className="max-w-sm lg:col-span-4">
            <BrandHomeLink variant="full" size="lg" data-qa="public-footer-brand-link" />
            <p className="mt-6 type-editorial-quote text-ink-secondary">
              &ldquo;Bring the music that already matters to you. Keep it, play it, return to it, and preserve the moments you choose.&rdquo;
            </p>
            <div className="mt-6 flex items-center gap-2.5 type-caption text-ink-tertiary">
              <ScoreSheetGlyph className="h-4 w-4 text-brand" />
              <span>喜欢，就弹。· Play what you love.</span>
            </div>
          </div>

          {/* 4-Column SaaS Navigation Architecture (right-offset on wide viewports like Margin) */}
          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-7 lg:col-start-6 type-body-small"
            data-qa="public-footer-nav"
          >
            {/* 1. Product */}
            <div>
              <p className="mb-4 type-label text-ink-primary">Product</p>
              <ul className="space-y-2.5 text-ink-secondary">
                <li>
                  <a href="/#lifecycle" className="transition-colors hover:text-brand">
                    The Lifecycle
                  </a>
                </li>
                <li>
                  <a href="/#practice" className="transition-colors hover:text-brand">
                    Practice Stand
                  </a>
                </li>
                <li>
                  <a href="/#repertoire" className="transition-colors hover:text-brand">
                    Repertoire
                  </a>
                </li>
                <li>
                  <a href="/#performances" className="transition-colors hover:text-brand">
                    Preserved Takes
                  </a>
                </li>
                <li>
                  <Link to="/pricing" className="transition-colors hover:text-brand">
                    Pricing
                  </Link>
                </li>
              </ul>
            </div>

            {/* 2. Company */}
            <div>
              <p className="mb-4 type-label text-ink-primary">Company</p>
              <ul className="space-y-2.5 text-ink-secondary">
                <li>
                  <Link
                    to="/about"
                    data-qa="public-footer-about-link"
                    className="transition-colors hover:text-brand"
                  >
                    About Yueora
                  </Link>
                </li>
              </ul>
            </div>

            {/* 3. Support */}
            <div>
              <p className="mb-4 type-label text-ink-primary">Support</p>
              <ul className="space-y-2.5 text-ink-secondary">
                <li>
                  <Link
                    to="/help"
                    data-qa="public-footer-help-link"
                    className="transition-colors hover:text-brand"
                  >
                    Help Center
                  </Link>
                </li>
                <li>
                  <Link
                    to="/contact"
                    data-qa="public-footer-contact-link"
                    className="transition-colors hover:text-brand"
                  >
                    Contact Us
                  </Link>
                </li>
              </ul>
            </div>

            {/* 4. Legal */}
            <div>
              <p className="mb-4 type-label text-ink-primary">Legal</p>
              <ul className="space-y-2.5 text-ink-secondary">
                <li>
                  <Link
                    to="/legal/privacy"
                    data-qa="public-footer-privacy-link"
                    className="transition-colors hover:text-brand"
                  >
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link
                    to="/legal/terms"
                    data-qa="public-footer-terms-link"
                    className="transition-colors hover:text-brand"
                  >
                    Terms of Service
                  </Link>
                </li>
                <li>
                  <Link
                    to="/legal/copyright"
                    data-qa="public-footer-copyright-link"
                    className="transition-colors hover:text-brand"
                  >
                    Copyright &amp; Takedown
                  </Link>
                </li>
              </ul>
            </div>
          </nav>
        </div>
      </div>

      {/* Full-bleed Bottom Baseline */}
      <div className="border-t border-line-subtle py-8 md:py-10">
        <div className="mx-auto max-w-7xl px-6 md:px-10 flex flex-col sm:flex-row items-center justify-between gap-4 type-detail text-ink-tertiary">
          <p>© 2026 Yueora Inc. Made for musicians who love the pieces they play.</p>
          <p className="type-body-small italic text-ink-secondary">Every piece has a life in Yueora.</p>
        </div>
      </div>
    </footer>
  );
}
