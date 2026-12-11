import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  Plus,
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
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';

export default function PlanChangeConfirmationModal({
  open,
  onOpenChange,
  quote,
  onConfirm,
}) {
  const [modalState, setModalState] = useState('confirm'); // confirm | processing | success | scheduled | error
  const [addPaymentOpen, setAddPaymentOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const submittingRef = useRef(false);

  useEffect(() => {
    if (open) {
      setModalState('confirm');
      setAddPaymentOpen(false);
      setErrorMessage('');
      submittingRef.current = false;
    } else {
      setAddPaymentOpen(false);
    }
  }, [open, quote?.targetPlan?.planId, quote?.targetPlan?.interval]);

  if (!quote) return null;

  const isImmediate = quote.timing === 'immediate';
  const requiresPayment = Boolean(
    quote.requiresPayment || Number(quote.dueToday) > 0 || isImmediate
  );
  const isProcessing = modalState === 'processing';

  const handleConfirmClick = async () => {
    if (submittingRef.current || isProcessing) return;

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
    if (isProcessing || (!nextOpen && addPaymentOpen)) return;
    onOpenChange?.(nextOpen);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-lg" data-qa="plan-change-modal">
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

              {/* Compact Pricing & Proration Breakdown */}
              <div className="space-y-3" data-qa="plan-modal-quote-summary">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="type-body-small font-medium text-ink-primary">
                      Yueora {quote.targetPlan.name} · {quote.targetPlan.intervalLabel}
                    </p>
                    <p className="type-metadata text-ink-tertiary">
                      {isImmediate
                        ? 'Active immediately upon confirmation'
                        : `Starts on ${quote.effectiveDate} after ${quote.currentPlan.name} ends`}
                    </p>
                  </div>
                  <span className="type-body-small font-medium text-ink-primary shrink-0">
                    {quote.formattedTargetPrice}
                  </span>
                </div>

                {!isImmediate && (
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="type-metadata text-ink-secondary">Effective date</span>
                    <span
                      className="type-body-small font-medium text-ink-primary"
                      data-qa="plan-modal-effective-date"
                    >
                      {quote.effectiveDate}
                    </span>
                  </div>
                )}

                {quote.proratedCredit > 0 && (
                  <div className="flex items-start justify-between gap-4" data-qa="plan-modal-prorated-credit">
                    <div>
                      <p className="type-body-small text-ink-secondary">
                        Illustrative prorated credit
                      </p>
                      <p className="type-metadata text-ink-tertiary">
                        Unused balance from {quote.currentPlan.name} ({quote.currentPlan.intervalLabel})
                      </p>
                    </div>
                    <span className="type-body-small text-ink-secondary shrink-0">
                      -{quote.formattedProratedCredit}
                    </span>
                  </div>
                )}

                <Separator />

                <div className="flex items-baseline justify-between gap-4">
                  <span className="type-body-small font-medium text-ink-primary">
                    {quote.proratedCredit > 0
                      ? 'Estimated amount due today'
                      : 'Amount due today'}
                  </span>
                  <span
                    className={
                      requiresPayment
                        ? 'type-panel-title text-ink-primary'
                        : 'type-body-small font-medium text-ink-primary'
                    }
                    data-qa="plan-modal-due-today"
                  >
                    {requiresPayment
                      ? quote.formattedDueToday
                      : '$0.00 (no immediate charge or refund)'}
                  </span>
                </div>

                <p
                  className="type-metadata text-ink-tertiary"
                  data-qa="plan-modal-illustrative-label"
                >
                  Next renewal: {quote.nextRenewalDate} ({quote.formattedNextBillingAmount})
                  {quote.proratedCredit > 0
                    ? ` · ${quote.disclaimer}`
                    : requiresPayment
                      ? ` · Advance payment for 1 year starting ${quote.effectiveDate}. Current ${quote.currentPlan.name} benefits stay active until then.`
                      : ''}
                </p>
              </div>

              {/* Payment Method Card */}
              {requiresPayment && quote.paymentMethod && (
                <Surface tone="panel" padding="md" border="subtle" data-qa="plan-modal-payment-method">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="type-body-small font-medium text-ink-primary">
                        Payment method
                      </span>
                      <Button
                        type="button"
                        intent="secondary"
                        size="xs"
                        onClick={() => setAddPaymentOpen(true)}
                        disabled={isProcessing}
                        data-qa="plan-modal-add-pm"
                      >
                        <Plus className="icon-xs" />
                        <span>Add payment method</span>
                      </Button>
                    </div>

                    <Surface tone="canvas" padding="sm" border="brand">
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-brand"
                          aria-hidden="true"
                        >
                          <span className="h-2 w-2 rounded-full bg-brand" />
                        </span>
                        <CreditCard className="icon-sm shrink-0 text-ink-primary" />
                        <div className="min-w-0">
                          <p className="type-body-small font-medium text-ink-primary truncate">
                            {quote.paymentMethod.label}
                          </p>
                          <p className="type-metadata text-ink-tertiary truncate">
                            {quote.paymentMethod.badge}
                          </p>
                        </div>
                      </div>
                    </Surface>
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
                  disabled={isProcessing}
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

      <AddPaymentMethodDialog
        open={addPaymentOpen}
        onOpenChange={setAddPaymentOpen}
      />
    </>
  );
}

/**
 * Reusable Add Payment Method dialog shared across Plan switching and Billing settings.
 * Preview inputs stay disabled to guarantee prototype zero-card-collection invariants.
 */
export function AddPaymentMethodDialog({
  open,
  onOpenChange,
  onContinue = undefined,
  billingProfile = null,
  dialogDataQa = 'plan-modal-add-pm-dialog',
  walletsDataQa = 'plan-modal-add-pm-wallets',
  formDataQa = 'plan-modal-add-pm-form',
  continueDataQa = 'plan-modal-add-pm-continue',
  inputIdPrefix = 'modal-preview',
}) {
  const fullNameValue = billingProfile?.name || 'Alex Morgan';
  const countryValue = billingProfile?.country || 'United States (Sample)';
  const addressValue = billingProfile?.addressLine || 'Sample billing address (preview)';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" data-qa={dialogDataQa}>
        <div className="space-y-5">
          <DialogHeader>
            <DialogTitle>Add payment method</DialogTitle>
            <DialogDescription>
              Preview only — no real card details are collected or stored in this prototype.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3" data-qa={walletsDataQa}>
              <Button
                type="button"
                intent="secondary"
                size="md"
                disabled
                className="w-full"
              >
                Apple Pay
              </Button>
              <Button
                type="button"
                intent="secondary"
                size="md"
                disabled
                className="w-full"
              >
                Google Pay
              </Button>
            </div>

            <div className="flex items-center gap-3">
              <Separator className="flex-1" />
              <span className="type-caption text-ink-tertiary">or</span>
              <Separator className="flex-1" />
            </div>

            <div className="flex items-center gap-1.5 type-metadata text-ink-secondary">
              <Lock className="icon-xs shrink-0 text-ink-tertiary" />
              <span>Card preview placeholders (disabled in prototype)</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2" data-qa={formDataQa}>
              <div className="sm:col-span-2">
                <Field label="Card number (preview)" htmlFor={`${inputIdPrefix}-pan`}>
                  <Input
                    id={`${inputIdPrefix}-pan`}
                    disabled
                    readOnly
                    tabIndex={-1}
                    value="Sample placeholder — disabled in prototype"
                    aria-label="Card number placeholder (disabled in prototype)"
                  />
                </Field>
              </div>
              <Field label="Expiration (preview)" htmlFor={`${inputIdPrefix}-exp`}>
                <Input
                  id={`${inputIdPrefix}-exp`}
                  disabled
                  readOnly
                  tabIndex={-1}
                  value="MM / YY"
                  aria-label="Expiration date placeholder (disabled in prototype)"
                />
              </Field>
              <Field label="CVC (preview)" htmlFor={`${inputIdPrefix}-sec`}>
                <Input
                  id={`${inputIdPrefix}-sec`}
                  disabled
                  readOnly
                  tabIndex={-1}
                  value="3-digit code"
                  aria-label="Security code placeholder (disabled in prototype)"
                />
              </Field>
            </div>

            <div className="space-y-3 pt-1">
              <p className="type-body-small font-medium text-ink-primary">Billing address</p>
              <Field label="Full name" htmlFor={`${inputIdPrefix}-name`}>
                <Input
                  id={`${inputIdPrefix}-name`}
                  disabled
                  readOnly
                  tabIndex={-1}
                  value={fullNameValue}
                  aria-label="Billing full name (sample)"
                />
              </Field>
              <Field label="Country or region" htmlFor={`${inputIdPrefix}-country`}>
                <Input
                  id={`${inputIdPrefix}-country`}
                  disabled
                  readOnly
                  tabIndex={-1}
                  value={countryValue}
                  aria-label="Billing country or region (sample)"
                />
              </Field>
              <Field label="Address" htmlFor={`${inputIdPrefix}-address`}>
                <Input
                  id={`${inputIdPrefix}-address`}
                  disabled
                  readOnly
                  tabIndex={-1}
                  value={addressValue}
                  aria-label="Billing street address placeholder (disabled in prototype)"
                />
              </Field>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              intent="primary"
              size="md"
              className="w-full"
              onClick={() => {
                if (typeof onContinue === 'function') {
                  onContinue();
                } else {
                  onOpenChange(false);
                }
              }}
              data-qa={continueDataQa}
            >
              Continue
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
