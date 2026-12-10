import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  CreditCard,
  Loader2,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { intervalLabel } from '@/lib/commercial';

function formatPendingSummary(pending) {
  if (!pending?.pendingPlan) return '';
  const name =
    pending.pendingPlan.charAt(0).toUpperCase() + pending.pendingPlan.slice(1);
  const intText =
    pending.pendingPlan === 'free'
      ? ''
      : ` (${intervalLabel(pending.pendingBillingInterval || 'monthly')})`;
  const dateText = pending.pendingEffectiveAt
    ? ` on ${pending.pendingEffectiveAt}`
    : ' at next renewal';
  return `${name}${intText}${dateText}`;
}

export default function PlanChangeConfirmationModal({
  open,
  onOpenChange,
  quote,
  existingPendingChange = null,
  onConfirm,
  onChangePaymentMethod,
}) {
  const [modalState, setModalState] = useState('confirm'); // confirm | processing | success | scheduled | error
  const [errorMessage, setErrorMessage] = useState('');
  const [replaceConfirmed, setReplaceConfirmed] = useState(false);
  const submittingRef = useRef(false);

  const hasExistingPending = Boolean(existingPendingChange?.pendingPlan);
  const needsReplaceAck = hasExistingPending && modalState === 'confirm';

  useEffect(() => {
    if (open) {
      setModalState('confirm');
      setErrorMessage('');
      setReplaceConfirmed(false);
      submittingRef.current = false;
    }
  }, [open, quote?.targetPlan?.planId, quote?.targetPlan?.interval]);

  if (!quote) return null;

  const isImmediate = quote.timing === 'immediate';
  const isProcessing = modalState === 'processing';
  const targetBadgeLabel =
    quote.changeKind === 'upgrade'
      ? 'Upgrade'
      : quote.changeKind === 'downgrade'
        ? 'Downgrade'
        : 'Billing switch';

  const handleConfirmClick = async () => {
    if (submittingRef.current || isProcessing) return;
    if (needsReplaceAck && !replaceConfirmed) return;

    submittingRef.current = true;
    setErrorMessage('');
    setModalState('processing');

    try {
      const res = await onConfirm?.();
      if (res && res.ok === false) {
        setErrorMessage(res.error || 'Unable to confirm this plan change right now.');
        setModalState('error');
        return;
      }
      setModalState(isImmediate ? 'success' : 'scheduled');
    } catch {
      setErrorMessage('Unable to update prototype subscription. Please try again.');
      setModalState('error');
    } finally {
      submittingRef.current = false;
    }
  };

  const handleOpenChange = (nextOpen) => {
    if (isProcessing) return;
    onOpenChange?.(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl" data-qa="plan-change-modal">
        {modalState === 'success' || modalState === 'scheduled' ? (
          <div className="space-y-5" data-qa={`plan-modal-${modalState}`}>
            <DialogHeader>
              <div className="flex items-center gap-3">
                <Surface tone="canvas" padding="sm" radius="control">
                  {modalState === 'success' ? (
                    <CheckCircle2 className="icon-md text-brand" />
                  ) : (
                    <CalendarClock className="icon-md text-brand" />
                  )}
                </Surface>
                <div>
                  <DialogTitle>
                    {modalState === 'success'
                      ? 'Prototype upgrade confirmed'
                      : 'Plan change scheduled'}
                  </DialogTitle>
                  <DialogDescription>
                    {modalState === 'success'
                      ? `Yueora ${quote.targetPlan.name} (${quote.targetPlan.intervalLabel}) is now active.`
                      : `Scheduled to take effect on ${quote.effectiveDate}.`}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <Notice tone="neutral" padding="sm">
              <p className="type-body-small text-ink-primary">
                {modalState === 'success'
                  ? `Your prototype entitlements have been updated to ${quote.targetPlan.name}.`
                  : `Your ${quote.currentPlan.name} plan and entitlements remain active until ${quote.effectiveDate}, then switch to ${quote.targetPlan.name}${quote.targetPlan.planId === 'free' ? '' : ` (${quote.targetPlan.intervalLabel})`}.`}
              </p>
              <p className="mt-1 type-metadata text-ink-tertiary">
                Prototype preview — no real payment was processed.
              </p>
            </Notice>

            <DialogFooter>
              <Button
                intent="primary"
                size="md"
                onClick={() => handleOpenChange(false)}
                data-qa="plan-modal-done-button"
              >
                Done
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-5">
            <DialogHeader>
              <DialogTitle>Confirm plan change</DialogTitle>
              <DialogDescription>
                Review your subscription changes before confirming.
              </DialogDescription>
            </DialogHeader>

            <Notice tone="muted" padding="sm" data-qa="plan-modal-prototype-notice">
              <p className="type-metadata text-ink-secondary">
                Prototype preview — no real payment will be processed.
              </p>
            </Notice>

            {hasExistingPending && (
              <Notice tone="neutral" padding="sm" data-qa="plan-modal-replace-pending">
                <p className="type-body-small font-medium text-ink-primary">
                  Existing scheduled change: {formatPendingSummary(existingPendingChange)}
                </p>
                <p className="mt-1 type-metadata text-ink-secondary">
                  Confirming below replaces your previously scheduled change.
                </p>
                <div className="mt-3 flex items-center gap-2.5">
                  <Checkbox
                    id="replace-pending-confirm"
                    checked={replaceConfirmed}
                    onCheckedChange={(checked) => setReplaceConfirmed(Boolean(checked))}
                    data-qa="plan-modal-replace-checkbox"
                  />
                  <label
                    htmlFor="replace-pending-confirm"
                    className="type-body-small text-ink-primary cursor-pointer"
                  >
                    Replace existing scheduled change
                  </label>
                </div>
              </Notice>
            )}

            {/* Subscription Comparison: Current Plan | New Plan */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-qa="plan-modal-comparison">
              <Surface tone="canvas" padding="md" border="subtle" data-qa="plan-modal-current-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="type-caption text-ink-tertiary">Current Plan</span>
                  <Badge variant="outline" shape="pill">Current</Badge>
                </div>
                <p className="mt-2 type-panel-title text-ink-primary">
                  {quote.currentPlan.name} · {quote.currentPlan.intervalLabel}
                </p>
                <p className="mt-0.5 type-body-small text-ink-secondary">
                  {quote.currentPlan.formattedPrice}
                </p>
                <Separator className="my-3" />
                <ul className="space-y-1.5 type-metadata text-ink-secondary">
                  {quote.currentPlan.features.slice(0, 4).map((feat) => (
                    <li key={feat} className="flex items-start gap-1.5">
                      <Check className="mt-0.5 icon-xs shrink-0 text-ink-tertiary" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </Surface>

              <Surface tone="panel" padding="md" border="brand" data-qa="plan-modal-new-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="type-caption text-brand">New Plan</span>
                  <Badge variant="default" shape="pill">{targetBadgeLabel}</Badge>
                </div>
                <p className="mt-2 type-panel-title text-ink-primary">
                  {quote.targetPlan.name} · {quote.targetPlan.intervalLabel}
                </p>
                <p className="mt-0.5 type-body-small text-ink-secondary">
                  {quote.targetPlan.formattedPrice}
                </p>
                <Separator className="my-3" />
                <ul className="space-y-1.5 type-metadata text-ink-secondary">
                  {quote.targetPlan.features.slice(0, 4).map((feat) => (
                    <li key={feat} className="flex items-start gap-1.5">
                      <Check className="mt-0.5 icon-xs shrink-0 text-brand" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </Surface>
            </div>

            {/* Payment / Schedule Summary */}
            <Surface tone="canvas" padding="md" border="subtle" data-qa="plan-modal-quote-summary">
              <dl className="space-y-2.5 type-body-small">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-ink-secondary">Target plan price</dt>
                  <dd className="text-ink-primary">{quote.formattedTargetPrice}</dd>
                </div>
                {isImmediate ? (
                  <>
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-ink-secondary">Illustrative prorated credit</dt>
                      <dd className="text-ink-secondary">-{quote.formattedProratedCredit}</dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-ink-secondary">Taxes</dt>
                      <dd className="type-metadata text-ink-tertiary text-right">
                        {quote.taxStatus}
                      </dd>
                    </div>
                    <Separator />
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="font-medium text-ink-primary">
                        Estimated amount due today
                      </dt>
                      <dd
                        className="type-panel-title text-ink-primary"
                        data-qa="plan-modal-due-today"
                      >
                        {quote.formattedDueToday}
                      </dd>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="text-ink-secondary">Effective date</dt>
                      <dd className="text-ink-primary" data-qa="plan-modal-effective-date">
                        {quote.effectiveDate}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-4">
                      <dt className="font-medium text-ink-primary">Amount due today</dt>
                      <dd className="font-medium text-ink-primary" data-qa="plan-modal-due-today">
                        $0.00 (no immediate charge or refund)
                      </dd>
                    </div>
                  </>
                )}
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-ink-secondary">Next renewal date</dt>
                  <dd className="text-ink-primary">{quote.nextRenewalDate}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-ink-secondary">Next billing amount</dt>
                  <dd className="text-ink-primary">{quote.formattedNextBillingAmount}</dd>
                </div>
              </dl>

              <p
                className="mt-3 type-metadata text-ink-tertiary"
                data-qa="plan-modal-illustrative-label"
              >
                {quote.disclaimer}
              </p>
            </Surface>

            {/* Sample Payment Method (immediate upgrades only) */}
            {isImmediate && quote.paymentMethod && (
              <Surface tone="panel" padding="sm" border="subtle" data-qa="plan-modal-payment-method">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <CreditCard className="icon-sm shrink-0 text-ink-primary" />
                    <div>
                      <p className="type-body-small font-medium text-ink-primary">
                        {quote.paymentMethod.label}
                      </p>
                      <p className="type-metadata text-ink-tertiary">
                        {quote.paymentMethod.badge}
                      </p>
                    </div>
                  </div>
                  {onChangePaymentMethod && (
                    <Button
                      type="button"
                      intent="quiet"
                      size="xs"
                      onClick={onChangePaymentMethod}
                      disabled={isProcessing}
                      data-qa="plan-modal-change-pm"
                    >
                      Change
                    </Button>
                  )}
                </div>
              </Surface>
            )}

            {modalState === 'error' && errorMessage && (
              <Notice tone="danger" padding="sm" role="alert" data-qa="plan-modal-error">
                <div className="flex items-center gap-2 type-body-small">
                  <AlertCircle className="icon-xs shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              </Notice>
            )}

            <DialogFooter>
              <Button
                type="button"
                intent="secondary"
                size="md"
                onClick={() => handleOpenChange(false)}
                disabled={isProcessing}
                data-qa="plan-modal-cancel"
              >
                Cancel
              </Button>
              <Button
                type="button"
                intent="primary"
                size="md"
                onClick={handleConfirmClick}
                disabled={isProcessing || (needsReplaceAck && !replaceConfirmed)}
                data-qa="plan-modal-confirm"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="icon-sm animate-spin" />
                    <span>Confirming…</span>
                  </>
                ) : (
                  <span>{quote.confirmButtonLabel}</span>
                )}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
