import { Link, Outlet } from 'react-router-dom';
import Logo from '@/components/brand/Logo';

/**
 * CheckoutShell — a focused, distraction-free shell for the commercial flow.
 * Brand header, a way back to Plans, and minimal legal/support links. No app sidebar.
 */
export default function CheckoutShell() {
  return (
    <div className="flex min-h-dvh flex-col bg-surface-canvas" data-qa="checkout-shell">
      <header className="border-b border-line-subtle">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-5 md:px-8">
          <Link to="/" aria-label="Yueora home">
            <Logo variant="full" size="md" />
          </Link>
          <Link
            to="/plans"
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
            Secure checkout. Your payment details are protected.
          </span>
          <nav className="flex flex-wrap gap-4">
            <Link to="/help" data-qa="checkout-help-link" className="hover:text-ink-primary">Help Center</Link>
            <Link to="/support/new" data-qa="checkout-support-link" className="hover:text-ink-primary">Contact Support</Link>
            <Link to="/legal/terms" className="hover:text-ink-primary">Terms</Link>
            <Link to="/legal/privacy" className="hover:text-ink-primary">Privacy</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}