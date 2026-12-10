import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CalendarClock, Check, Loader2 } from 'lucide-react';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { SegmentedControl, SegmentedControlItem } from '@/components/patterns/SegmentedControl';
import PlanChangeConfirmationModal from '@/components/commercial/PlanChangeConfirmationModal';
import { usePrototypeStore } from '@/stores/prototypeStore';
import {
  buildPlanCatalog,
  formatPrice,
  intervalLabel,
  intervalNoun,
  monthlyEquivalent,
  paymentPath,
  planPrice,
  yearlySavingPercent,
} from '@/lib/commercial';
import { normalizeSubscription } from '@/lib/commercialEntitlements';
import {
  buildIllustrativePlanChangeQuote,
  resolveDevSubscriptionPreview,
  resolveHybridTransition,
} from '@/lib/prototypeBilling';

function buildPaymentDestination(planId, interval, previewStateParam, previewPmNone) {
  let dest = paymentPath(planId, interval);
  if (import.meta.env.DEV) {
    if (previewStateParam) {
      dest += `&state=${encodeURIComponent(previewStateParam)}`;
    }
    if (previewPmNone) {
      dest += '&pm=none';
    }
  }
  return dest;
}

/** @returns {{ label: string, variant: 'default' | 'secondary' | 'destructive' | 'outline' }} */
function statusBadgeLabel(status) {
  switch (status) {
    case 'trialing':
      return { label: 'Trialing', variant: 'default' };
    case 'cancel_at_period_end':
      return { label: 'Ending soon', variant: 'outline' };
    case 'past_due':
      return { label: 'Past due', variant: 'destructive' };
    case 'unpaid':
      return { label: 'Unpaid', variant: 'destructive' };
    case 'canceled':
    case 'incomplete_expired':
      return { label: 'Canceled', variant: 'outline' };
    case 'free':
      return { label: 'Free', variant: 'secondary' };
    default:
      return { label: 'Active', variant: 'secondary' };
  }
}

export default function Plans() {
  const location = useLocation();
  const navigate = useNavigate();

  const storeSubscription = usePrototypeStore((s) => s.subscription);
  const plans = usePrototypeStore((s) => s.plans);
  const applyPrototypePlanUpgrade = usePrototypeStore((s) => s.applyPrototypePlanUpgrade);
  const schedulePrototypePlanChange = usePrototypeStore((s) => s.schedulePrototypePlanChange);
  const cancelPrototypePendingChange = usePrototypeStore((s) => s.cancelPrototypePendingChange);

  const [previewOverridden, setPreviewOverridden] = useState(false);

  const previewInfo = resolveDevSubscriptionPreview(storeSubscription, location.search);
  const activePreview =
    import.meta.env.DEV && previewInfo.isPreview && !previewOverridden;
  const effectiveSubscription = activePreview ? previewInfo.subscription : storeSubscription;
  const isLoading = activePreview ? previewInfo.isLoading : false;

  const norm = normalizeSubscription(effectiveSubscription, plans, { isLoading });
  const catalog = useMemo(() => buildPlanCatalog(plans), [plans]);

  const urlParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const queryInterval = urlParams.get('interval');
  const queryTargetPlan = urlParams.get('plan');

  const [yearly, setYearly] = useState(
    queryInterval === 'yearly'
      ? true
      : queryInterval === 'monthly'
        ? false
        : norm.billingInterval === 'yearly'
  );
  const targetInterval = yearly ? 'yearly' : 'monthly';
  const saving = yearlySavingPercent(plans?.plus || plans?.pro);

  const [modalTarget, setModalTarget] = useState(null); // { planId, interval }
  const [modalOpen, setModalOpen] = useState(false);
  const preservedReturnTo =
    typeof location.state?.returnTo === 'string' ? location.state.returnTo : null;
  const returnToState = preservedReturnTo ? { returnTo: preservedReturnTo } : undefined;

  useEffect(() => {
    if (!queryTargetPlan || !norm.isAvailable) return;
    const requestedInterval = queryInterval === 'yearly' ? 'yearly' : 'monthly';
    if (queryInterval === 'yearly') setYearly(true);
    else if (queryInterval === 'monthly') setYearly(false);

    const route = resolveHybridTransition({
      targetPlanId: queryTargetPlan,
      targetInterval: requestedInterval,
      normalizedSub: norm,
      catalog,
      paymentMethodOptions: { search: location.search },
    });

    if (route.mode === 'modal') {
      setModalTarget({ planId: queryTargetPlan, interval: requestedInterval });
      setModalOpen(true);
      const cleaned = new URLSearchParams(location.search);
      cleaned.delete('plan');
      cleaned.delete('interval');
      const nextSearch = cleaned.toString();
      navigate(`/plans${nextSearch ? `?${nextSearch}` : ''}`, {
        replace: true,
        state: location.state,
      });
    }
  }, [queryTargetPlan, queryInterval, norm, catalog, location.search, navigate]);

  const modalQuote = useMemo(() => {
    if (!modalTarget || !norm.isAvailable) return null;
    return buildIllustrativePlanChangeQuote({
      currentSub: norm,
      targetPlanId: modalTarget.planId,
      targetInterval: modalTarget.interval,
      plans,
    });
  }, [modalTarget, norm, plans]);

  const currentPlanObj = norm.planId ? plans?.[norm.planId] || plans?.free : null;
  const currentPrice =
    currentPlanObj && norm.planId !== 'free' && norm.billingInterval
      ? planPrice(currentPlanObj, norm.billingInterval)
      : 0;
  const summaryBadge = statusBadgeLabel(norm.status);

  const hasPendingChange = Boolean(
    norm.pendingPlan ||
      (norm.pendingBillingInterval &&
        norm.billingInterval &&
        norm.pendingBillingInterval !== norm.billingInterval)
  );
  const pendingPlanObj = norm.pendingPlan ? plans?.[norm.pendingPlan] : null;
  const pendingSummaryText = (() => {
    if (!hasPendingChange) return '';
    const targetName = pendingPlanObj?.name || currentPlanObj?.name || 'Updated plan';
    const nextInterval = norm.pendingBillingInterval || 'monthly';
    const intervalText =
      norm.pendingPlan === 'free' ? '' : ` (${intervalLabel(nextInterval)})`;
    const dateText = norm.pendingEffectiveAt || norm.renewal || 'your next renewal date';
    return `${targetName}${intervalText} starting on ${dateText}`;
  })();

  const handleOpenConfirmModal = (planId, interval) => {
    setModalTarget({ planId, interval });
    setModalOpen(true);
  };

  const handleConfirmPlanChange = async () => {
    if (!modalTarget || !modalQuote) {
      return { ok: false, error: 'Plan change details are unavailable.' };
    }
    const baseline = activePreview ? effectiveSubscription : undefined;

    if (modalQuote.timing === 'immediate') {
      const res = applyPrototypePlanUpgrade({
        planId: modalTarget.planId,
        interval: modalTarget.interval,
        baselineSubscription: baseline,
      });
      if (res.ok && activePreview) setPreviewOverridden(true);
      return res;
    }

    const res = schedulePrototypePlanChange({
      planId: modalTarget.planId,
      interval: modalTarget.interval,
      effectiveAt: modalQuote.effectiveDate,
      baselineSubscription: baseline,
    });
    if (res.ok && activePreview) setPreviewOverridden(true);
    return res;
  };

  const handleCancelPendingChange = () => {
    cancelPrototypePendingChange({
      baselineSubscription: activePreview ? effectiveSubscription : undefined,
    });
    if (activePreview) setPreviewOverridden(true);
  };

  return (
    <div className="space-y-8" data-qa="plans-page">
      <header className="mx-auto max-w-2xl text-center space-y-2">
        <h1 className="type-page-title text-ink-primary">Choose your plan</h1>
        <p className="type-body text-ink-secondary">
          Find the right plan for your musical journey.
        </p>
      </header>

      {norm.status === 'loading' && (
        <Surface padding="md" tone="panel" data-qa="plans-loading-state">
          <div className="flex items-center gap-2.5 type-body-small text-ink-secondary">
            <Loader2 className="icon-xs animate-spin text-ink-tertiary" />
            <span>Checking your current plan…</span>
          </div>
        </Surface>
      )}

      {norm.status === 'unavailable' && (
        <Notice tone="neutral" padding="md" data-qa="plans-unavailable-state">
          <p className="type-body-small font-medium text-ink-primary">
            Plan details are currently unavailable
          </p>
          <p className="mt-1 type-metadata text-ink-secondary">
            We couldn&apos;t load your subscription status right now. Please refresh or check back shortly before changing plans.
          </p>
        </Notice>
      )}

      {/* Current Subscription Summary */}
      {norm.isAvailable && currentPlanObj && (
        <Surface tone="panel" padding="md" border="subtle" data-qa="plans-current-summary">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="type-caption text-ink-tertiary">Current subscription</span>
                <Badge variant={summaryBadge.variant} shape="pill" data-qa="plans-summary-status">
                  {summaryBadge.label}
                </Badge>
              </div>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h2 className="type-panel-title text-ink-primary" data-qa="plans-summary-name">
                  Yueora {currentPlanObj.name}
                </h2>
                <span className="type-body-small text-ink-secondary" data-qa="plans-summary-price">
                  {norm.planId === 'free'
                    ? '$0 · Free forever'
                    : norm.billingInterval
                      ? `${formatPrice(currentPrice)} / ${intervalNoun(norm.billingInterval)} · ${intervalLabel(norm.billingInterval)} billing`
                      : 'Billing interval pending confirmation'}
                </span>
              </div>
              {norm.renewal && norm.planId !== 'free' && (
                <p className="type-metadata text-ink-tertiary" data-qa="plans-summary-renewal">
                  Next renewal: {norm.renewal}
                </p>
              )}
            </div>

            {hasPendingChange && (
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 type-body-small text-ink-secondary" data-qa="plans-pending-summary">
                  <CalendarClock className="icon-xs shrink-0 text-brand" />
                  <span>Scheduled: {pendingSummaryText}</span>
                </div>
                <Button
                  type="button"
                  intent="secondary"
                  size="sm"
                  onClick={handleCancelPendingChange}
                  data-qa="plans-cancel-pending-button"
                >
                  Cancel scheduled change
                </Button>
              </div>
            )}
          </div>
        </Surface>
      )}

      <section className="space-y-5" aria-label="Available plans">
        <div className="flex flex-wrap items-center justify-center gap-4">
          <SegmentedControl
            value={targetInterval}
            onValueChange={(val) => setYearly(val === 'yearly')}
            size="regular"
            aria-label="Billing interval"
            data-qa="plans-interval-switch"
          >
            <SegmentedControlItem value="monthly">Monthly</SegmentedControlItem>
            <SegmentedControlItem value="yearly">
              Yearly <span className="ml-1.5 type-metadata text-brand font-semibold">save {saving}%</span>
            </SegmentedControlItem>
          </SegmentedControl>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3" data-qa="plans-catalog-grid">
          {catalog.map((item) => {
            const route = resolveHybridTransition({
              targetPlanId: item.planId,
              targetInterval,
              normalizedSub: norm,
              catalog,
              paymentMethodOptions: {
                search: location.search,
                demoHasPaymentMethod: activePreview ? !previewInfo.previewPmNone : true,
              },
            });
            const periodPrice = item.availability === 'available' ? item.price[targetInterval] : null;
            const isBillingUnavailable = !norm.isAvailable || item.availability !== 'available';

            return (
              <Surface
                key={item.planId}
                tone="panel"
                padding="md"
                border={route.isCurrent ? 'brand' : 'subtle'}
                className="h-full flex flex-col justify-between gap-6"
                data-qa={`plan-card-${item.planId}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="type-eyebrow text-ink-tertiary">{item.eyebrow}</span>
                    {route.isCurrent ? (
                      <Badge variant="default" shape="pill" data-qa={`plan-current-badge-${item.planId}`}>
                        Current plan
                      </Badge>
                    ) : item.badge ? (
                      <Badge variant="secondary" shape="pill">
                        {item.badge}
                      </Badge>
                    ) : null}
                  </div>

                  <h3 className="mt-3 type-display font-medium text-ink-primary">{item.name}</h3>
                  <p className="mt-1.5 type-body-small text-ink-secondary">{item.description}</p>

                  {item.availability === 'available' && periodPrice !== null ? (
                    <div className="mt-5">
                      <div className="flex items-baseline gap-1">
                        <span className="type-display font-medium text-ink-primary">
                          {formatPrice(periodPrice)}
                        </span>
                        <span className="type-metadata text-ink-tertiary">
                          /{item.planId === 'free' ? 'month' : intervalNoun(targetInterval)}
                        </span>
                      </div>
                      <p className="mt-1 type-metadata text-ink-tertiary">
                        {item.planId === 'free'
                          ? 'Free forever.'
                          : yearly
                            ? `${formatPrice(monthlyEquivalent(item.raw, 'yearly'))} a month, billed annually`
                            : 'Billed monthly.'}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-5 type-body-small text-ink-tertiary">Pricing unavailable</p>
                  )}

                  <Separator className="mt-5" />

                  <ul className="mt-4 space-y-2 type-body-small text-ink-secondary">
                    {item.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="mt-0.5 icon-xs shrink-0 text-brand" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  {route.isCurrent || !route.canTransition || isBillingUnavailable ? (
                    <>
                      <Button
                        intent="secondary"
                        size="md"
                        disabled
                        className="w-full"
                        data-qa={`plan-card-cta-${item.planId}`}
                      >
                        {route.ctaLabel}
                      </Button>
                      {!route.isCurrent && isBillingUnavailable && (
                        <p className="text-center type-metadata text-ink-tertiary">
                          Unavailable until subscription details finish loading.
                        </p>
                      )}
                    </>
                  ) : route.mode === 'checkout' ? (
                    <Button
                      intent={
                        route.actionType === 'upgrade' || route.actionType === 'choose'
                          ? 'primary'
                          : 'secondary'
                      }
                      size="md"
                      asChild
                      className="w-full"
                    >
                      <Link
                        to={buildPaymentDestination(
                          item.planId,
                          targetInterval,
                          activePreview ? previewInfo.previewStateParam : null,
                          previewInfo.previewPmNone
                        )}
                        state={returnToState}
                        data-qa={`plan-card-cta-${item.planId}`}
                      >
                        {route.ctaLabel}
                      </Link>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      intent={route.changeKind === 'upgrade' ? 'primary' : 'secondary'}
                      size="md"
                      onClick={() => handleOpenConfirmModal(item.planId, targetInterval)}
                      className="w-full"
                      data-qa={`plan-card-cta-${item.planId}`}
                    >
                      {route.ctaLabel}
                    </Button>
                  )}
                </div>
              </Surface>
            );
          })}
        </div>
      </section>

      <PlanChangeConfirmationModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        quote={modalQuote}
        existingPendingChange={
          hasPendingChange
            ? {
                pendingPlan: norm.pendingPlan || norm.planId,
                pendingBillingInterval: norm.pendingBillingInterval || norm.billingInterval,
                pendingEffectiveAt: norm.pendingEffectiveAt || norm.renewal,
              }
            : null
        }
        onConfirm={handleConfirmPlanChange}
        onChangePaymentMethod={
          modalTarget
            ? () => {
                setModalOpen(false);
                navigate(
                  buildPaymentDestination(
                    modalTarget.planId,
                    modalTarget.interval,
                    activePreview ? previewInfo.previewStateParam : null,
                    previewInfo.previewPmNone
                  ),
                  { state: returnToState }
                );
              }
            : undefined
        }
      />
    </div>
  );
}
