import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { MarketingButton } from '@/components/public/MarketingButton';

const PRODUCT_SECTIONS = [
  { label: 'The Lifecycle', href: '/#lifecycle' },
  { label: 'Practice Stand', href: '/#practice' },
  { label: 'Personal Repertoire', href: '/#repertoire' },
  { label: 'Preserved Takes', href: '/#performances' },
];

/**
 * PublicMobileMenu — Margin-aligned expandable mobile menu inside PublicHeader.
 * Groups product sections under a collapsible Product accordion while keeping
 * top-level routes cleanly accessible at touch-friendly sizes.
 */
export default function PublicMobileMenu({ open, onClose }) {
  const { isAuthenticated } = useAuth();
  const [productOpen, setProductOpen] = useState(true);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden border-t border-line-subtle bg-surface-panel lg:hidden"
        >
          <div className="flex flex-col px-6 py-5">
            <div className="border-b border-line-subtle/50">
              <button
                type="button"
                aria-expanded={productOpen}
                onClick={() => setProductOpen((prev) => !prev)}
                className="flex w-full items-center justify-between py-3.5 type-marketing-body font-bold text-ink-primary transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <span>Product</span>
                {productOpen ? (
                  <ChevronUp aria-hidden="true" className="icon-sm text-ink-tertiary" />
                ) : (
                  <ChevronDown aria-hidden="true" className="icon-sm text-ink-tertiary" />
                )}
              </button>
              {productOpen && (
                <div className="flex flex-col pb-3 pl-3">
                  {PRODUCT_SECTIONS.map((item) => (
                    <Link
                      key={item.href}
                      to={item.href}
                      onClick={onClose}
                      className="py-2 type-body text-ink-secondary transition-colors hover:text-brand"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <Link
              to="/about"
              onClick={onClose}
              className="border-b border-line-subtle/50 py-3.5 type-marketing-body font-bold text-ink-primary transition-colors hover:text-brand"
            >
              About
            </Link>
            <Link
              to="/pricing"
              onClick={onClose}
              className="border-b border-line-subtle/50 py-3.5 type-marketing-body font-bold text-ink-primary transition-colors hover:text-brand"
            >
              Pricing
            </Link>
            {!isAuthenticated && (
              <Link
                to="/help"
                onClick={onClose}
                data-qa="public-mobile-help-link"
                className="border-b border-line-subtle/50 py-3.5 type-marketing-body font-bold text-ink-primary transition-colors hover:text-brand"
              >
                Help Center
              </Link>
            )}
            <Link
              to="/contact"
              onClick={onClose}
              className="border-b border-line-subtle/50 py-3.5 type-marketing-body font-bold text-ink-primary transition-colors hover:text-brand"
            >
              Contact
            </Link>

            <div className="mt-2 flex flex-col gap-3 pt-5">
              {isAuthenticated ? (
                <MarketingButton asChild intent="primary" size="md" className="w-full">
                  <Link to="/practice" onClick={onClose}>
                    Back to Yueora
                  </Link>
                </MarketingButton>
              ) : (
                <>
                  <MarketingButton asChild intent="primary" size="md" className="w-full">
                    <Link to="/register?returnTo=%2Fadd-score" onClick={onClose}>
                      Start playing
                    </Link>
                  </MarketingButton>
                  <MarketingButton asChild intent="secondary" size="md" className="w-full">
                    <Link to="/login" onClick={onClose}>
                      Log in
                    </Link>
                  </MarketingButton>
                </>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
