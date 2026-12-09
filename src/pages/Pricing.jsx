import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ArrowRight } from 'lucide-react';
import PublicShell from '@/components/public/PublicShell';
import AppPage from '@/components/patterns/AppPage';
import Surface from '@/components/patterns/Surface';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import PlanComparisonTable from '@/components/commercial/PlanComparisonTable';
import Reveal from '@/components/public/Reveal';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { checkoutPath, formatPrice, intervalNoun, monthlyEquivalent, yearlySavingPercent } from '@/lib/commercial';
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

export default function Pricing() {
  const [yearly, setYearly] = useState(false);
  const { isAuthenticated } = useAuth();
  const plans = usePrototypeStore((s) => s.plans);
  const subscription = usePrototypeStore((s) => s.subscription);
  const scores = usePrototypeStore((s) => s.scores);
  const activeScoresCount = (scores || []).filter((s) => s.ownership !== 'trash').length;

  const interval = yearly ? 'yearly' : 'monthly';
  const saving = yearlySavingPercent(plans.plus || plans.pro);
  const normSub = normalizeSubscription(subscription, plans);
  const hasPaidSub = normSub.hasPaidAccess;
  const onPlus = hasPaidSub && normSub.planId === 'plus';
  const onPro = hasPaidSub && normSub.planId === 'pro';

  const freeDestination = isAuthenticated
    ? hasPaidSub
      ? '/settings/subscription'
      : activeScoresCount > 0
        ? '/practice'
        : '/add-score'
    : '/register';

  const plusDestination = isAuthenticated
    ? hasPaidSub
      ? '/settings/subscription'
      : checkoutPath('plus', interval)
    : `/register?returnTo=${encodeURIComponent(checkoutPath('plus', interval))}`;

  const proDestination = isAuthenticated
    ? hasPaidSub
      ? '/settings/subscription'
      : checkoutPath('pro', interval)
    : `/register?returnTo=${encodeURIComponent(checkoutPath('pro', interval))}`;

  return (
    <PublicShell>
      <AppPage size="full" padding="none">
        {/* 1. Header Section */}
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

              {/* Billing Cycle Pill Switch */}
              <div className="mt-8">
                <SegmentedControl
                  value={yearly ? 'yearly' : 'monthly'}
                  onValueChange={(val) => setYearly(val === 'yearly')}
                  size="regular"
                  aria-label="Billing cycle"
                >
                  <SegmentedControlItem value="monthly">
                    Monthly
                  </SegmentedControlItem>
                  <SegmentedControlItem value="yearly">
                    Yearly <span className="ml-1.5 type-metadata text-brand font-semibold">save {saving}%</span>
                  </SegmentedControlItem>
                </SegmentedControl>
              </div>
            </Reveal>
          </div>
        </section>

        {/* 2. 3-Column Plan Cards Section — UGC Services Parity (Free | Plus | Pro) */}
        <section className="pb-24 md:pb-36">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Free Plan (White Panel) */}
            <Reveal delay={0.05} y={32}>
              <Surface padding="lg" interactive className="h-full sm:p-8 md:p-9 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <span className="type-eyebrow text-ink-tertiary">
                      Starter
                    </span>
                    <span className="type-caption text-ink-tertiary">
                      Free Tier
                    </span>
                  </div>

                  <h3 className="type-display font-medium text-ink-primary">
                    {plans.free.name}
                  </h3>
                  <p className="mt-2.5 type-body-small text-ink-secondary">
                    A personal starter library to begin your musical journey calmly.
                  </p>

                  <div className="mt-6 flex items-baseline gap-1">
                    <span className="type-display font-medium text-ink-primary">$0</span>
                    <span className="type-metadata text-ink-tertiary">/month</span>
                  </div>
                  <p className="mt-1 type-metadata text-ink-tertiary">
                    Free forever. No credit card required.
                  </p>

                  <Separator className="mt-7" />
                  <div className="pt-5">
                    <ul className="space-y-3 type-body-small text-ink-secondary">
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-ink-primary shrink-0" />
                        <span>{plans.free.scores} in your library</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-ink-primary shrink-0" />
                        <span>{plans.free.imports}</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-ink-primary shrink-0" />
                        <span>{plans.free.storage} storage</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-ink-primary shrink-0" />
                        <span>{plans.free.sharing} sharing</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-ink-primary shrink-0" />
                        <span>Acoustic score listener &amp; practice stand</span>
                      </li>
                    </ul>
                  </div>
                </div>

                <div className="mt-8">
                  <Button asChild intent="secondary" size="xl" className="w-full">
                    <Link to={freeDestination}>
                      {hasPaidSub ? 'Manage subscription' : 'Start free'}
                    </Link>
                  </Button>
                </div>
              </Surface>
            </Reveal>

            {/* Plus Plan — Featured Middle Panel (Most Popular) */}
            <Reveal delay={0.1} y={32}>
              <Surface padding="lg" border="brand" interactive className="relative h-full sm:p-8 md:p-9 flex flex-col justify-between">
                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-6">
                    <span className="type-eyebrow text-brand">
                      Regular Musician
                    </span>
                    <Badge variant="default">Most Popular</Badge>
                  </div>

                  <h3 className="type-display font-medium text-ink-primary">
                    {plans.plus.name}
                  </h3>
                  <p className="mt-2.5 type-body-small text-ink-secondary">
                    For active players who build a solid repertoire and value practice insights.
                  </p>

                  <div className="mt-6 flex items-baseline gap-1.5">
                    <span className="type-display font-medium text-ink-primary">
                      {formatPrice(yearly ? plans.plus.priceYearly : plans.plus.priceMonthly)}
                    </span>
                    <span className="type-metadata text-ink-tertiary">
                      /{intervalNoun(interval)}
                    </span>
                  </div>
                  <p className="mt-1 type-metadata text-ink-tertiary">
                    {yearly
                      ? `${formatPrice(monthlyEquivalent(plans.plus, 'yearly'))} a month, billed annually`
                      : 'Billed monthly. Change or cancel anytime.'}
                  </p>

                  <Separator className="mt-7" />
                  <div className="pt-5">
                    <ul className="space-y-3 type-body-small text-ink-primary">
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-brand shrink-0" />
                        <span><strong>{plans.plus.scores}</strong> in your library</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-brand shrink-0" />
                        <span><strong>{plans.plus.imports}</strong></span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-brand shrink-0" />
                        <span><strong>{plans.plus.storage}</strong> storage</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-brand shrink-0" />
                        <span>{plans.plus.sharing} sharing</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-brand shrink-0" />
                        <span>Practice insights &amp; progress journal</span>
                      </li>
                    </ul>
                  </div>
                </div>

                <div className="relative z-10 mt-8">
                  {onPlus ? (
                    <>
                      <Button
                        asChild
                        intent="secondary"
                        size="xl"
                        className="w-full"
                      >
                        <Link to="/settings/subscription" data-qa="pricing-plus-manage">
                          Manage subscription
                        </Link>
                      </Button>
                      <p className="mt-2 text-center type-metadata text-ink-tertiary">
                        Current plan
                      </p>
                    </>
                  ) : hasPaidSub ? (
                    <>
                      <Button
                        asChild
                        intent="secondary"
                        size="xl"
                        className="w-full"
                      >
                        <Link to="/settings/subscription" data-qa="pricing-plus-manage">
                          Manage subscription
                        </Link>
                      </Button>
                      <p className="mt-2 text-center type-metadata text-ink-tertiary">
                        Switch plans in Subscription settings.
                      </p>
                    </>
                  ) : (
                    <>
                      <Button
                        asChild
                        intent="primary"
                        size="xl"
                        className="w-full"
                      >
                        <Link to={plusDestination}>
                          <span>Start Plus</span>
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                      </Button>
                      <p className="mt-2 text-center type-metadata text-ink-tertiary">
                        {isAuthenticated ? 'Continue to checkout.' : 'Create an account, then continue.'}
                      </p>
                    </>
                  )}
                </div>
              </Surface>
            </Reveal>

            {/* Pro Plan — Highest Capability Tier (White Panel) */}
            <Reveal delay={0.15} y={32}>
              <Surface padding="lg" interactive className="h-full sm:p-8 md:p-9 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <span className="type-eyebrow text-ink-tertiary">
                      Devoted Repertoire
                    </span>
                    <span className="type-caption text-ink-tertiary">
                      Unlimited
                    </span>
                  </div>

                  <h3 className="type-display font-medium text-ink-primary">
                    {plans.pro.name}
                  </h3>
                  <p className="mt-2.5 type-body-small text-ink-secondary">
                    For devoted musicians who play regularly, preserve takes, and archive recordings.
                  </p>

                  <div className="mt-6 flex items-baseline gap-1.5">
                    <span className="type-display font-medium text-ink-primary">
                      {formatPrice(yearly ? plans.pro.priceYearly : plans.pro.priceMonthly)}
                    </span>
                    <span className="type-metadata text-ink-tertiary">
                      /{intervalNoun(interval)}
                    </span>
                  </div>
                  <p className="mt-1 type-metadata text-ink-tertiary">
                    {yearly
                      ? `${formatPrice(monthlyEquivalent(plans.pro, 'yearly'))} a month, billed annually`
                      : 'Billed monthly. Change or cancel anytime.'}
                  </p>

                  <Separator className="mt-7" />
                  <div className="pt-5">
                    <ul className="space-y-3 type-body-small text-ink-secondary">
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-ink-primary shrink-0" />
                        <span><strong>{plans.pro.scores}</strong> in your library</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-ink-primary shrink-0" />
                        <span><strong>{plans.pro.imports}</strong></span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-ink-primary shrink-0" />
                        <span><strong>{plans.pro.storage}</strong> storage</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-ink-primary shrink-0" />
                        <span>{plans.pro.sharing} sharing</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-ink-primary shrink-0" />
                        <span>Practice insights &amp; progress journal</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 mt-0.5 text-ink-primary shrink-0" />
                        <span><strong>Full recording downloads</strong></span>
                      </li>
                    </ul>
                  </div>
                </div>

                <div className="mt-8">
                  {onPro ? (
                    <>
                      <Button
                        asChild
                        intent="secondary"
                        size="xl"
                        className="w-full"
                      >
                        <Link to="/settings/subscription" data-qa="pricing-pro-manage">
                          Manage subscription
                        </Link>
                      </Button>
                      <p className="mt-2 text-center type-metadata text-ink-tertiary">
                        Current plan
                      </p>
                    </>
                  ) : hasPaidSub ? (
                    <>
                      <Button
                        asChild
                        intent="secondary"
                        size="xl"
                        className="w-full"
                      >
                        <Link to="/settings/subscription" data-qa="pricing-pro-manage">
                          Manage subscription
                        </Link>
                      </Button>
                      <p className="mt-2 text-center type-metadata text-ink-tertiary">
                        Upgrade or switch plans in Subscription settings.
                      </p>
                    </>
                  ) : (
                    <>
                      <Button
                        asChild
                        intent="primary"
                        size="xl"
                        className="w-full"
                      >
                        <Link to={proDestination}>
                          <span>Start Pro</span>
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                      </Button>
                      <p className="mt-2 text-center type-metadata text-ink-tertiary">
                        {isAuthenticated ? 'Continue to checkout.' : 'Create an account, then continue.'}
                      </p>
                    </>
                  )}
                </div>
              </Surface>
            </Reveal>
          </div>

          {/* 3. Detailed Side-by-Side Comparison (Feature | Free | Plus | Pro) */}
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

            {/* Billing and Legal Footnote */}
            <Reveal delay={0.1}>
              <div className="mt-12 text-center space-y-4">
                <p className="mx-auto max-w-xl type-metadata text-ink-tertiary">
                  Paid subscriptions process securely through Stripe Hosted Checkout when billing is enabled. Prices are shown
                  in US dollars. By continuing you agree to our{' '}
                  <Link to="/legal/terms" className="underline hover:text-ink-primary">Terms</Link> and{' '}
                  <Link to="/legal/privacy" className="underline hover:text-ink-primary">Privacy Policy</Link>.
                </p>

                <p className="type-body-small text-ink-secondary">
                  Already have an account?{' '}
                  <Link to="/login?returnTo=/pricing" className="font-medium text-brand hover:underline">
                    Log in
                  </Link>
                </p>
              </div>
            </Reveal>
          </div>
        </section>
      </AppPage>
    </PublicShell>
  );
}
