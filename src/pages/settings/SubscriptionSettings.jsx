import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, ArrowUpRight, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import SettingsSection from '@/components/patterns/SettingsSection';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { formatPrice, intervalLabel, intervalNoun } from '@/lib/commercial';
import { getBillingCapabilities } from '@/lib/billingService';
import { getCurrentInternalLocation } from '@/lib/commercialNavigation';
import { resolveDevSubscriptionPreview } from '@/lib/prototypeBilling';
import {
  canDownloadRecording,
  canInviteEditors,
  canUsePracticeInsights,
  getEffectiveScoreUsage,
  getImportQuota,
  getScoreQuota,
  getStorageQuota,
  getStorageUsageState,
  normalizeSubscription,
  parseStorageToBytes,
} from '@/lib/commercialEntitlements';

/** @returns {{ label: string, variant: 'default' | 'secondary' | 'destructive' | 'outline' }} */
function statusBadgeProps(status) {
  switch (status) {
    case 'active':
      return { label: 'Active', variant: 'secondary' };
    case 'trialing':
      return { label: 'Trialing', variant: 'default' };
    case 'cancel_at_period_end':
      return { label: 'Ending soon', variant: 'outline' };
    case 'past_due':
      return { label: 'Past due', variant: 'destructive' };
    case 'unpaid':
      return { label: 'Unpaid', variant: 'destructive' };
    case 'canceled':
      return { label: 'Canceled', variant: 'outline' };
    case 'incomplete':
      return { label: 'Pending', variant: 'outline' };
    case 'incomplete_expired':
      return { label: 'Expired', variant: 'outline' };
    case 'paused':
      return { label: 'Paused', variant: 'outline' };
    case 'free':
    default:
      return { label: 'Free', variant: 'secondary' };
  }
}

export default function SubscriptionSettings() {
  const location = useLocation();
  const returnTo = getCurrentInternalLocation(location);
  const storeSubscription = usePrototypeStore((s) => s.subscription);
  const plans = usePrototypeStore((s) => s.plans);
  const scores = usePrototypeStore((s) => s.scores);
  const imports = usePrototypeStore((s) => s.imports);
  const cancelPrototypePendingChange = usePrototypeStore((s) => s.cancelPrototypePendingChange);
  const cancelSubscription = usePrototypeStore((s) => s.cancelSubscription);
  const resumeSubscription = usePrototypeStore((s) => s.resumeSubscription);

  const [previewOverridden, setPreviewOverridden] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);

  const previewInfo = resolveDevSubscriptionPreview(storeSubscription);
  const activePreview = import.meta.env.DEV && previewInfo.isPreview && !previewOverridden;
  const effectiveSubscription = activePreview ? previewInfo.subscription : storeSubscription;
  const isLoading = activePreview ? previewInfo.isLoading : false;
  const norm = normalizeSubscription(effectiveSubscription, plans, { isLoading });
  const capabilities = getBillingCapabilities();

  const effectivePlan = norm.planId ? (plans[norm.planId] || plans.free) : null;
  const effectiveUsage = getEffectiveScoreUsage(scores, imports);
  const storageState = norm.planId
    ? getStorageUsageState(norm.usage?.storage || '0 MB', norm.planId, plans)
    : null;
  const scoreQuota = norm.planId ? getScoreQuota(norm.planId, plans) : null;
  const importQuota = norm.planId ? getImportQuota(norm.planId, plans) : null;
  const storageQuota = norm.planId ? getStorageQuota(norm.planId, plans) : null;

  const badge = statusBadgeProps(norm.status);
  const isPaidTier = Boolean(norm.planId && norm.planId !== 'free');
  const priceAmount =
    effectivePlan && isPaidTier && norm.billingInterval
      ? norm.billingInterval === 'yearly'
        ? effectivePlan.priceYearly
        : effectivePlan.priceMonthly
      : null;

  const hasPendingChange = Boolean(
    norm.pendingPlan ||
      (norm.pendingBillingInterval &&
        norm.billingInterval &&
        norm.pendingBillingInterval !== norm.billingInterval)
  );
  const pendingPlanObj = norm.pendingPlan ? plans[norm.pendingPlan] : null;
  const pendingTargetPlan = pendingPlanObj || effectivePlan;
  const pendingTargetInterval =
    pendingTargetPlan?.id === 'free'
      ? null
      : norm.pendingBillingInterval || norm.billingInterval || 'monthly';
  const pendingPriceAmount =
    pendingTargetPlan && pendingTargetPlan.id !== 'free' && pendingTargetInterval
      ? pendingTargetInterval === 'yearly'
        ? pendingTargetPlan.priceYearly
        : pendingTargetPlan.priceMonthly
      : null;
  const pendingEffectiveDate = norm.pendingEffectiveAt || norm.cancelAt || norm.renewal || 'your next renewal date';

  return (
    <Surface asChild divided border="none" tone="panel" radius="none">
      <div data-qa="subscription-settings-page" data-subscription-status={norm.status}>
        <SettingsSection
          title="Subscription"
          desc="Review your current plan, allowances, and switch or upgrade anytime."
        >
          {norm.status === 'loading' && (
            <Surface padding="md" tone="canvas" data-qa="subscription-loading-state">
              <div className="flex items-center gap-2.5 type-body-small text-ink-secondary">
                <Loader2 className="icon-xs animate-spin text-ink-tertiary" />
                <span>Loading subscription details…</span>
              </div>
            </Surface>
          )}

          {norm.status === 'unavailable' && (
            <Notice tone="neutral" padding="md" data-qa="subscription-unavailable-state">
              <p className="type-body-small font-medium text-ink-primary">
                Subscription details unavailable
              </p>
              <p className="mt-1 type-metadata text-ink-secondary">
                We couldn&apos;t load your subscription status right now. Refresh the page or view available plans.
              </p>
              <div className="mt-3">
                <Button intent="secondary" size="sm" asChild>
                  <Link to="/plans" state={{ returnTo }} data-qa="subscription-compare-plans">
                    View plans
                  </Link>
                </Button>
              </div>
            </Notice>
          )}

          {norm.isAvailable && effectivePlan && (
            <div className="space-y-4">
              <Surface padding="md" tone="canvas" data-qa="subscription-plan-card">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="type-subsection text-ink-primary" data-qa="subscription-plan-name">
                        {effectivePlan.name}
                      </h3>
                      <Badge variant={badge.variant} shape="pill" data-qa="subscription-status-badge">
                        {badge.label}
                      </Badge>
                    </div>
                    <p className="type-body-small text-ink-secondary" data-qa="subscription-billing-summary">
                      {!isPaidTier && '$0 · Free forever'}
                      {isPaidTier && priceAmount !== null && norm.billingInterval && (
                        <>
                          {formatPrice(priceAmount)} / {intervalNoun(norm.billingInterval)} ·{' '}
                          {intervalLabel(norm.billingInterval)} billing
                        </>
                      )}
                      {isPaidTier && (priceAmount === null || !norm.billingInterval) && (
                        'Subscription interval pending confirmation'
                      )}
                    </p>
                    {norm.status === 'active' && norm.renewal && (
                      <p className="type-metadata text-ink-tertiary" data-qa="subscription-renewal-date">
                        Next renewal: {norm.renewal}
                      </p>
                    )}
                    {norm.status === 'trialing' && norm.trialEndsAt && (
                      <p className="type-metadata text-ink-tertiary" data-qa="subscription-trial-date">
                        Trial ends: {norm.trialEndsAt}
                      </p>
                    )}
                    {norm.status === 'cancel_at_period_end' && norm.cancelAt && (
                      <p className="type-metadata text-ink-tertiary" data-qa="subscription-cancel-date">
                        Access until: {norm.cancelAt}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {norm.status === 'free' && (
                      <Button intent="primary" size="sm" asChild>
                        <Link to="/plans" state={{ returnTo }} data-qa="subscription-compare-plans">
                          Explore plans
                        </Link>
                      </Button>
                    )}

                    {(norm.status === 'canceled' || norm.status === 'incomplete_expired') && (
                      <Button intent="primary" size="sm" asChild>
                        <Link to="/plans" state={{ returnTo }} data-qa="subscription-choose-plan">
                          Choose a plan
                        </Link>
                      </Button>
                    )}

                    {norm.status !== 'free' &&
                      norm.status !== 'canceled' &&
                      norm.status !== 'incomplete_expired' && (
                        <Button intent="secondary" size="sm" asChild>
                          <Link to="/plans" state={{ returnTo }} data-qa="subscription-compare-plans">
                            Change plan
                          </Link>
                        </Button>
                      )}
                  </div>
                </div>
              </Surface>

              {hasPendingChange && pendingTargetPlan && norm.status !== 'cancel_at_period_end' && (
                <Surface padding="md" tone="canvas" data-qa="subscription-pending-notice">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="type-subsection text-ink-primary" data-qa="subscription-pending-plan-name">
                          {pendingTargetPlan.name}
                        </h3>
                        <Badge variant="outline" shape="pill" data-qa="subscription-pending-status-badge">
                          Scheduled
                        </Badge>
                      </div>
                      <p className="type-body-small text-ink-secondary" data-qa="subscription-pending-billing-summary">
                        {pendingTargetPlan.id === 'free'
                          ? '$0 · Free forever'
                          : pendingPriceAmount !== null && pendingTargetInterval
                            ? `${formatPrice(pendingPriceAmount)} / ${intervalNoun(pendingTargetInterval)} · ${intervalLabel(pendingTargetInterval)} billing`
                            : 'Subscription interval pending confirmation'}
                      </p>
                      <p className="type-metadata text-ink-tertiary" data-qa="subscription-pending-effective-date">
                        Effective date: {pendingEffectiveDate}
                      </p>
                    </div>

                    <Button
                      type="button"
                      intent="secondary"
                      size="sm"
                      onClick={() => {
                        cancelPrototypePendingChange({
                          baselineSubscription: activePreview ? effectiveSubscription : undefined,
                        });
                        if (activePreview) setPreviewOverridden(true);
                      }}
                      data-qa="subscription-cancel-pending-button"
                    >
                      Cancel scheduled change
                    </Button>
                  </div>
                </Surface>
              )}

              {norm.status === 'trialing' && (
                <Notice tone="neutral" padding="sm" data-qa="subscription-lifecycle-notice">
                  <p className="type-body-small text-ink-primary">
                    Your {effectivePlan.name} trial is active
                    {norm.trialEndsAt ? ` until ${norm.trialEndsAt}` : ''}. You can review plans or cancel anytime before billing begins.
                  </p>
                </Notice>
              )}

              {norm.status === 'cancel_at_period_end' && (
                <Notice tone="neutral" padding="md" data-qa="subscription-lifecycle-notice">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="type-body-small font-medium text-ink-primary">
                        Cancellation scheduled
                      </p>
                      <p className="type-metadata text-ink-secondary">
                        Your {effectivePlan.name} features remain active
                        {norm.cancelAt ? ` until ${norm.cancelAt}` : ' until the end of the current billing period'}.
                      </p>
                    </div>
                    <Button
                      type="button"
                      intent="secondary"
                      size="sm"
                      onClick={() => {
                        resumeSubscription({
                          baselineSubscription: activePreview ? effectiveSubscription : undefined,
                        });
                        if (activePreview) setPreviewOverridden(true);
                      }}
                      data-qa="subscription-resume-button"
                    >
                      Resume subscription
                    </Button>
                  </div>
                </Notice>
              )}

              {(norm.status === 'active' || norm.status === 'trialing') && isPaidTier && (
                <Surface padding="md" tone="canvas" data-qa="subscription-cancellation-card">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="type-body-small font-medium text-ink-primary">
                        Subscription renewal
                      </p>
                      <p className="type-metadata text-ink-secondary">
                        Cancel recurring renewal anytime. Paid access remains active until the end of your current period.
                      </p>
                    </div>
                    <Button
                      type="button"
                      intent="secondary"
                      size="sm"
                      onClick={() => setCancelDialogOpen(true)}
                      data-qa="subscription-cancel-button"
                    >
                      Cancel subscription
                    </Button>
                  </div>
                </Surface>
              )}

              {(norm.status === 'past_due' || norm.status === 'unpaid') && (
                <Notice tone="danger" padding="sm" data-qa="subscription-lifecycle-notice">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 icon-xs shrink-0" />
                      <p className="type-body-small">
                        Your latest subscription payment failed. Update your payment method to avoid losing {effectivePlan.name} access.
                      </p>
                    </div>
                    <Button intent="secondary" size="sm" asChild>
                      <Link to="/settings/billing" data-qa="subscription-fix-payment-link">
                        Update payment method
                      </Link>
                    </Button>
                  </div>
                </Notice>
              )}

              {(norm.status === 'canceled' || norm.status === 'incomplete_expired') && (
                <Notice tone="neutral" padding="sm" data-qa="subscription-lifecycle-notice">
                  <p className="type-body-small text-ink-secondary">
                    Your paid subscription has ended. Visit Plans whenever you&apos;d like to restore paid entitlements.
                  </p>
                </Notice>
              )}

              {norm.status === 'incomplete' && (
                <Notice tone="neutral" padding="sm" data-qa="subscription-lifecycle-notice">
                  <p className="type-body-small text-ink-secondary">
                    Checkout payment confirmation is still pending. Paid entitlements activate automatically once webhook confirmation finishes.
                  </p>
                </Notice>
              )}

              {norm.status === 'paused' && (
                <Notice tone="neutral" padding="sm" data-qa="subscription-lifecycle-notice">
                  <p className="type-body-small text-ink-secondary">
                    Your subscription is paused. Resume billing in Stripe Customer Portal when you&apos;re ready.
                  </p>
                </Notice>
              )}

              {!capabilities.stripeEnabled &&
                norm.status !== 'free' && (
                  <p className="type-metadata text-ink-tertiary">
                    Plan cancellation, switching, and renewal sync will route through Stripe Customer Portal once server billing is connected.
                  </p>
                )}
            </div>
          )}
        </SettingsSection>

        {norm.isAvailable && effectivePlan && scoreQuota && importQuota && storageQuota && (
          <SettingsSection
            title="Entitlements & usage"
            desc="Allowances and current resource consumption for your workspace."
          >
            <div className="space-y-4">
              <div className="space-y-3" data-qa="subscription-usage-bars">
                <UsageBar
                  label="Scores in library"
                  value={effectiveUsage.effectiveCount}
                  limit={scoreQuota.label}
                />
                <UsageBar
                  label="Imports this month"
                  value={norm.usage?.imports ?? 0}
                  limit={importQuota.label}
                />
                <UsageBar
                  label="Storage"
                  value={norm.usage?.storage || '0 MB'}
                  limit={storageQuota.limit}
                />
              </div>

              {storageState?.isAtLimit ? (
                <Notice tone="neutral" padding="sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="type-metadata">
                      Storage limit reached. Free up space or upgrade your plan.
                    </p>
                    <Link
                      to="/plans"
                      state={{ returnTo }}
                      data-qa="subscription-usage-plans-link"
                      className="inline-flex items-center gap-1 type-metadata font-medium text-brand"
                    >
                      <span>View plans</span>
                      <ArrowUpRight className="icon-xs" />
                    </Link>
                  </div>
                </Notice>
              ) : storageState?.isNearLimit ? (
                <Notice tone="neutral" padding="sm">
                  <p className="type-metadata">
                    Storage is nearly full. New recordings may require additional space.
                  </p>
                </Notice>
              ) : null}

              <Separator />

              <ul className="grid gap-2 type-body-small text-ink-secondary sm:grid-cols-2" data-qa="subscription-entitlements-list">
                <li className="flex items-center gap-2">
                  <Check className="icon-xs text-brand shrink-0" />
                  <span>{scoreQuota.isUnlimited ? 'Unlimited scores' : `Up to ${scoreQuota.label}`}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="icon-xs text-brand shrink-0" />
                  <span>{importQuota.isUnlimited ? 'Unlimited monthly imports' : importQuota.label}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="icon-xs text-brand shrink-0" />
                  <span>{storageQuota.limit} storage</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="icon-xs text-brand shrink-0" />
                  <span>{canInviteEditors(norm.planId, plans) ? 'View & edit sharing' : 'View-only sharing'}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="icon-xs text-brand shrink-0" />
                  <span>
                    {canUsePracticeInsights(norm.planId, plans)
                      ? 'Practice insights & progress journal included'
                      : 'Practice history (insights on Plus/Pro)'}
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="icon-xs text-brand shrink-0" />
                  <span>
                    {canDownloadRecording(norm.planId, plans)
                      ? 'Recording downloads included'
                      : 'In-app playback only'}
                  </span>
                </li>
              </ul>
            </div>
          </SettingsSection>
        )}

        <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
          <DialogContent className="max-w-md" data-qa="subscription-cancel-dialog">
            <DialogHeader>
              <DialogTitle>Cancel subscription?</DialogTitle>
              <DialogDescription>
                Your {effectivePlan?.name || 'paid'} features will remain active until{' '}
                {norm.renewal || 'the end of your current billing period'}, and your subscription will not renew after that date.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                intent="secondary"
                size="md"
                onClick={() => setCancelDialogOpen(false)}
                data-qa="subscription-keep-button"
              >
                Keep subscription
              </Button>
              <Button
                type="button"
                intent="danger"
                size="md"
                onClick={() => {
                  cancelSubscription({
                    baselineSubscription: activePreview ? effectiveSubscription : undefined,
                  });
                  if (activePreview) setPreviewOverridden(true);
                  setCancelDialogOpen(false);
                }}
                data-qa="subscription-confirm-cancel-button"
              >
                Cancel subscription
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Surface>
  );
}

function UsageBar({ label, value, limit }) {
  const isStorage = typeof label === 'string' && label.toLowerCase().includes('storage');
  const numValue = isStorage
    ? parseStorageToBytes(value)
    : typeof value === 'number'
      ? value
      : parseFloat(value);
  const numLimit = isStorage
    ? parseStorageToBytes(limit)
    : typeof limit === 'number'
      ? limit
      : parseFloat(limit);
  const isUnlimited = typeof limit === 'string' && limit.toLowerCase().includes('unlimited');
  const hasNumericLimit =
    !isUnlimited && !Number.isNaN(numValue) && !Number.isNaN(numLimit) && numLimit > 0;
  const pct = hasNumericLimit
    ? Math.min(100, Math.max(0, Math.round((numValue / numLimit) * 100)))
    : null;

  return (
    <div>
      <div className="flex justify-between type-body-small">
        <span className="text-ink-secondary">{label}</span>
        <span className="text-ink-primary">
          {value} / {limit}
        </span>
      </div>
      {pct !== null && <Progress value={pct} className="mt-1 h-1.5" />}
    </div>
  );
}
