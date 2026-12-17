import { Link } from 'react-router-dom';
import BrandHomeLink from '@/components/brand/BrandHomeLink';
import { ScoreSheetGlyph } from '@/components/brand/MusicalGlyphs';

/**
 * PublicFooter — Shared marketing, company, and legal footer.
 * Aligns cleanly to Margin's container geometry (mx-auto max-w-[1312px] px-4, matching 1280px inner content width
 * and 80px desktop margins beneath the xl:px-20 PublicHeader like Margin's footer.tsx),
 * pairing a 12-column grid (brand cols 1–3, three nav columns offset at col 7+)
 * with Yueora's 3-column IA (Product, Company, Legal) and full-bleed bottom baseline.
 */
export default function PublicFooter() {
  return (
    <footer className="border-t border-line-subtle bg-surface-panel" data-qa="public-footer">
      <div className="mx-auto max-w-[1312px] px-4 pt-24 pb-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand & Manifesto Block */}
          <div className="max-w-xs md:col-span-4 lg:col-span-3">
            <BrandHomeLink variant="full" size="lg" data-qa="public-footer-brand-link" />
            <p className="mt-6 type-body-small text-ink-secondary">
              Bring the music that already matters to you. Keep it, play it, return to it, and preserve the moments you choose.
            </p>
            <div className="mt-6 flex items-center gap-2.5 type-caption text-ink-tertiary">
              <ScoreSheetGlyph className="h-4 w-4 text-brand" />
              <span>喜欢，就弹。· Play what you love.</span>
            </div>
          </div>

          {/* 3-Column Navigation Architecture (col-start-7 on desktop, matching Margin) */}
          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-8 md:col-start-5 lg:col-span-6 lg:col-start-7 type-body-small"
            data-qa="public-footer-nav"
          >
            {/* 1. Product */}
            <div>
              <p className="mb-4 type-label text-ink-primary">Product</p>
              <ul className="space-y-2.5 text-ink-secondary">
                <li>
                  <Link to="/#lifecycle" className="transition-colors hover:text-brand">
                    The Lifecycle
                  </Link>
                </li>
                <li>
                  <Link to="/#practice" className="transition-colors hover:text-brand">
                    Practice Stand
                  </Link>
                </li>
                <li>
                  <Link to="/#repertoire" className="transition-colors hover:text-brand">
                    Repertoire
                  </Link>
                </li>
                <li>
                  <Link to="/#performances" className="transition-colors hover:text-brand">
                    Preserved Takes
                  </Link>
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

            {/* 3. Legal */}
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
      <div className="border-t border-line-subtle py-10 md:py-12">
        <div className="mx-auto max-w-[1312px] px-4 flex flex-col sm:flex-row items-center justify-between gap-4 type-detail text-ink-tertiary">
          <p>© {new Date().getFullYear()} Yueora Inc. Made for musicians who love the pieces they play.</p>
          <p className="type-body-small italic text-ink-secondary">Every piece has a life in Yueora.</p>
        </div>
      </div>
    </footer>
  );
}
