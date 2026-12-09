import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import StateMessage from '@/components/patterns/StateMessage';

/**
 * CheckoutCancelled — leaving checkout is not the same as cancelling a
 * subscription. Nothing was charged and the plan is untouched.
 */
export default function CheckoutCancelled() {
  return (
    <div className="mx-auto max-w-xl">
      <StateMessage
        icon={Info}
        title="Checkout cancelled"
        description="No payment was made and your subscription has not changed."
        secondaryAction={
          <Button intent="secondary" size="md" asChild>
            <Link to="/settings/subscription">Subscription</Link>
          </Button>
        }
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/pricing">Return to Pricing</Link>
          </Button>
        }
      />
      <p className="mx-auto max-w-md text-center type-metadata text-ink-tertiary">
        Cancelling a checkout does not cancel an existing subscription — manage your active plan anytime from Subscription settings.
      </p>
    </div>
  );
}
