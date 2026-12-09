import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, ArrowUpRight, Check, CreditCard, Loader2 } from 'lucide-react';
import AppPage from '@/components/patterns/AppPage';
import PageHeader from '@/components/patterns/PageHeader';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { SegmentedControl, SegmentedControlItem } from '@/components/patterns/SegmentedControl';
import { usePrototypeStore } from '@/stores/prototypeStore';
import {
  buildPlanCatalog,
  checkoutPath,
  determinePlanTransition,
  formatPrice,
  intervalLabel,
  intervalNoun,
  monthlyEquivalent,
  yearlySavingPercent,
} from '@/lib/commercial';
import {
  getBillingCapabilities,
  getPlanChangeQuote,
  requestSubscriptionChange,
} from '@/lib/billingService';
import {
  getEffectiveScoreUsage,
  getImportQuota,
  getScoreQuota,
  getStorageQuota,
  getStorageUsageState,
  normalizeSubscription,
  parseStorageToBytes,
} from '@/lib/commercialEntitlements';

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

/** @returns {{ label: string, variant: 'default' | 'secondary' | 'destructive' | 'outline' }} */
function statusBadgeProps(status) {
  switch (status) {
    case 'active':
      return { label: 'Currently active', variant: 'secondary' };
    case 'trialing':
      return { label: 'Trial active', variant: 'default' };
    case 'cancel_at_period_end':
      return { label: 'Ending soon', variant: 'outline' };
    case 'past_due':
      return { label: 'Past due', variant: 'destructive' };
    case 'unpaid':
      return { label: 'Unpaid', variant: 'destructive' };
    case 'canceled':
      return { label: 'Canceled', variant: 'outline' };
    case 'incomplete':
      return { label: 'Pending', variant: 'outline' };
    case 'incomplete_expired':
      return { label: 'Expired', variant: 'outline' };
    case 'paused':
      return { label: 'Paused', variant: 'outline' };
    case 'free':
    default:
      return { label: 'Current tier', variant: 'secondary' };
  }
}

export default function Plans() {
  const storeSubscription = usePrototypeStore((s) => s.subscription);
  const plans = usePrototypeStore((s) => s.plans);
  const scores = usePrototypeStore((s) => s.scores);
  const imports = usePrototypeStore((s) => s.imports);

  const { subscription: effectiveSubscription, isLoading } =
    resolveDevPreviewSubscription(storeSubscription);
  const norm = normalizeSubscription(effectiveSubscription, plans, { isLoading });
  const catalog = useMemo(() => buildPlanCatalog(plans), [plans]);
  const capabilities = getBillingCapabilities();

  const [yearly, setYearly] = useState(norm.billingInterval === 'yearly');
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteResult, setQuoteResult] = useState(null);
  const [changeSubmitting, setChangeSubmitting] = useState(false);
  const [changeNotice, setChangeNotice] = useState('');

  const targetInterval = yearly ? 'yearly' : 'monthly';
  const currentCatalogItem = norm.planId
    ? catalog.find((item) => item.planId === norm.planId) || null
    : null;
  const badge = statusBadgeProps(norm.status);

  const effectiveUsage = getEffectiveScoreUsage(scores, imports);
  const storageState = norm.planId
    ? getStorageUsageState(norm.usage?.storage || '0 MB', norm.planId, plans)
    : null;
  const scoreQuota = norm.planId ? getScoreQuota(norm.planId, plans) : null;
  const importQuota = norm.planId ? getImportQuota(norm.planId, plans) : null;
  const storageQuota = norm.planId ? getStorageQuota(norm.planId, plans) : null;

  const isPaidTier = Boolean(norm.planId && norm.planId !== 'free');
  const currentPrice =
    currentCatalogItem && currentCatalogItem.availability === 'available'
      ? isPaidTier && norm.billingInterval
        ? currentCatalogItem.price[norm.billingInterval]
        : 0
      : null;

  const selectedTarget = selectedPlanId
    ? catalog.find((item) => item.planId === selectedPlanId) || null
    : null;
  const selectedTransition = selectedTarget
    ? determinePlanTransition(selectedTarget.planId, targetInterval, norm, catalog)
    : null;

  useEffect(() => {
    if (!selectedTarget || !selectedTransition?.canTransition) {
      setQuoteResult(null);
      setQuoteLoading(false);
      return undefined;
    }

    let active = true;
    setQuoteLoading(true);
    setChangeNotice('');
    getPlanChangeQuote(selectedTarget.planId, targetInterval)
      .then((res) => {
        if (!active) return;
        setQuoteResult(res);
      })
      .catch(() => {
        if (!active) return;
        setQuoteResult({
          ok: false,
          configured: capabilities.configured,
          status: 'error',
          error: 'Unable to retrieve pricing quote right now.',
          data: null,
        });
      })
      .finally(() => {
        if (active) setQuoteLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedPlanId, selectedTransition?.canTransition, targetInterval, capabilities.configured]);

  const handleSelectPlan = (item) => {
    setSelectedPlanId(item.planId);
    setChangeNotice('');
  };

  const handleConfirmPlanChange = async () => {
    if (!selectedTarget || changeSubmitting) return;
    setChangeNotice('');
    setChangeSubmitting(true);
    try {
      const res = await requestSubscriptionChange(selectedTarget.planId, targetInterval);
      if (res.ok) {
        setChangeNotice(
          res.data?.message ||
            `Subscription update requested for Yueora ${selectedTarget.name}. Status updates once confirmed by Stripe.`
        );
      } else {
        setChangeNotice(
          res.error ||
            'Plan changes require connected server-side Stripe billing. No changes were applied.'
        );
      }
    } catch {
      setChangeNotice('Unable to process subscription change right now. Please try again.');
    } finally {
      setChangeSubmitting(false);
    }
  };

  const saving = yearlySavingPercent(plans?.plus || plans?.pro);

  const currentPeriodAmount =
    currentCatalogItem && currentCatalogItem.availability === 'available'
      ? currentCatalogItem.price[targetInterval]
      : null;
  const targetPeriodAmount =
    selectedTarget && selectedTarget.availability === 'available'
      ? selectedTarget.price[targetInterval]
      : null;
  const priceDelta =
    currentPeriodAmount !== null && targetPeriodAmount !== null
      ? targetPeriodAmount - currentPeriodAmount
      : null;

  return (
    <AppPage size="standard" className="space-y-8" data-qa="plans-page">
      <PageHeader
        title="Choose your plan"
        description="Find the right plan for your musical journey."
        primaryAction={
          <Button intent="secondary" size="sm" asChild>
            <Link to="/settings/billing" data-qa="plans-to-billing-link">
              <CreditCard className="icon-xs" />
              <span>Billing &amp; invoices</span>
            </Link>
          </Button>
        }
      />

      {/* A. Current Plan Summary */}
      <section aria-label="Current plan summary" data-qa="plans-current-summary" data-subscription-status={norm.status}>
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

        {norm.isAvailable && currentCatalogItem && (
          <Surface padding="md" tone="panel">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="type-caption text-ink-tertiary">Current plan</p>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="type-section-title text-ink-primary" data-qa="plans-current-name">
                    Yueora {currentCatalogItem.name}
                  </h2>
                  <Badge variant={badge.variant} shape="pill" data-qa="plans-current-badge">
                    {badge.label}
                  </Badge>
                </div>
                <p className="type-body-small text-ink-secondary" data-qa="plans-current-billing">
                  {!isPaidTier && '$0 · Free plan'}
                  {isPaidTier && currentPrice !== null && norm.billingInterval && (
                    <>
                      {intervalLabel(norm.billingInterval)} billing · {formatPrice(currentPrice)} /{' '}
                      {intervalNoun(norm.billingInterval)}
                    </>
                  )}
                  {isPaidTier && (currentPrice === null || !norm.billingInterval) && (
                    'Billing interval pending confirmation'
                  )}
                </p>
                {norm.status === 'active' && norm.renewal && (
                  <p className="type-metadata text-ink-tertiary" data-qa="plans-renewal-date">
                    Renews on {norm.renewal}
                  </p>
                )}
                {norm.status === 'trialing' && norm.trialEndsAt && (
                  <p className="type-metadata text-ink-tertiary" data-qa="plans-trial-date">
                    Trial ends {norm.trialEndsAt}
                  </p>
                )}
                {norm.status === 'cancel_at_period_end' && norm.cancelAt && (
                  <p className="type-metadata text-ink-tertiary" data-qa="plans-cancel-date">
                    Active until {norm.cancelAt}
                  </p>
                )}
              </div>

              {scoreQuota && importQuota && storageQuota && (
                <div className="w-full space-y-2.5 sm:max-w-xs" data-qa="plans-usage-summary">
                  <UsageBar label="Scores" value={effectiveUsage.effectiveCount} limit={scoreQuota.label} />
                  <UsageBar label="Imports this month" value={norm.usage?.imports ?? 0} limit={importQuota.label} />
                  <UsageBar label="Storage" value={norm.usage?.storage || '0 MB'} limit={storageQuota.limit} />
                </div>
              )}
            </div>

            {storageState?.isAtLimit ? (
              <Notice tone="neutral" padding="sm" className="mt-4">
                <p className="type-metadata">Storage limit reached. Free up space or upgrade your plan.</p>
              </Notice>
            ) : storageState?.isNearLimit ? (
              <Notice tone="neutral" padding="sm" className="mt-4">
                <p className="type-metadata">Storage is nearly full. New recordings may need additional space.</p>
              </Notice>
            ) : null}

            {(norm.status === 'past_due' || norm.status === 'unpaid') && (
              <Notice tone="danger" padding="sm" className="mt-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 icon-xs shrink-0" />
                    <p className="type-body-small">
                      Payment failed. Update your payment method before starting a plan change.
                    </p>
                  </div>
                  <Button intent="secondary" size="sm" asChild>
                    <Link to="/settings/billing">Update payment method</Link>
                  </Button>
                </div>
              </Notice>
            )}
          </Surface>
        )}
      </section>

      {/* B. Plan Change Summary & Confirmation */}
      {selectedTarget && selectedTransition?.canTransition && (
        <Surface padding="md" border="brand" tone="panel" data-qa="plans-change-summary">
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="type-caption text-brand">Review plan change</p>
                <h2 className="mt-0.5 type-section-title text-ink-primary">
                  {currentCatalogItem ? `${currentCatalogItem.name} → ${selectedTarget.name}` : selectedTarget.name}
                </h2>
              </div>
              <Button intent="quiet" size="sm" onClick={() => setSelectedPlanId(null)}>
                Back to plans
              </Button>
            </div>

            <Separator />

            <dl className="grid gap-3 type-body-small sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="type-caption text-ink-tertiary">New plan</dt>
                <dd className="mt-0.5 font-medium text-ink-primary">Yueora {selectedTarget.name}</dd>
              </div>
              <div>
                <dt className="type-caption text-ink-tertiary">Billing interval</dt>
                <dd className="mt-0.5 text-ink-primary">
                  {selectedTarget.planId === 'free' ? 'None' : intervalLabel(targetInterval)}
                </dd>
              </div>
              <div>
                <dt className="type-caption text-ink-tertiary">Plan rate</dt>
                <dd className="mt-0.5 text-ink-primary">
                  {selectedTarget.availability === 'available'
                    ? selectedTarget.planId === 'free'
                      ? '$0'
                      : `${formatPrice(targetPeriodAmount)} / ${intervalNoun(targetInterval)}`
                    : 'Unavailable'}
                </dd>
              </div>
              <div>
                <dt className="type-caption text-ink-tertiary">Price difference</dt>
                <dd className="mt-0.5 text-ink-primary">
                  {priceDelta === null
                    ? 'Confirmed at checkout'
                    : priceDelta === 0
                      ? '$0 change'
                      : `${priceDelta > 0 ? '+' : '-'}${formatPrice(Math.abs(priceDelta))} / ${intervalNoun(targetInterval)}`}
                </dd>
              </div>
            </dl>

            {quoteLoading ? (
              <div className="flex items-center gap-2 type-metadata text-ink-secondary">
                <Loader2 className="icon-xs animate-spin" />
                <span>Checking server billing quote…</span>
              </div>
            ) : quoteResult?.ok && quoteResult.data ? (
              <Surface padding="sm" tone="canvas" data-qa="plans-quote-live">
                <dl className="grid gap-3 type-metadata sm:grid-cols-3">
                  <div>
                    <dt className="type-caption text-ink-tertiary">Estimated due now</dt>
                    <dd className="mt-0.5 text-ink-primary font-medium">
                      {quoteResult.data.immediateCharge || 'Confirmed at checkout'}
                    </dd>
                  </div>
                  <div>
                    <dt className="type-caption text-ink-tertiary">Applicable taxes</dt>
                    <dd className="mt-0.5 text-ink-primary">
                      {quoteResult.data.applicableTaxes || 'Calculated at checkout'}
                    </dd>
                  </div>
                  <div>
                    <dt className="type-caption text-ink-tertiary">Effective timing</dt>
                    <dd className="mt-0.5 text-ink-primary">
                      {quoteResult.data.effectiveTiming || 'Confirmed by billing service'}
                    </dd>
                  </div>
                </dl>
              </Surface>
            ) : (
              <Notice tone="neutral" padding="sm" data-qa="plans-quote-unconfigured">
                <p className="type-metadata text-ink-secondary">
                  {quoteResult?.error ||
                    'Exact proration, applicable taxes, and effective timing (immediate vs. next billing cycle) will be confirmed once Stripe billing is connected.'}
                </p>
              </Notice>
            )}

            {changeNotice && (
              <Notice tone="neutral" padding="sm" data-qa="plans-change-notice">
                <p className="type-metadata text-ink-secondary">{changeNotice}</p>
              </Notice>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {selectedTransition.requiresCheckout ? (
                <Button intent="primary" size="md" asChild>
                  <Link
                    to={checkoutPath(selectedTarget.planId, targetInterval)}
                    data-qa="plans-continue-checkout"
                  >
                    <span>Continue to checkout</span>
                    <ArrowRight className="icon-xs" />
                  </Link>
                </Button>
              ) : (
                <Button
                  intent="primary"
                  size="md"
                  onClick={handleConfirmPlanChange}
                  disabled={changeSubmitting}
                  data-qa="plans-confirm-change-button"
                >
                  {changeSubmitting ? (
                    <>
                      <Loader2 className="icon-xs animate-spin" />
                      <span>Submitting request…</span>
                    </>
                  ) : (
                    <>
                      <span>{selectedTransition.ctaLabel}</span>
                      <ArrowUpRight className="icon-xs" />
                    </>
                  )}
                </Button>
              )}

              <Button intent="secondary" size="md" onClick={() => setSelectedPlanId(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </Surface>
      )}

      {/* C. Plan Selection Catalog */}
      <section className="space-y-5" aria-label="Available plans">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="type-section-title text-ink-primary">Compare plans</h2>
            <p className="type-body-small text-ink-secondary">
              Select a tier to review changes before continuing.
            </p>
          </div>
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
            const isSelected = selectedPlanId === item.planId;
            const periodPrice = item.availability === 'available' ? item.price[targetInterval] : null;
            const isHighlighted = transition.isCurrent || isSelected;

            return (
              <Surface
                key={item.planId}
                tone="panel"
                padding="md"
                border={isHighlighted ? 'brand' : 'subtle'}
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
                  {transition.isCurrent ? (
                    <Button
                      intent="secondary"
                      size="md"
                      disabled
                      className="w-full"
                      data-qa={`plan-card-cta-${item.planId}`}
                    >
                      Current plan
                    </Button>
                  ) : (
                    <Button
                      intent={
                        transition.actionType === 'upgrade' || transition.actionType === 'choose'
                          ? 'primary'
                          : 'secondary'
                      }
                      size="md"
                      disabled={!transition.canTransition}
                      onClick={() => handleSelectPlan(item)}
                      className="w-full"
                      data-qa={`plan-card-cta-${item.planId}`}
                    >
                      {transition.ctaLabel}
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

function UsageBar({ label, value, limit }) {
  const isStorage = typeof label === 'string' && label.toLowerCase().includes('storage');
  const numValue = isStorage
    ? parseStorageToBytes(value)
    : typeof value === 'number'
      ? value
      : parseFloat(value);
  const numLimit = isStorage
    ? parseStorageToBytes(limit)
    : typeof limit === 'number'
      ? limit
      : parseFloat(limit);
  const isUnlimited = typeof limit === 'string' && limit.toLowerCase().includes('unlimited');
  const hasNumericLimit =
    !isUnlimited && !Number.isNaN(numValue) && !Number.isNaN(numLimit) && numLimit > 0;
  const pct = hasNumericLimit
    ? Math.min(100, Math.max(0, Math.round((numValue / numLimit) * 100)))
    : null;

  return (
    <div>
      <div className="flex justify-between type-body-small">
        <span className="text-ink-secondary">{label}</span>
        <span className="text-ink-primary">
          {value} / {limit}
        </span>
      </div>
      {pct !== null && <Progress value={pct} className="mt-1 h-1.5" />}
    </div>
  );
}
