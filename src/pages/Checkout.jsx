import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Check, CreditCard, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { formatPrice, intervalNoun, planPrice, readCheckoutQuery } from '@/lib/commercial';
import { normalizeSubscription } from '@/lib/commercialEntitlements';
import { createCheckoutSession, getBillingCapabilities } from '@/lib/billingService';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import OrderSummary from '@/components/commercial/OrderSummary';
import StateMessage from '@/components/patterns/StateMessage';

export default function Checkout() {
  const navigate = useNavigate();
  const plans = usePrototypeStore((s) => s.plans);
  const subscription = usePrototypeStore((s) => s.subscription);

  // Single idempotency key per Checkout screen visit to prevent duplicate session creation
  const sessionKey = useRef(`cs-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`).current;
  const submittingRef = useRef(false);

  const { planId, interval, plan, reason } = readCheckoutQuery(window.location.search, plans);
  const capabilities = getBillingCapabilities();
  const normSub = normalizeSubscription(subscription, plans);

  const [processing, setProcessing] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  if (reason) {
    return (
      <StateMessage
        icon={ShieldCheck}
        title="Nothing to check out"
        description={reason}
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/pricing">Back to pricing</Link>
          </Button>
        }
      />
    );
  }

  const alreadyOnSamePlan = normSub.hasPaidAccess && normSub.planId === planId;
  if (alreadyOnSamePlan) {
    return (
      <StateMessage
        icon={Check}
        tone="brand"
        title={`You're already on ${plan.name}`}
        description={`Your ${plan.name} subscription is already active${normSub.renewal ? ` and renews ${normSub.renewal}` : ''}. Manage or update your plan anytime from Subscription settings.`}
        secondaryAction={
          <Button intent="secondary" size="md" asChild>
            <Link to="/pricing">View pricing</Link>
          </Button>
        }
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/settings/subscription">Manage subscription</Link>
          </Button>
        }
      />
    );
  }

  if (normSub.hasPaidAccess) {
    return (
      <StateMessage
        icon={Check}
        tone="brand"
        title={`Manage your ${normSub.planName} subscription`}
        description="You already have an active paid subscription. Change or upgrade your existing plan in Subscription settings instead of starting a separate checkout."
        secondaryAction={
          <Button intent="secondary" size="md" asChild>
            <Link to="/pricing">Back to pricing</Link>
          </Button>
        }
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/settings/subscription">Manage subscription</Link>
          </Button>
        }
      />
    );
  }

  const handleStartCheckout = async (e) => {
    e.preventDefault();
    if (submittingRef.current || processing) return;

    submittingRef.current = true;
    setCheckoutError('');
    setProcessing(true);
    try {
      const safeInterval = /** @type {'monthly' | 'yearly'} */ (
        interval === 'yearly' ? 'yearly' : 'monthly'
      );
      const result = await createCheckoutSession(planId, safeInterval, {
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
  const price = planPrice(plan, interval);

  return (
    <div data-qa="checkout-page">
      <p className="type-caption text-ink-tertiary">Checkout</p>
      <h1 className="mt-1 type-page-title text-ink-primary">Subscribe to {plan.name}</h1>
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
                    {plan.name} entitlements activate as soon as Stripe webhook confirmation completes.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 icon-xs shrink-0 text-brand" />
                  <span>
                    Renews every {intervalNoun(interval)} at {formatPrice(price)}. Manage or cancel anytime from Subscription settings.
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
          <OrderSummary plan={plan} interval={interval} />
        </div>
      </div>
    </div>
  );
}
