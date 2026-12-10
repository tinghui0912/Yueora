import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Loader2 } from 'lucide-react';
import AppPage from '@/components/patterns/AppPage';
import PageHeader from '@/components/patterns/PageHeader';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { SegmentedControl, SegmentedControlItem } from '@/components/patterns/SegmentedControl';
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

function resolveDevPreviewSubscription(rawSubscription) {
  if (!import.meta.env.DEV || typeof window === 'undefined') {
    return { subscription: rawSubscription, isLoading: false };
  }
  const stateParam = new URLSearchParams(window.location.search).get('state');
  if (!stateParam) {
    return { subscription: rawSubscription, isLoading: false };
  }

  const baseUsage = rawSubscription?.usage || { imports: 1, storage: '42 MB' };
  const presets = {
    loading: { subscription: null, isLoading: true },
    unavailable: { subscription: { status: 'unavailable' }, isLoading: false },
    free: { subscription: { plan: 'free', status: 'free', usage: baseUsage }, isLoading: false },
    active: {
      subscription: {
        plan: 'plus',
        status: 'active',
        billingInterval: 'monthly',
        renewal: 'May 1, 2026',
        usage: baseUsage,
      },
      isLoading: false,
    },
    pro: {
      subscription: {
        plan: 'pro',
        status: 'active',
        billingInterval: 'monthly',
        renewal: 'May 1, 2026',
        usage: baseUsage,
      },
      isLoading: false,
    },
    trialing: {
      subscription: {
        plan: 'plus',
        status: 'trialing',
        billingInterval: 'monthly',
        trialEndsAt: 'May 8, 2026',
        renewal: 'May 8, 2026',
        usage: baseUsage,
      },
      isLoading: false,
    },
    cancel_at_period_end: {
      subscription: {
        plan: 'plus',
        status: 'cancel_at_period_end',
        billingInterval: 'monthly',
        cancelAt: 'May 1, 2026',
        renewal: 'May 1, 2026',
        usage: baseUsage,
      },
      isLoading: false,
    },
    cancelling: {
      subscription: {
        plan: 'plus',
        status: 'cancel_at_period_end',
        billingInterval: 'monthly',
        cancelAt: 'May 1, 2026',
        renewal: 'May 1, 2026',
        usage: baseUsage,
      },
      isLoading: false,
    },
    past_due: {
      subscription: {
        plan: 'plus',
        status: 'past_due',
        billingInterval: 'monthly',
        renewal: 'May 1, 2026',
        usage: baseUsage,
      },
      isLoading: false,
    },
    unpaid: {
      subscription: {
        plan: 'plus',
        status: 'unpaid',
        billingInterval: 'monthly',
        renewal: null,
        usage: baseUsage,
      },
      isLoading: false,
    },
    canceled: {
      subscription: {
        plan: 'plus',
        status: 'canceled',
        billingInterval: 'monthly',
        renewal: null,
        usage: baseUsage,
      },
      isLoading: false,
    },
    incomplete: {
      subscription: {
        plan: 'plus',
        status: 'incomplete',
        billingInterval: 'monthly',
        renewal: null,
        usage: baseUsage,
      },
      isLoading: false,
    },
    incomplete_expired: {
      subscription: {
        plan: 'plus',
        status: 'incomplete_expired',
        billingInterval: 'monthly',
        renewal: null,
        usage: baseUsage,
      },
      isLoading: false,
    },
    paused: {
      subscription: {
        plan: 'plus',
        status: 'paused',
        billingInterval: 'monthly',
        renewal: null,
        usage: baseUsage,
      },
      isLoading: false,
    },
  };

  const preset = presets[stateParam.toLowerCase()];
  return preset || { subscription: rawSubscription, isLoading: false };
}

export default function Plans() {
  const storeSubscription = usePrototypeStore((s) => s.subscription);
  const plans = usePrototypeStore((s) => s.plans);

  const { subscription: effectiveSubscription, isLoading } =
    resolveDevPreviewSubscription(storeSubscription);
  const norm = normalizeSubscription(effectiveSubscription, plans, { isLoading });
  const catalog = useMemo(() => buildPlanCatalog(plans), [plans]);

  const [yearly, setYearly] = useState(norm.billingInterval === 'yearly');
  const targetInterval = yearly ? 'yearly' : 'monthly';
  const saving = yearlySavingPercent(plans?.plus || plans?.pro);

  return (
    <AppPage size="wide" className="space-y-8" data-qa="plans-page">
      <PageHeader
        title="Choose your plan"
        description="Find the right plan for your musical journey."
      />

      {norm.status === 'loading' && (
        <Surface padding="md" tone="panel" data-qa="plans-loading-state">
          <div className="flex items-center gap-2.5 type-body-small text-ink-secondary">
            <Loader2 className="icon-xs animate-spin text-ink-tertiary" />
            <span>Checking your current plan…</span>
          </div>
        </Surface>
      )}

      {norm.status === 'unavailable' && (
        <Notice tone="neutral" padding="md" data-qa="plans-unavailable-state">
          <p className="type-body-small font-medium text-ink-primary">
            Plan details are currently unavailable
          </p>
          <p className="mt-1 type-metadata text-ink-secondary">
            We couldn&apos;t load your subscription status right now. Please refresh or check back shortly before changing plans.
          </p>
        </Notice>
      )}

      <section className="space-y-5" aria-label="Available plans">
        <div className="flex flex-wrap items-center justify-end gap-4">
          <SegmentedControl
            value={targetInterval}
            onValueChange={(val) => setYearly(val === 'yearly')}
            size="regular"
            aria-label="Billing interval"
            data-qa="plans-interval-switch"
          >
            <SegmentedControlItem value="monthly">Monthly</SegmentedControlItem>
            <SegmentedControlItem value="yearly">
              Yearly <span className="ml-1.5 type-metadata text-brand font-semibold">save {saving}%</span>
            </SegmentedControlItem>
          </SegmentedControl>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3" data-qa="plans-catalog-grid">
          {catalog.map((item) => {
            const transition = determinePlanTransition(item.planId, targetInterval, norm, catalog);
            const periodPrice = item.availability === 'available' ? item.price[targetInterval] : null;

            return (
              <Surface
                key={item.planId}
                tone="panel"
                padding="md"
                border={transition.isCurrent ? 'brand' : 'subtle'}
                className="flex flex-col justify-between gap-6"
                data-qa={`plan-card-${item.planId}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="type-eyebrow text-ink-tertiary">{item.eyebrow}</span>
                    {transition.isCurrent ? (
                      <Badge variant="default" shape="pill" data-qa={`plan-current-badge-${item.planId}`}>
                        Current plan
                      </Badge>
                    ) : item.badge ? (
                      <Badge variant="secondary" shape="pill">
                        {item.badge}
                      </Badge>
                    ) : null}
                  </div>

                  <h3 className="mt-3 type-display font-medium text-ink-primary">{item.name}</h3>
                  <p className="mt-1.5 type-body-small text-ink-secondary">{item.description}</p>

                  {item.availability === 'available' && periodPrice !== null ? (
                    <div className="mt-5">
                      <div className="flex items-baseline gap-1">
                        <span className="type-display font-medium text-ink-primary">
                          {formatPrice(periodPrice)}
                        </span>
                        <span className="type-metadata text-ink-tertiary">
                          /{item.planId === 'free' ? 'month' : intervalNoun(targetInterval)}
                        </span>
                      </div>
                      <p className="mt-1 type-metadata text-ink-tertiary">
                        {item.planId === 'free'
                          ? 'Free forever.'
                          : yearly
                            ? `${formatPrice(monthlyEquivalent(item.raw, 'yearly'))} a month, billed annually`
                            : 'Billed monthly.'}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-5 type-body-small text-ink-tertiary">Pricing unavailable</p>
                  )}

                  <Separator className="mt-5" />

                  <ul className="mt-4 space-y-2 type-body-small text-ink-secondary">
                    {item.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="mt-0.5 icon-xs shrink-0 text-brand" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  {transition.isCurrent || !transition.canTransition ? (
                    <Button
                      intent="secondary"
                      size="md"
                      disabled
                      className="w-full"
                      data-qa={`plan-card-cta-${item.planId}`}
                    >
                      {transition.ctaLabel}
                    </Button>
                  ) : (
                    <Button
                      intent={
                        transition.actionType === 'upgrade' || transition.actionType === 'choose'
                          ? 'primary'
                          : 'secondary'
                      }
                      size="md"
                      asChild
                      className="w-full"
                    >
                      <Link
                        to={checkoutPath(item.planId, targetInterval)}
                        data-qa={`plan-card-cta-${item.planId}`}
                      >
                        {transition.ctaLabel}
                      </Link>
                    </Button>
                  )}
                </div>
              </Surface>
            );
          })}
        </div>
      </section>
    </AppPage>
  );
}
