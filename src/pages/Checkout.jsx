import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Check, CreditCard, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import {
  INTERVALS,
  buildPlanCatalog,
  determinePlanTransition,
  formatPrice,
  intervalLabel,
  intervalNoun,
  planPrice,
  readCheckoutQuery,
} from '@/lib/commercial';
import { normalizeSubscription } from '@/lib/commercialEntitlements';
import {
  createCheckoutSession,
  getBillingCapabilities,
  getPlanChangeQuote,
  requestSubscriptionChange,
} from '@/lib/billingService';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import OrderSummary from '@/components/commercial/OrderSummary';
import StateMessage from '@/components/patterns/StateMessage';

export default function Checkout() {
  const navigate = useNavigate();
  const location = useLocation();
  const plans = usePrototypeStore((s) => s.plans);
  const subscription = usePrototypeStore((s) => s.subscription);

  // Single idempotency key per Checkout screen visit to prevent duplicate session creation
  const sessionKey = useRef(`cs-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`).current;
  const submittingRef = useRef(false);

  const search = location.search || (typeof window !== 'undefined' ? window.location.search : '');
  const params = new URLSearchParams(search || '');
  const requestedPlanId = params.get('plan') || '';
  const requestedInterval = params.get('interval') || 'monthly';
  const requestedPlan = plans?.[requestedPlanId] || null;
  const hasValidInterval = INTERVALS.includes(requestedInterval);
  const safeInterval = /** @type {'monthly' | 'yearly'} */ (
    requestedInterval === 'yearly' ? 'yearly' : 'monthly'
  );

  const { reason } = readCheckoutQuery(search, plans);
  const capabilities = getBillingCapabilities();
  const normSub = normalizeSubscription(subscription, plans);
  const catalog = useMemo(() => buildPlanCatalog(plans), [plans]);
  const transition =
    requestedPlan && hasValidInterval
      ? determinePlanTransition(requestedPlanId, safeInterval, normSub, catalog)
      : null;

  const isExistingSubscriberSwitch = Boolean(
    requestedPlan &&
      hasValidInterval &&
      normSub.hasPaidAccess &&
      transition?.canTransition &&
      !transition.requiresCheckout
  );

  const [processing, setProcessing] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteResult, setQuoteResult] = useState(null);
  const [changeNotice, setChangeNotice] = useState('');

  useEffect(() => {
    if (!isExistingSubscriberSwitch) {
      setQuoteResult(null);
      setQuoteLoading(false);
      return undefined;
    }

    let active = true;
    const safeInterval = /** @type {'monthly' | 'yearly'} */ (
      requestedInterval === 'yearly' ? 'yearly' : 'monthly'
    );
    setQuoteLoading(true);
    setChangeNotice('');
    getPlanChangeQuote(requestedPlanId, safeInterval)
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
  }, [isExistingSubscriberSwitch, requestedPlanId, requestedInterval, capabilities.configured]);

  if (!requestedPlan || !hasValidInterval) {
    return (
      <StateMessage
        icon={ShieldCheck}
        title="Nothing to check out"
        description={reason || 'That plan could not be found.'}
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/plans">Back to plans</Link>
          </Button>
        }
      />
    );
  }

  if (transition?.isCurrent) {
    return (
      <StateMessage
        icon={Check}
        tone="brand"
        title={`You're already on ${requestedPlan.name}`}
        description={`Your ${requestedPlan.name} subscription is already active${normSub.renewal ? ` and renews ${normSub.renewal}` : ''}. Review or change your plan anytime in Plans.`}
        secondaryAction={
          <Button intent="secondary" size="md" asChild>
            <Link to="/pricing">Public pricing</Link>
          </Button>
        }
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/plans">View plans</Link>
          </Button>
        }
      />
    );
  }

  if (!isExistingSubscriberSwitch && reason) {
    return (
      <StateMessage
        icon={ShieldCheck}
        title="Nothing to check out"
        description={reason}
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/plans">Back to plans</Link>
          </Button>
        }
      />
    );
  }

  const price = planPrice(requestedPlan, safeInterval);
  const currentCatalogItem = normSub.planId
    ? catalog.find((item) => item.planId === normSub.planId) || null
    : null;
  const targetCatalogItem = catalog.find((item) => item.planId === requestedPlanId) || null;
  const currentPeriodAmount =
    currentCatalogItem && currentCatalogItem.availability === 'available'
      ? currentCatalogItem.price[safeInterval]
      : null;
  const targetPeriodAmount =
    targetCatalogItem && targetCatalogItem.availability === 'available'
      ? targetCatalogItem.price[safeInterval]
      : null;
  const priceDelta =
    currentPeriodAmount !== null && targetPeriodAmount !== null
      ? targetPeriodAmount - currentPeriodAmount
      : null;

  const handleConfirmPlanChange = async (e) => {
    e.preventDefault();
    if (submittingRef.current || processing) return;

    submittingRef.current = true;
    setChangeNotice('');
    setProcessing(true);
    try {
      const res = await requestSubscriptionChange(requestedPlanId, safeInterval);
      if (res.ok) {
        setChangeNotice(
          res.data?.message ||
            `Subscription update requested for Yueora ${requestedPlan.name}. Status updates once confirmed by Stripe.`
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
      setProcessing(false);
      submittingRef.current = false;
    }
  };

  if (isExistingSubscriberSwitch) {
    return (
      <div data-qa="checkout-page">
        <p className="type-caption text-ink-tertiary">Checkout</p>
        <h1 className="mt-1 type-page-title text-ink-primary">{transition.ctaLabel}</h1>
        <p className="mt-2 max-w-xl type-body-small text-ink-secondary">
          Review and confirm changing your subscription from {normSub.planName} to {requestedPlan.name}.
        </p>

        <div className="mt-8 grid gap-8 md:grid-cols-[1fr_340px] md:items-start">
          <div className="order-2 md:order-1">
            <Surface asChild padding="lg">
              <form onSubmit={handleConfirmPlanChange} className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                  <div className="flex items-center gap-2">
                    <CreditCard className="icon-sm shrink-0 text-ink-primary" />
                    <h2 className="type-panel-title text-ink-primary">Subscription update</h2>
                  </div>
                  <span className="flex items-center gap-1 whitespace-nowrap type-caption text-ink-tertiary">
                    <Lock className="icon-xs shrink-0" /> Managed via Stripe
                  </span>
                </div>

                <Separator />

                <dl className="grid gap-3 type-body-small sm:grid-cols-2">
                  <div>
                    <dt className="type-caption text-ink-tertiary">New plan</dt>
                    <dd className="mt-0.5 font-medium text-ink-primary">Yueora {requestedPlan.name}</dd>
                  </div>
                  <div>
                    <dt className="type-caption text-ink-tertiary">Billing interval</dt>
                    <dd className="mt-0.5 text-ink-primary">
                      {requestedPlanId === 'free' ? 'None' : intervalLabel(safeInterval)}
                    </dd>
                  </div>
                  <div>
                    <dt className="type-caption text-ink-tertiary">Plan rate</dt>
                    <dd className="mt-0.5 text-ink-primary">
                      {requestedPlanId === 'free' ? '$0' : `${formatPrice(price)} / ${intervalNoun(safeInterval)}`}
                    </dd>
                  </div>
                  <div>
                    <dt className="type-caption text-ink-tertiary">Price difference</dt>
                    <dd className="mt-0.5 text-ink-primary">
                      {priceDelta === null
                        ? 'Confirmed at checkout'
                        : priceDelta === 0
                          ? '$0 change'
                          : `${priceDelta > 0 ? '+' : '-'}${formatPrice(Math.abs(priceDelta))} / ${intervalNoun(safeInterval)}`}
                    </dd>
                  </div>
                </dl>

                {quoteLoading ? (
                  <div className="flex items-center gap-2 type-metadata text-ink-secondary">
                    <Loader2 className="icon-xs animate-spin" />
                    <span>Checking server billing quote…</span>
                  </div>
                ) : quoteResult?.ok && quoteResult.data ? (
                  <Surface padding="sm" tone="canvas" data-qa="checkout-quote-live">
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
                  <Notice tone="neutral" padding="md" data-qa="checkout-unconfigured-notice">
                    <p className="type-body-small font-medium text-ink-primary">
                      Stripe Billing is not enabled in this environment
                    </p>
                    <p className="mt-1 type-metadata text-ink-secondary">
                      {quoteResult?.error ||
                        'Exact proration, applicable taxes, and effective timing (immediate vs. next billing cycle) require a connected Stripe Billing backend. Your current plan will not change.'}
                    </p>
                  </Notice>
                )}

                {changeNotice && (
                  <Notice tone="neutral" padding="sm" data-qa="checkout-change-notice">
                    <p className="type-metadata text-ink-secondary">{changeNotice}</p>
                  </Notice>
                )}

                <Separator />

                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <Button
                    type="submit"
                    intent="primary"
                    size="lg"
                    disabled={!capabilities.configured || processing}
                    data-qa="checkout-confirm-change-button"
                  >
                    {processing ? (
                      <>
                        <Loader2 className="icon-sm animate-spin" />
                        <span>Updating subscription…</span>
                      </>
                    ) : capabilities.configured ? (
                      <>
                        <span>{transition.ctaLabel}</span>
                        <ArrowRight className="icon-sm" />
                      </>
                    ) : (
                      <span>Stripe unavailable</span>
                    )}
                  </Button>
                  <Button intent="secondary" size="lg" asChild>
                    <Link to="/plans" data-qa="checkout-cancel-button">
                      Back to plans
                    </Link>
                  </Button>
                </div>
              </form>
            </Surface>
          </div>

          <div className="order-1 md:order-2">
            <OrderSummary plan={requestedPlan} interval={safeInterval} />
          </div>
        </div>
      </div>
    );
  }

  const handleStartCheckout = async (e) => {
    e.preventDefault();
    if (submittingRef.current || processing) return;

    submittingRef.current = true;
    setCheckoutError('');
    setProcessing(true);
    try {
      const result = await createCheckoutSession(requestedPlanId, safeInterval, {
        idempotencyKey: sessionKey,
      });
      if (result.ok && result.url && typeof window !== 'undefined') {
        window.location.assign(result.url);
        return;
      }
      setCheckoutError(
        result.error ||
          'Stripe Checkout is not enabled in this environment. No charge has been created.'
      );
    } catch {
      setCheckoutError('Unable to initialize Stripe Checkout. Please try again.');
    } finally {
      setProcessing(false);
      submittingRef.current = false;
    }
  };

  const cancel = () => navigate('/checkout/cancelled', { replace: true });

  return (
    <div data-qa="checkout-page">
      <p className="type-caption text-ink-tertiary">Checkout</p>
      <h1 className="mt-1 type-page-title text-ink-primary">Subscribe to {requestedPlan.name}</h1>
      <p className="mt-2 max-w-xl type-body-small text-ink-secondary">
        Confirm your plan selection before continuing to Stripe Hosted Checkout.
      </p>

      <div className="mt-8 grid gap-8 md:grid-cols-[1fr_340px] md:items-start">
        <div className="order-2 md:order-1">
          <Surface asChild padding="lg">
            <form onSubmit={handleStartCheckout} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <div className="flex items-center gap-2">
                  <CreditCard className="icon-sm shrink-0 text-ink-primary" />
                  <h2 className="type-panel-title text-ink-primary">Stripe Hosted Checkout</h2>
                </div>
                <span className="flex items-center gap-1 whitespace-nowrap type-caption text-ink-tertiary">
                  <Lock className="icon-xs shrink-0" /> Hosted by Stripe
                </span>
              </div>

              <Separator />

              {!capabilities.configured && (
                <Notice tone="neutral" padding="md" data-qa="checkout-unconfigured-notice">
                  <p className="type-body-small font-medium text-ink-primary">
                    Stripe Checkout is not enabled in this environment
                  </p>
                  <p className="mt-1 type-metadata text-ink-secondary">
                    Payment processing and live subscription upgrades require a connected Stripe Billing backend.
                    No payment details are collected here and your current plan will not change.
                  </p>
                </Notice>
              )}

              {checkoutError && (
                <Notice
                  role="alert"
                  tone="danger"
                  padding="sm"
                  data-qa="checkout-error-notice"
                  className="flex items-center gap-2 type-metadata"
                >
                  <AlertCircle className="icon-xs shrink-0" />
                  <span>{checkoutError}</span>
                </Notice>
              )}

              <ul className="space-y-2.5 type-body-small text-ink-secondary">
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 icon-xs shrink-0 text-brand" />
                  <span>
                    All payment methods, taxes, and receipts are handled directly on Stripe&apos;s encrypted checkout page.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 icon-xs shrink-0 text-brand" />
                  <span>
                    {requestedPlan.name} entitlements activate as soon as Stripe webhook confirmation completes.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 icon-xs shrink-0 text-brand" />
                  <span>
                    Renews every {intervalNoun(safeInterval)} at {formatPrice(price)}. Manage or cancel anytime from Plans.
                  </span>
                </li>
              </ul>

              <Separator />

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <Button
                  type="submit"
                  intent="primary"
                  size="lg"
                  disabled={!capabilities.configured || processing}
                  data-qa="checkout-submit-button"
                >
                  {processing ? (
                    <>
                      <Loader2 className="icon-sm animate-spin" />
                      <span>Redirecting to Stripe…</span>
                    </>
                  ) : capabilities.configured ? (
                    <>
                      <span>Continue to Stripe · {formatPrice(price)}</span>
                      <ArrowRight className="icon-sm" />
                    </>
                  ) : (
                    <span>Stripe unavailable</span>
                  )}
                </Button>
                <Button
                  type="button"
                  intent="secondary"
                  size="lg"
                  onClick={cancel}
                  disabled={processing}
                  data-qa="checkout-cancel-button"
                >
                  Cancel
                </Button>
              </div>
            </form>
          </Surface>
        </div>

        <div className="order-1 md:order-2">
          <OrderSummary plan={requestedPlan} interval={safeInterval} />
        </div>
      </div>
    </div>
  );
}
