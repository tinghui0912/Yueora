import { useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CreditCard,
  Globe,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import {
  INTERVALS,
  buildPlanCatalog,
  determinePlanTransition,
  planPrice,
  readCheckoutQuery,
} from '@/lib/commercial';
import { normalizeSubscription } from '@/lib/commercialEntitlements';
import { resolveDevSubscriptionPreview } from '@/lib/prototypeBilling';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { SegmentedControl, SegmentedControlItem } from '@/components/patterns/SegmentedControl';
import OrderSummary from '@/components/commercial/OrderSummary';
import StateMessage from '@/components/patterns/StateMessage';

const PAYMENT_METHOD_NOTES = {
  card: 'Placeholder fields below are disabled in prototype mode and never store real card numbers.',
  apple_pay: 'Visual Apple Pay preview only — no external wallet session is launched.',
  google_pay: 'Visual Google Pay preview only — no external wallet session is launched.',
};

export default function Checkout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const plans = usePrototypeStore((s) => s.plans);
  const subscription = usePrototypeStore((s) => s.subscription);
  const account = usePrototypeStore((s) => s.account);
  const applyPrototypePurchase = usePrototypeStore((s) => s.applyPrototypePurchase);

  const sessionKey = useRef(`pm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`).current;
  const submittingRef = useRef(false);

  const search = location.search || (typeof window !== 'undefined' ? window.location.search : '');
  const preservedReturnTo =
    typeof location.state?.returnTo === 'string' ? location.state.returnTo : null;
  const returnToState = preservedReturnTo ? { returnTo: preservedReturnTo } : undefined;
  const params = new URLSearchParams(search || '');
  const requestedPlanId = params.get('plan') || '';
  const requestedInterval = params.get('interval') || 'monthly';
  const requestedPlan = plans?.[requestedPlanId] || null;
  const hasValidInterval = INTERVALS.includes(requestedInterval);
  const safeInterval = /** @type {'monthly' | 'yearly'} */ (
    requestedInterval === 'yearly' ? 'yearly' : 'monthly'
  );

  const { reason } = readCheckoutQuery(search, plans);
  const previewInfo = resolveDevSubscriptionPreview(subscription, search);
  const effectiveSubscription = previewInfo.isPreview ? previewInfo.subscription : subscription;
  const normSub = normalizeSubscription(effectiveSubscription, plans, {
    isLoading: previewInfo.isLoading,
  });
  const catalog = useMemo(() => buildPlanCatalog(plans), [plans]);
  const transition =
    requestedPlan && hasValidInterval
      ? determinePlanTransition(requestedPlanId, safeInterval, normSub, catalog)
      : null;

  const isExistingSubscriberUpgradeFallback = Boolean(
    requestedPlan &&
      hasValidInterval &&
      normSub.hasPaidAccess &&
      transition?.canTransition &&
      transition.actionType === 'upgrade'
  );

  const [paymentMethod, setPaymentMethod] = useState('card');
  const [processing, setProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  if (!requestedPlan || !hasValidInterval || reason) {
    return (
      <StateMessage
        icon={ShieldCheck}
        title="Nothing to pay for"
        description={reason || 'That plan could not be found.'}
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/plans" state={returnToState}>View plans</Link>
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
            <Link to="/plans" state={returnToState}>View plans</Link>
          </Button>
        }
      />
    );
  }

  const price = planPrice(requestedPlan, safeInterval);
  const contactEmail = user?.email || account?.email || 'you@example.com';

  const handleCompleteDemoPurchase = (e) => {
    e.preventDefault();
    if (submittingRef.current || processing) return;

    submittingRef.current = true;
    setPaymentError('');
    setProcessing(true);

    try {
      const result = applyPrototypePurchase({
        planId: requestedPlanId,
        interval: safeInterval,
        sessionKey,
        baselineSubscription: previewInfo.isPreview ? effectiveSubscription : undefined,
      });

      if (!result?.ok) {
        setPaymentError(result?.error || 'Unable to complete demo purchase.');
        setProcessing(false);
        submittingRef.current = false;
        return;
      }

      navigate('/payment/success', { state: returnToState });
    } catch {
      setPaymentError('Unable to complete demo purchase. Please try again.');
      setProcessing(false);
      submittingRef.current = false;
    }
  };

  const headline = isExistingSubscriberUpgradeFallback
    ? `Upgrade to ${requestedPlan.name}`
    : `Subscribe to ${requestedPlan.name}`;

  const subtitle = isExistingSubscriberUpgradeFallback
    ? `Add a sample payment confirmation in prototype mode to move from ${normSub.planName} to ${requestedPlan.name}.`
    : 'Review your contact details and payment preview to activate your demo subscription.';

  return (
    <form onSubmit={handleCompleteDemoPurchase} data-qa="payment-page">
      <p className="type-caption text-ink-tertiary">Prototype Checkout</p>
      <h1 className="mt-1 type-page-title text-ink-primary">{headline}</h1>
      <p className="mt-2 max-w-xl type-body-small text-ink-secondary">{subtitle}</p>

      <div className="mt-8 grid gap-8 md:grid-cols-[1fr_340px] md:items-start">
        <div className="order-2 space-y-6 md:order-1">
          <Surface padding="lg" className="space-y-6">
            {/* Contact Information */}
            <section className="space-y-3" data-qa="payment-contact-info">
              <h2 className="type-subsection text-ink-primary">Contact information</h2>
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

            {/* Billing Information Preview */}
            <section className="space-y-3" data-qa="payment-billing-info">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="type-subsection text-ink-primary">Billing information</h2>
                <Badge variant="outline" shape="pill">Preview</Badge>
              </div>
              <Surface tone="canvas" padding="sm">
                <dl className="grid gap-3 type-body-small sm:grid-cols-2">
                  <div>
                    <dt className="flex items-center gap-1.5 type-caption text-ink-tertiary">
                      <Globe className="icon-xs" />
                      <span>Country or region</span>
                    </dt>
                    <dd className="mt-1 text-ink-primary">United States (Sample)</dd>
                  </div>
                  <div>
                    <dt className="type-caption text-ink-tertiary">Billing contact</dt>
                    <dd className="mt-1 text-ink-primary">{account?.displayName || 'Account holder'}</dd>
                  </div>
                </dl>
              </Surface>
            </section>

            <Separator />

            {/* Payment Method Preview */}
            <section className="space-y-4" data-qa="payment-method-section">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CreditCard className="icon-sm shrink-0 text-ink-primary" />
                  <h2 className="type-subsection text-ink-primary">Payment method</h2>
                </div>
                <span className="flex items-center gap-1 whitespace-nowrap type-caption text-ink-tertiary">
                  <Lock className="icon-xs shrink-0" />{' '}
                  {price === 0 ? 'No charge due today' : 'Visual preview only'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2" aria-label="Supported payment method logos">
                <Badge variant="outline" shape="pill">Visa</Badge>
                <Badge variant="outline" shape="pill">Mastercard</Badge>
                <Badge variant="outline" shape="pill">Apple Pay</Badge>
                <Badge variant="outline" shape="pill">Google Pay</Badge>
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

              {paymentMethod === 'card' && (
                <div className="grid gap-3 sm:grid-cols-2" data-qa="payment-card-placeholders">
                  <div className="sm:col-span-2">
                    <Field label="Card number (preview)" htmlFor="preview-pan-placeholder">
                      <Input
                        id="preview-pan-placeholder"
                        disabled
                        readOnly
                        tabIndex={-1}
                        value="Sample placeholder — disabled in prototype"
                        aria-label="Card number placeholder (disabled in prototype)"
                      />
                    </Field>
                  </div>
                  <Field label="Expiration (preview)" htmlFor="preview-exp-placeholder">
                    <Input
                      id="preview-exp-placeholder"
                      disabled
                      readOnly
                      tabIndex={-1}
                      value="MM / YY"
                      aria-label="Expiration date placeholder (disabled in prototype)"
                    />
                  </Field>
                  <Field label="CVC (preview)" htmlFor="preview-sec-placeholder">
                    <Input
                      id="preview-sec-placeholder"
                      disabled
                      readOnly
                      tabIndex={-1}
                      value="3-digit code"
                      aria-label="Security code placeholder (disabled in prototype)"
                    />
                  </Field>
                </div>
              )}

              <p className="type-metadata text-ink-secondary">
                {PAYMENT_METHOD_NOTES[paymentMethod]}
              </p>

              <Notice tone="muted" padding="sm" data-qa="payment-prototype-notice">
                <p className="type-body-small text-ink-primary">
                  Prototype checkout. Demo only — no real payment will be processed.
                </p>
              </Notice>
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
          </Surface>
        </div>

        <div className="order-1 space-y-4 md:order-2">
          <OrderSummary plan={requestedPlan} interval={safeInterval} />

          <Surface padding="md" className="space-y-3">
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
                  <span>Completing demo purchase…</span>
                </>
              ) : (
                <span>Complete demo purchase</span>
              )}
            </Button>

            <Button
              type="button"
              intent="secondary"
              size="md"
              asChild
              disabled={processing}
              className="w-full"
            >
              <Link
                to="/payment/cancelled"
                state={returnToState}
                data-qa="payment-cancel-button"
              >
                Cancel
              </Link>
            </Button>
          </Surface>
        </div>
      </div>
    </form>
  );
}
