import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { formatPrice, intervalLabel, intervalNoun } from '@/lib/commercial';
import { normalizeSubscription } from '@/lib/commercialEntitlements';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import StateMessage from '@/components/patterns/StateMessage';

export default function CheckoutSuccess() {
  const location = useLocation();
  const plans = usePrototypeStore((s) => s.plans);
  const subscription = usePrototypeStore((s) => s.subscription);
  const checkout = usePrototypeStore((s) => s.checkout);
  const preservedReturnTo =
    typeof location.state?.returnTo === 'string' ? location.state.returnTo : null;
  const returnToState = preservedReturnTo ? { returnTo: preservedReturnTo } : undefined;

  const norm = normalizeSubscription(subscription, plans);
  const completedPlanId = checkout?.planId;
  const completedPlan = completedPlanId ? plans?.[completedPlanId] : null;
  const hasValidPrototypeCheckout =
    checkout?.status === 'complete' &&
    checkout?.isPrototype === true &&
    Boolean(completedPlan) &&
    completedPlanId !== 'free';

  if (!hasValidPrototypeCheckout) {
    return (
      <StateMessage
        icon={AlertCircle}
        title="No completed checkout"
        description="Complete a prototype checkout from Plans to preview subscription activation. Your current plan has not been changed."
        secondaryAction={
          <Button intent="secondary" size="md" asChild>
            <Link to="/plans" state={returnToState}>View plans</Link>
          </Button>
        }
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/pricing">Back to pricing</Link>
          </Button>
        }
      />
    );
  }

  const interval = checkout.interval || norm.billingInterval || 'monthly';
  const amount =
    typeof checkout.amount === 'number'
      ? checkout.amount
      : interval === 'yearly'
        ? completedPlan.priceYearly
        : completedPlan.priceMonthly;

  return (
    <div className="mx-auto max-w-xl space-y-6" data-qa="checkout-confirmed-page">
      <div className="flex items-center gap-3">
        <Surface tone="panel" radius="control" padding="sm" className="flex h-11 w-11 items-center justify-center">
          <CheckCircle2 className="h-6 w-6 text-brand" />
        </Surface>
        <div>
          <p className="type-caption text-ink-tertiary">Prototype checkout complete</p>
          <h1 className="type-page-title text-ink-primary">Your demo subscription is active</h1>
        </div>
      </div>

      <Notice tone="muted" padding="sm" data-qa="checkout-prototype-confirmation-notice">
        <p className="type-body-small text-ink-primary">
          This is a prototype confirmation. No real payment was processed.
        </p>
      </Notice>

      <Surface asChild divided data-qa="checkout-summary-details">
        <dl className="px-5 type-body-small">
          <Row label="Selected plan" value={`Yueora ${completedPlan.name}`} />
          <Row label="Billing interval" value={intervalLabel(interval)} />
          <Row label="Plan rate" value={`${formatPrice(amount)} / ${intervalNoun(interval)}`} />
          {checkout.completedAt && (
            <Row label="Prototype confirmation time" value={checkout.completedAt} />
          )}
          <Row
            label="Current plan status"
            value={norm.status === 'active' ? 'Active (Prototype)' : norm.planLabel}
          />
          {norm.renewal && <Row label="Next renewal" value={norm.renewal} />}
        </dl>
      </Surface>

      <div className="flex flex-wrap gap-3">
        <Button intent="primary" size="md" asChild>
          <Link to="/plans" state={returnToState} data-qa="checkout-success-plans-link">
            View Plans
          </Link>
        </Button>
        <Button intent="secondary" size="md" asChild>
          <Link to="/practice" data-qa="checkout-success-practice-link">
            Go to Practice
          </Link>
        </Button>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="text-ink-secondary">{label}</dt>
      <dd className="text-right text-ink-primary">{value}</dd>
    </div>
  );
}
