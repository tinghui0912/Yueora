import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { formatPrice, intervalLabel, intervalNoun } from '@/lib/commercial';
import { normalizeSubscription } from '@/lib/commercialEntitlements';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/patterns/Surface';
import StateMessage from '@/components/patterns/StateMessage';

export default function CheckoutSuccess() {
  const plans = usePrototypeStore((s) => s.plans);
  const subscription = usePrototypeStore((s) => s.subscription);

  const searchParams = new URLSearchParams(window.location.search);
  const sessionId = searchParams.get('session_id');
  const norm = normalizeSubscription(subscription, plans);
  const effectivePlan = norm.planId ? (plans[norm.planId] || plans.plus) : null;

  if (!sessionId && !(norm.hasPaidAccess && (norm.status === 'active' || norm.status === 'trialing'))) {
    return (
      <StateMessage
        icon={AlertCircle}
        title="No completed checkout"
        description="This page displays the status of a completed Stripe Checkout session. Your current plan has not been changed."
        secondaryAction={
          <Button intent="secondary" size="md" asChild>
            <Link to="/settings/subscription">View subscription</Link>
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

  const isConfirmedPaid =
    norm.hasPaidAccess &&
    (norm.status === 'active' || norm.status === 'trialing') &&
    effectivePlan &&
    norm.planId !== 'free';

  if (!isConfirmedPaid) {
    return (
      <div className="mx-auto max-w-xl" data-qa="checkout-pending-confirmation">
        <StateMessage
          icon={Clock}
          tone="brand"
          title="Confirming your subscription"
          description="Payment received. We're confirming your subscription. This usually takes a moment."
          secondaryAction={
            <Button intent="secondary" size="md" asChild>
              <Link to="/practice">Return to Practice</Link>
            </Button>
          }
          primaryAction={
            <Button intent="primary" size="md" asChild>
              <Link to="/settings/subscription">Check subscription status</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const interval = norm.billingInterval || 'monthly';
  const amount = interval === 'yearly' ? effectivePlan.priceYearly : effectivePlan.priceMonthly;

  return (
    <div className="mx-auto max-w-xl" data-qa="checkout-confirmed-page">
      <div className="flex items-center gap-3">
        <Surface tone="panel" radius="control" padding="sm" className="flex h-11 w-11 items-center justify-center">
          <CheckCircle2 className="h-6 w-6 text-brand" />
        </Surface>
        <div>
          <p className="type-caption text-ink-tertiary">Subscription confirmed</p>
          <h1 className="type-page-title text-ink-primary">You&apos;re on {effectivePlan.name}</h1>
        </div>
      </div>

      <p className="mt-4 type-body-small text-ink-secondary">
        Your subscription to {effectivePlan.name} is active with {intervalLabel(interval).toLowerCase()}{' '}
        billing. All plan entitlements are ready in your workspace.
      </p>

      <Surface asChild divided className="mt-6">
        <dl className="px-5 type-body-small">
          <Row label="Plan" value={`Yueora ${effectivePlan.name}`} />
          <Row label="Billing interval" value={`Every ${intervalNoun(interval)}`} />
          <Row label="Plan rate" value={formatPrice(amount)} />
          {sessionId && <Row label="Checkout session" value={sessionId} mono />}
          {norm.renewal && <Row label="Next renewal" value={norm.renewal} />}
        </dl>
      </Surface>

      <div className="mt-6 flex flex-wrap gap-3">
        <Button intent="primary" size="md" asChild>
          <Link to="/practice">Start playing</Link>
        </Button>
        <Button intent="secondary" size="md" asChild>
          <Link to="/settings/subscription">Manage subscription</Link>
        </Button>
      </div>
    </div>
  );
}

function Row({ label, value, mono = false }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="text-ink-secondary">{label}</dt>
      {mono ? (
        <dd className="text-right font-mono type-metadata text-ink-primary">{value}</dd>
      ) : (
        <dd className="text-right text-ink-primary">{value}</dd>
      )}
    </div>
  );
}
