import { Link, useLocation } from 'react-router-dom';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import StateMessage from '@/components/patterns/StateMessage';

/**
 * CheckoutCancelled — leaving prototype checkout does not modify the user's
 * existing subscription.
 */
export default function CheckoutCancelled() {
  const location = useLocation();
  const preservedReturnTo =
    typeof location.state?.returnTo === 'string' ? location.state.returnTo : null;
  const returnToState = preservedReturnTo ? { returnTo: preservedReturnTo } : undefined;

  return (
    <div className="mx-auto max-w-xl" data-qa="checkout-cancelled-page">
      <StateMessage
        icon={Info}
        title="Checkout cancelled"
        description="No real or prototype payment was processed, and your existing subscription has not changed."
        secondaryAction={
          <Button intent="secondary" size="md" asChild>
            <Link to="/practice" data-qa="checkout-cancelled-practice-link">
              Return to Practice
            </Link>
          </Button>
        }
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/plans" state={returnToState} data-qa="checkout-cancelled-plans-link">
              Back to Plans
            </Link>
          </Button>
        }
      />
      <p className="mx-auto max-w-md text-center type-metadata text-ink-tertiary">
        Cancelling checkout never alters an active plan — manage your subscription anytime from Plans.
      </p>
    </div>
  );
}
