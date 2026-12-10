import { useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, Check, CreditCard, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import {
  INTERVALS,
  buildPlanCatalog,
  determinePlanTransition,
  intervalLabel,
  planPrice,
  readCheckoutQuery,
} from '@/lib/commercial';
import { normalizeSubscription } from '@/lib/commercialEntitlements';
import {
  createCheckoutSession,
  getBillingCapabilities,
  requestSubscriptionChange,
} from '@/lib/billingService';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { SegmentedControl, SegmentedControlItem } from '@/components/patterns/SegmentedControl';
import OrderSummary from '@/components/commercial/OrderSummary';
import StateMessage from '@/components/patterns/StateMessage';

const PAYMENT_METHOD_NOTES = {
  card: 'Card authorization is completed securely by the payment provider.',
  apple_pay: 'Express Apple Pay authorization via your payment provider session.',
  google_pay: 'Express Google Pay authorization via your payment provider session.',
};

export default function Checkout() {
  const location = useLocation();
  const { user } = useAuth();
  const plans = usePrototypeStore((s) => s.plans);
  const subscription = usePrototypeStore((s) => s.subscription);
  const account = usePrototypeStore((s) => s.account);

  // Single idempotency key per Payment screen visit to prevent duplicate session creation
  const sessionKey = useRef(`pm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`).current;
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

  const [paymentMethod, setPaymentMethod] = useState('card');
  const [processing, setProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [simulationNotice, setSimulationNotice] = useState('');

  if (!requestedPlan || !hasValidInterval) {
    return (
      <StateMessage
        icon={ShieldCheck}
        title="Nothing to pay for"
        description={reason || 'That plan could not be found.'}
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/plans">View plans</Link>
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
        description={`Your ${requestedPlan.name} subscription is already active${normSub.renewal ? ` and renews ${normSub.renewal}` : ''}.`}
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
        title="Nothing to pay for"
        description={reason}
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/plans">View plans</Link>
          </Button>
        }
      />
    );
  }

  const price = planPrice(requestedPlan, safeInterval);
  const contactEmail = user?.email || account?.email || 'you@example.com';

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (submittingRef.current || processing) return;

    submittingRef.current = true;
    setPaymentError('');
    setSimulationNotice('');
    setProcessing(true);

    try {
      if (!capabilities.configured) {
        setSimulationNotice(
          `Simulated payment confirmed for Yueora ${requestedPlan.name} (${intervalLabel(safeInterval)}). Live billing activates once connected to a payment provider.`
        );
        return;
      }

      if (isExistingSubscriberSwitch) {
        const res = await requestSubscriptionChange(requestedPlanId, safeInterval);
        if (res.ok) {
          setSimulationNotice(
            res.data?.message ||
              `Subscription update requested for Yueora ${requestedPlan.name}. Status updates once confirmed.`
          );
        } else {
          setPaymentError(res.error || 'Unable to update your subscription right now.');
        }
        return;
      }

      const result = await createCheckoutSession(requestedPlanId, safeInterval, {
        idempotencyKey: sessionKey,
      });
      if (result.ok && result.url && typeof window !== 'undefined') {
        window.location.assign(result.url);
        return;
      }
      setPaymentError(result.error || 'Unable to start payment session. Please try again.');
    } catch {
      setPaymentError('Unable to complete subscription request. Please try again.');
    } finally {
      setProcessing(false);
      submittingRef.current = false;
    }
  };

  const headline = isExistingSubscriberSwitch
    ? transition?.ctaLabel || `Switch to ${requestedPlan.name}`
    : `Subscribe to ${requestedPlan.name}`;

  const subtitle = isExistingSubscriberSwitch
    ? `Review your contact details and payment method to switch from ${normSub.planName} to ${requestedPlan.name}.`
    : 'Review your contact details and payment method to confirm your subscription.';

  return (
    <div data-qa="payment-page">
      <p className="type-caption text-ink-tertiary">Payment</p>
      <h1 className="mt-1 type-page-title text-ink-primary">{headline}</h1>
      <p className="mt-2 max-w-xl type-body-small text-ink-secondary">{subtitle}</p>

      <div className="mt-8 grid gap-8 md:grid-cols-[1fr_340px] md:items-start">
        <div className="order-2 md:order-1">
          <Surface asChild padding="lg">
            <form onSubmit={handleSubscribe} className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CreditCard className="icon-sm shrink-0 text-ink-primary" />
                  <h2 className="type-panel-title text-ink-primary">Payment details</h2>
                </div>
                <span className="flex items-center gap-1 whitespace-nowrap type-caption text-ink-tertiary">
                  <Lock className="icon-xs shrink-0" /> Encrypted payment
                </span>
              </div>

              <Separator />

              {/* Contact information */}
              <section className="space-y-3" data-qa="payment-contact-info">
                <h3 className="type-subsection text-ink-primary">Contact information</h3>
                <Surface tone="canvas" padding="sm">
                  <dl className="grid gap-3 type-body-small sm:grid-cols-2">
                    <div>
                      <dt className="flex items-center gap-1.5 type-caption text-ink-tertiary">
                        <Mail className="icon-xs" />
                        <span>Account email</span>
                      </dt>
                      <dd className="mt-1 font-medium text-ink-primary">{contactEmail}</dd>
                    </div>
                    <div>
                      <dt className="type-caption text-ink-tertiary">Billing currency</dt>
                      <dd className="mt-1 text-ink-primary">USD</dd>
                    </div>
                  </dl>
                </Surface>
              </section>

              <Separator />

              {/* Payment method */}
              <section className="space-y-3" data-qa="payment-method-section">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="type-subsection text-ink-primary">Payment method</h3>
                  <span className="type-metadata text-ink-tertiary">
                    {price === 0 ? 'No charge due today' : 'Simulated preview'}
                  </span>
                </div>

                <SegmentedControl
                  value={paymentMethod}
                  onValueChange={setPaymentMethod}
                  size="compact"
                  aria-label="Payment method"
                  className="w-full"
                >
                  <SegmentedControlItem value="card" className="flex-1">
                    Card
                  </SegmentedControlItem>
                  <SegmentedControlItem value="apple_pay" className="flex-1">
                    Apple Pay
                  </SegmentedControlItem>
                  <SegmentedControlItem value="google_pay" className="flex-1">
                    Google Pay
                  </SegmentedControlItem>
                </SegmentedControl>

                <p className="type-metadata text-ink-secondary">
                  {PAYMENT_METHOD_NOTES[paymentMethod]}
                </p>
              </section>

              {paymentError && (
                <Notice
                  role="alert"
                  tone="danger"
                  padding="sm"
                  data-qa="payment-error-notice"
                  className="flex items-center gap-2 type-metadata"
                >
                  <AlertCircle className="icon-xs shrink-0" />
                  <span>{paymentError}</span>
                </Notice>
              )}

              {simulationNotice && (
                <Notice
                  role="status"
                  tone="neutral"
                  padding="sm"
                  data-qa="payment-simulated-notice"
                  className="flex items-center gap-2 type-metadata"
                >
                  <Check className="icon-xs shrink-0 text-brand" />
                  <span>{simulationNotice}</span>
                </Notice>
              )}

              <Separator />

              <div>
                <Button
                  type="submit"
                  intent="primary"
                  size="lg"
                  disabled={processing}
                  className="w-full"
                  data-qa="payment-subscribe-button"
                >
                  {processing ? (
                    <>
                      <Loader2 className="icon-sm animate-spin" />
                      <span>Subscribing…</span>
                    </>
                  ) : (
                    <span>Subscribe</span>
                  )}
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
