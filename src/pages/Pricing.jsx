import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import PublicShell from '@/components/public/PublicShell';
import AppPage from '@/components/patterns/AppPage';
import Surface from '@/components/patterns/Surface';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import PlanComparisonTable from '@/components/commercial/PlanComparisonTable';
import MarketingSection, { MarketingFaqList } from '@/components/public/MarketingSection';
import Reveal from '@/components/public/Reveal';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import {
  buildPlanCatalog,
  checkoutPath,
  determinePlanTransition,
  formatPrice,
  intervalNoun,
  monthlyEquivalent,
  yearlySavingPercent,
} from '@/lib/commercial';
import { normalizeSubscription } from '@/lib/commercialEntitlements';
import { Button } from '@/components/ui/button';
import { SegmentedControl, SegmentedControlItem } from '@/components/patterns/SegmentedControl';

const features = [
  { label: 'Scores in library', key: 'scores' },
  { label: 'Imports / recognition', key: 'imports' },
  { label: 'Practice & feedback', key: 'practice' },
  { label: 'Practice insights', key: 'analytics' },
  { label: 'Storage', key: 'storage' },
  { label: 'Sharing', key: 'sharing' },
  { label: 'Recording downloads', key: 'export' },
];

const pricingFaqs = [
  {
    q: 'What is included in Free?',
    a: 'Free includes up to 5 scores in your library, 10 score imports per month, 500 MB of storage, view-only sharing, and full access to the acoustic practice stand and practice history.',
  },
  {
    q: 'What is the difference between Plus and Pro?',
    a: 'Plus expands capacity to 30 scores, 50 imports per month, 3 GB storage, view & edit sharing, and Practice insights. Pro offers unlimited scores and monthly imports, 10 GB storage, and full recording downloads.',
  },
  {
    q: 'Can I switch between monthly and yearly plans?',
    a: 'Yes. Signed-in users can review monthly and yearly rates anytime from the in-app Plans workspace (/plans). Live billing interval switches sync once Stripe billing is connected on the server.',
  },
  {
    q: 'Can I upgrade or downgrade?',
    a: 'Yes. Choose any plan from /plans to review the change summary before confirming. Whether upgrades prorate immediately or downgrades take effect at renewal is confirmed through Stripe Billing.',
  },
  {
    q: 'What happens when I cancel?',
    a: 'When a paid subscription is set to cancel at period end, paid entitlements remain active until the current billing period finishes. Exact cancellation effective dates are tracked from Stripe subscription webhooks.',
  },
  {
    q: 'What happens to my saved scores after downgrading?',
    a: 'Your existing scores remain in your library and are never deleted automatically. Adding or restoring scores past the Free tier limit requires freeing space or returning to a higher-capacity plan.',
  },
  {
    q: 'What happens if I exceed my plan limits?',
    a: 'New score imports or additions are paused when your live repertoire plus pending imports reach your plan quota, or when storage reaches capacity, until you remove items or upgrade.',
  },
  {
    q: 'What happens when a payment fails?',
    a: 'If a renewal charge fails (past due or unpaid), Yueora prompts you in Billing settings (/settings/billing) and Stripe retries or updates status based on configured billing rules.',
  },
  {
    q: 'How do I get an invoice?',
    a: 'Once Stripe billing is active, official invoices and downloadable PDFs appear directly in Settings → Billing under Billing history.',
  },
  {
    q: 'Are refunds available?',
    a: 'Refund eligibility depends on final commercial policy and billing region. When server billing is active, you can submit a Refund request with your invoice details via Support (/support/new).',
  },
];

/**
 * @returns {{
 *   label: string,
 *   to: string | null,
 *   secondaryNote: string | null,
 *   intent: 'primary' | 'secondary',
 *   disabled: boolean,
 *   qa: string,
 * }}
 */
function getPublicCardCta(item, { isAuthenticated, interval, normSub, catalog }) {
  if (!isAuthenticated) {
    return {
      label: 'Get started',
      to: `/register?returnTo=${encodeURIComponent('/plans')}`,
      secondaryNote: 'Or sign in to manage your existing plan.',
      intent: item.planId === 'plus' ? 'primary' : 'secondary',
      disabled: false,
      qa: `pricing-guest-cta-${item.planId}`,
    };
  }

  const transition = determinePlanTransition(item.planId, interval, normSub, catalog);

  if (transition.isCurrent) {
    return {
      label: 'Current plan',
      to: null,
      secondaryNote: null,
      intent: 'secondary',
      disabled: true,
      qa: `pricing-current-plan-${item.planId}`,
    };
  }

  if (transition.actionType === 'upgrade') {
    return {
      label: transition.ctaLabel,
      to: checkoutPath(item.planId, interval),
      secondaryNote: null,
      intent: item.planId === 'plus' || normSub.planId === 'plus' ? 'primary' : 'secondary',
      disabled: false,
      qa: `pricing-auth-cta-${item.planId}`,
    };
  }

  if (transition.actionType === 'switch' || transition.actionType === 'choose') {
    return {
      label: transition.ctaLabel,
      to: checkoutPath(item.planId, interval),
      secondaryNote: null,
      intent: 'secondary',
      disabled: false,
      qa: `pricing-auth-cta-${item.planId}`,
    };
  }

  return {
    label: transition.ctaLabel,
    to: null,
    secondaryNote: null,
    intent: 'secondary',
    disabled: true,
    qa: `pricing-auth-cta-${item.planId}`,
  };
}

export default function Pricing() {
  const [yearly, setYearly] = useState(false);
  const { isAuthenticated } = useAuth();
  const plans = usePrototypeStore((s) => s.plans);
  const subscription = usePrototypeStore((s) => s.subscription);

  const interval = yearly ? 'yearly' : 'monthly';
  const saving = yearlySavingPercent(plans.plus || plans.pro);
  const normSub = normalizeSubscription(subscription, plans);
  const catalog = buildPlanCatalog(plans);

  return (
    <PublicShell>
      <AppPage size="full" padding="none" data-qa="pricing-page">
        {/* 1. Pricing Hero & Interval Toggle */}
        <section className="pt-24 md:pt-36 pb-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 text-center">
            <Reveal>
              <p className="type-eyebrow text-ink-tertiary mb-4">
                Durable &amp; Fair · Pricing
              </p>
              <h1 className="type-marketing-title text-balance text-ink-primary">
                Simple, transparent pricing.
              </h1>
              <p className="mx-auto mt-4 max-w-xl type-marketing-body text-ink-secondary">
                Start free. Upgrade when your repertoire grows. Cancel or change your plan whenever you like.
              </p>

              <div className="mt-8">
                <SegmentedControl
                  value={yearly ? 'yearly' : 'monthly'}
                  onValueChange={(val) => setYearly(val === 'yearly')}
                  size="regular"
                  aria-label="Billing cycle"
                >
                  <SegmentedControlItem value="monthly">Monthly</SegmentedControlItem>
                  <SegmentedControlItem value="yearly">
                    Yearly <span className="ml-1.5 type-metadata text-brand font-semibold">save {saving}%</span>
                  </SegmentedControlItem>
                </SegmentedControl>
              </div>
            </Reveal>
          </div>
        </section>

        {/* 2. 3-Column Shared Plan Catalog Cards */}
        <section className="pb-20 md:pb-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {catalog.map((item, idx) => {
              const cta = getPublicCardCta(item, { isAuthenticated, interval, normSub, catalog });
              const displayPrice =
                item.availability === 'available'
                  ? yearly
                    ? item.price.yearly
                    : item.price.monthly
                  : null;

              return (
                <Reveal key={item.planId} delay={0.05 * (idx + 1)} y={32}>
                  <Surface
                    padding="lg"
                    border={item.planId === 'plus' ? 'brand' : 'subtle'}
                    interactive
                    className="h-full sm:p-8 md:p-9 flex flex-col justify-between"
                    data-qa={`pricing-card-${item.planId}`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-6">
                        <span className={item.planId === 'plus' ? 'type-eyebrow text-brand' : 'type-eyebrow text-ink-tertiary'}>
                          {item.eyebrow}
                        </span>
                        {item.badge ? (
                          <Badge variant={item.planId === 'plus' ? 'default' : 'outline'}>
                            {item.badge}
                          </Badge>
                        ) : (
                          <span className="type-caption text-ink-tertiary">Free Tier</span>
                        )}
                      </div>

                      <h3 className="type-display font-medium text-ink-primary">{item.name}</h3>
                      <p className="mt-2.5 type-body-small text-ink-secondary">{item.description}</p>

                      {item.availability === 'available' && displayPrice !== null ? (
                        <>
                          <div className="mt-6 flex items-baseline gap-1.5">
                            <span className="type-display font-medium text-ink-primary">
                              {formatPrice(displayPrice)}
                            </span>
                            <span className="type-metadata text-ink-tertiary">
                              /{item.planId === 'free' ? 'month' : intervalNoun(interval)}
                            </span>
                          </div>
                          <p className="mt-1 type-metadata text-ink-tertiary">
                            {item.planId === 'free'
                              ? 'Free forever. No credit card required.'
                              : yearly
                                ? `${formatPrice(monthlyEquivalent(item.raw, 'yearly'))} a month, billed annually`
                                : 'Billed monthly. Change or cancel anytime.'}
                          </p>
                        </>
                      ) : (
                        <p className="mt-6 type-body-small text-ink-tertiary">Pricing unavailable</p>
                      )}

                      <Separator className="mt-7" />
                      <div className="pt-5">
                        <ul className="space-y-3 type-body-small text-ink-secondary">
                          {item.features.map((feat) => (
                            <li key={feat} className="flex items-start gap-2.5">
                              <Check className="w-4 h-4 mt-0.5 text-brand shrink-0" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="mt-8">
                      {cta.disabled || !cta.to ? (
                        <Button
                          intent="secondary"
                          size="xl"
                          disabled
                          className="w-full"
                          data-qa={cta.qa}
                        >
                          {cta.label}
                        </Button>
                      ) : (
                        <Button asChild intent={cta.intent} size="xl" className="w-full">
                          <Link to={cta.to} data-qa={cta.qa}>
                            <span>{cta.label}</span>
                          </Link>
                        </Button>
                      )}
                      {cta.secondaryNote && (
                        <p className="mt-2 text-center type-metadata text-ink-tertiary">
                          {cta.secondaryNote}
                        </p>
                      )}
                    </div>
                  </Surface>
                </Reveal>
              );
            })}
          </div>

          {/* 3. Detailed Feature Comparison */}
          <div className="max-w-4xl mx-auto px-4 sm:px-6 md:px-10 mt-24">
            <Reveal>
              <div className="text-center mb-8">
                <p className="type-eyebrow text-ink-tertiary mb-2">Feature Matrix</p>
                <h2 className="type-section-title text-ink-primary font-medium">
                  Detailed side-by-side comparison
                </h2>
              </div>

              <PlanComparisonTable features={features} plans={plans} />
            </Reveal>
          </div>
        </section>

        {/* 4. Pricing FAQ — Dedicated commercial, upgrade, cancellation, and invoice questions */}
        <MarketingSection id="pricing-faq" tone="panel" border="t" className="py-20 md:py-28">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 md:px-10" data-qa="pricing-faq-section">
            <Reveal>
              <div className="text-center">
                <p className="type-eyebrow text-ink-tertiary mb-4">Billing &amp; Plan Questions</p>
                <h2 className="type-marketing-title text-ink-primary">
                  Pricing FAQ
                </h2>
              </div>
            </Reveal>

            <MarketingFaqList faqs={pricingFaqs} />
          </div>
        </MarketingSection>

        {/* 5. Final CTA & Truthful Legal Footnote */}
        <section className="py-16 md:py-20">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 md:px-10 text-center space-y-5">
            <h2 className="type-section-title text-ink-primary">
              {isAuthenticated ? 'Ready to review your options?' : 'Start your repertoire calmly'}
            </h2>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {isAuthenticated ? (
                <Button asChild intent="primary" size="lg">
                  <Link to="/plans" data-qa="pricing-final-plans-cta">View plans</Link>
                </Button>
              ) : (
                <>
                  <Button asChild intent="primary" size="lg">
                    <Link to="/register?returnTo=%2Fplans" data-qa="pricing-final-get-started">
                      Get started
                    </Link>
                  </Button>
                  <Button asChild intent="secondary" size="lg">
                    <Link to="/login?returnTo=%2Fplans" data-qa="pricing-final-signin">
                      Sign in
                    </Link>
                  </Button>
                </>
              )}
            </div>

            <p className="mx-auto max-w-xl type-metadata text-ink-tertiary pt-2">
              Paid subscriptions process securely through Stripe Hosted Checkout when billing is enabled. Prices are shown
              in US dollars. By continuing you agree to our{' '}
              <Link to="/legal/terms" className="underline hover:text-ink-primary">Terms</Link> and{' '}
              <Link to="/legal/privacy" className="underline hover:text-ink-primary">Privacy Policy</Link>.
            </p>
          </div>
        </section>
      </AppPage>
    </PublicShell>
  );
}
