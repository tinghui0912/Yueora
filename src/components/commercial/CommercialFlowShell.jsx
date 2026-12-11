import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import BrandHomeLink from '@/components/brand/BrandHomeLink';
import Logo from '@/components/brand/Logo';
import { IconButton } from '@/components/ui/icon-button';
import { getSafeCommercialReturnTo } from '@/lib/commercialNavigation';

/**
 * CommercialFlowShell — shared shell for full-screen commercial journeys.
 *
 * @param {{ mode?: 'selection' | 'checkout' }} props
 */
export default function CommercialFlowShell({ mode = 'selection' }) {
  const location = useLocation();
  const navigate = useNavigate();

  const preservedReturnTo =
    typeof location.state?.returnTo === 'string' ? location.state.returnTo : null;

  if (mode === 'selection') {
    const returnTarget = getSafeCommercialReturnTo(preservedReturnTo);
    const handleClose = () => {
      navigate(returnTarget, { replace: true });
    };

    return (
      <div
        className="min-h-dvh bg-surface-canvas"
        data-qa="commercial-flow-shell"
        data-commercial-mode="selection"
      >
        <div className="fixed right-4 top-4 z-30 sm:right-6 sm:top-6">
          <IconButton
            icon={X}
            label="Close plan selection"
            tone="quiet"
            size="md"
            onClick={handleClose}
            data-qa="commercial-close-button"
          />
        </div>

        <main className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div
      className="flex min-h-dvh flex-col bg-surface-canvas"
      data-qa="commercial-flow-shell"
      data-commercial-mode="checkout"
    >
      <header className="border-b border-line-subtle">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-5 md:px-8">
          <BrandHomeLink variant="full" size="md" data-qa="checkout-brand-link" />
          <Link
            to="/plans"
            state={preservedReturnTo ? { returnTo: preservedReturnTo } : undefined}
            data-qa="checkout-back-to-plans"
            className="type-body-small text-ink-secondary hover:text-ink-primary"
          >
            Back to plans
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-4xl px-5 py-10 md:px-8 md:py-14">
          <Outlet />
        </div>
      </main>

      <footer className="border-t border-line-subtle">
        <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-2 px-5 py-5 type-body-small text-ink-tertiary md:flex-row md:px-8">
          <span className="flex items-center gap-2">
            <Logo variant="mark" size="sm" className="text-ink-tertiary" label="Yueora" />
            Demo checkout preview. No real payment will be processed.
          </span>
          <nav className="flex flex-wrap gap-4">
            <Link to="/help" data-qa="checkout-help-link" className="hover:text-ink-primary">
              Help Center
            </Link>
            <Link to="/contact" data-qa="checkout-support-link" className="hover:text-ink-primary">
              Contact Us
            </Link>
            <Link to="/legal/terms" className="hover:text-ink-primary">
              Terms
            </Link>
            <Link to="/legal/privacy" className="hover:text-ink-primary">
              Privacy
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
