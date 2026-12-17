import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import PublicShell from '@/components/public/PublicShell';
import AppPage from '@/components/patterns/AppPage';
import Surface from '@/components/patterns/Surface';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import PlanComparisonTable from '@/components/commercial/PlanComparisonTable';
import MarketingSection, { MarketingFaqGrid } from '@/components/public/MarketingSection';
import StaffRibbon from '@/components/visuals/StaffRibbon';
import MarketingGraphic from '@/components/visuals/MarketingGraphic';
import Reveal from '@/components/public/Reveal';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import {
  buildPlanCatalog,
  determinePlanTransition,
  formatPrice,
  intervalNoun,
  monthlyEquivalent,
  yearlySavingPercent,
} from '@/lib/commercial';
import { normalizeSubscription } from '@/lib/commercialEntitlements';
import { MarketingButton } from '@/components/public/MarketingButton';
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
    a: 'Refund eligibility depends on final commercial policy and billing region. When server billing is active, you can reach out with your invoice details via Contact Us (/contact).',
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

  const plansPathForSelection = `/plans?plan=${encodeURIComponent(item.planId)}&interval=${encodeURIComponent(interval)}`;

  if (transition.actionType === 'upgrade') {
    return {
      label: transition.ctaLabel,
      to: plansPathForSelection,
      secondaryNote: null,
      intent: item.planId === 'plus' || normSub.planId === 'plus' ? 'primary' : 'secondary',
      disabled: false,
      qa: `pricing-auth-cta-${item.planId}`,
    };
  }

  if (transition.actionType === 'switch' || transition.actionType === 'choose') {
    return {
      label: transition.ctaLabel,
      to: plansPathForSelection,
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
        <MarketingSection tone="panel" border="b" className="pt-32 md:pt-40 pb-12">
          <StaffRibbon
            variant="subtle"
            className="pointer-events-none absolute inset-x-0 top-20 h-16 md:h-20"
          />
          <MarketingGraphic
            kind="arc"
            tone="lilac"
            position="pricing-top-right"
          />
          <div className="relative z-10 max-w-[1312px] mx-auto px-4 text-center">
            <Reveal className="mx-auto max-w-3xl">
              <p className="type-eyebrow text-brand mb-3">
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
        </MarketingSection>

        {/* 2. 3-Column Shared Plan Catalog Cards */}
        <MarketingSection tone="panel" className="py-16 md:py-20">
          <div className="max-w-[1312px] mx-auto px-4 grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-10">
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
                    elevation={item.planId === 'plus' ? 'raised' : 'none'}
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
                        <MarketingButton
                          intent="secondary"
                          size="md"
                          disabled
                          className="w-full"
                          data-qa={cta.qa}
                        >
                          {cta.label}
                        </MarketingButton>
                      ) : (
                        <MarketingButton asChild intent={cta.intent} size="md" className="w-full">
                          <Link
                            to={cta.to}
                            state={isAuthenticated ? { returnTo: '/pricing' } : undefined}
                            data-qa={cta.qa}
                          >
                            <span>{cta.label}</span>
                          </Link>
                        </MarketingButton>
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
        </MarketingSection>

        {/* 3. Detailed Feature Comparison */}
        <MarketingSection tone="canvas" border="y" className="py-16 md:py-24">
          <div className="max-w-[1312px] mx-auto px-4">
            <div className="mx-auto max-w-4xl">
              <Reveal>
                <div className="text-center mb-10">
                  <p className="type-eyebrow text-brand mb-2">Feature Matrix</p>
                  <h2 className="type-section-title text-ink-primary">
                    Detailed side-by-side comparison
                  </h2>
                </div>

                <PlanComparisonTable features={features} plans={plans} />
              </Reveal>
            </div>
          </div>
        </MarketingSection>

        {/* 4. Pricing FAQ — Two-column open Q&A grid inspired by Margin SectionFAQLayout2 */}
        <MarketingSection id="pricing-faq" tone="panel" className="py-16 md:py-24">
          <div className="max-w-[1312px] mx-auto px-4" data-qa="pricing-faq-section">
            <Reveal>
              <div className="mx-auto max-w-xl text-center">
                <p className="type-eyebrow text-brand mb-3">Billing &amp; Plan Questions</p>
                <h2 className="type-marketing-title text-ink-primary">
                  Pricing FAQ
                </h2>
              </div>
            </Reveal>

            <MarketingFaqGrid faqs={pricingFaqs} />
          </div>
        </MarketingSection>
      </AppPage>
    </PublicShell>
  );
}
