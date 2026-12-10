import { Link, useLocation } from 'react-router-dom';
import { LifeBuoy } from 'lucide-react';
import { MarketingSection } from '@/components/public/MarketingSection';
import { Button } from '@/components/ui/button';
import HelpCenterHeader from './HelpCenterHeader';
import HelpCenterFooter from './HelpCenterFooter';

/**
 * HelpCenterShell — Dedicated outer shell for Help Center & Help Article routes.
 * Owns Help header, semantic <main> landmark, shared bottom Contact Us escalation CTA,
 * and focused support footer cleanly separate from Marketing PublicShell.
 */
export default function HelpCenterShell({ children = null, showContactCta = undefined }) {
  const { pathname } = useLocation();
  const renderContactCta =
    typeof showContactCta === 'boolean' ? showContactCta : pathname !== '/contact';

  return (
    <div className="flex min-h-dvh flex-col bg-surface-canvas" data-qa="help-center-shell">
      <HelpCenterHeader />

      <main className="min-h-0 min-w-0 flex-1">
        {children}

        {renderContactCta && (
          <MarketingSection tone="panel" border="t" className="py-12 md:py-16">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-10">
              <div className="mx-auto flex max-w-3xl flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="type-section-title text-ink-primary">Still need help?</h2>
                  <p className="mt-1 type-body text-ink-secondary">
                    Can&apos;t find what you&apos;re looking for? Our team is here to help.
                  </p>
                </div>
                <Button intent="primary" size="md" asChild className="shrink-0 self-start sm:self-auto">
                  <Link to="/contact" data-qa="help-contact-us">
                    <LifeBuoy aria-hidden="true" />
                    <span>Contact Us</span>
                  </Link>
                </Button>
              </div>
            </div>
          </MarketingSection>
        )}
      </main>

      <HelpCenterFooter />
    </div>
  );
}
