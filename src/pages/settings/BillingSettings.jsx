import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  ChevronRight,
  CreditCard,
  Download,
  ExternalLink,
  Loader2,
  MoreHorizontal,
  Receipt,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { InteractiveRow } from '@/components/patterns/InteractiveRow';
import SettingsSection from '@/components/patterns/SettingsSection';
import { AddPaymentMethodDialog } from '@/components/commercial/PlanChangeConfirmationModal';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { intervalLabel } from '@/lib/commercial';
import { normalizeSubscription } from '@/lib/commercialEntitlements';
import { resolveDevSubscriptionPreview } from '@/lib/prototypeBilling';
import {
  getBillingCapabilities,
  getBillingOverview,
  getInvoices,
} from '@/lib/billingService';
import { getCurrentInternalLocation } from '@/lib/commercialNavigation';

function resolveDevBillingFixture() {
  if (!import.meta.env.DEV || typeof window === 'undefined') {
    return null;
  }
  const fixture = new URLSearchParams(window.location.search).get('fixture');
  if (!fixture) return null;

  if (fixture === 'error') {
    return {
      overview: {
        ok: false,
        configured: true,
        status: 'error',
        error: 'Unable to load Stripe billing details. Please try again.',
        data: null,
      },
      invoices: {
        ok: false,
        configured: true,
        status: 'error',
        error: 'Unable to load invoices right now.',
        data: null,
      },
    };
  }

  if (fixture === 'sample') {
    return {
      overview: {
        ok: true,
        configured: true,
        status: 'ok',
        error: null,
        data: {
          billingEmail: 'billing-test@yueora.example',
          country: 'United States',
          currency: 'USD',
          taxStatus: 'No tax ID added',
          paymentMethod: {
            brand: 'Visa',
            last4: '1881',
            expMonth: '09',
            expYear: '2029',
          },
        },
      },
      invoices: {
        ok: true,
        configured: true,
        status: 'ok',
        error: null,
        data: {
          invoices: [
            {
              id: 'in_sample_void',
              number: 'YUE-2026-0043',
              date: 'May 1, 2026',
              description: 'Yueora Pro · Monthly',
              amount: '$6.00',
              status: 'void',
              hostedInvoiceUrl: null,
              invoicePdfUrl: null,
            },
            {
              id: 'in_sample_paid',
              number: 'YUE-2026-0042',
              date: 'Apr 1, 2026',
              description: 'Yueora Plus · Monthly',
              amount: '$3.00',
              status: 'paid',
              hostedInvoiceUrl: null,
              invoicePdfUrl: null,
            },
          ],
        },
      },
    };
  }

  return null;
}

/** @returns {{ label: string, variant: 'default' | 'secondary' | 'destructive' | 'outline' }} */
function invoiceBadgeProps(status) {
  const normalized = typeof status === 'string' ? status.trim().toLowerCase() : '';
  switch (normalized) {
    case 'paid':
      return { label: 'Paid', variant: 'secondary' };
    case 'open':
      return { label: 'Open', variant: 'outline' };
    case 'failed':
      return { label: 'Failed', variant: 'destructive' };
    case 'void':
      return { label: 'Void', variant: 'outline' };
    case 'uncollectible':
      return { label: 'Uncollectible', variant: 'destructive' };
    default:
      return { label: 'Open', variant: 'outline' };
  }
}

export default function BillingSettings() {
  const location = useLocation();
  const returnTo = getCurrentInternalLocation(location);
  const account = usePrototypeStore((s) => s.account);
  const storeSubscription = usePrototypeStore((s) => s.subscription);
  const storePaymentMethods = usePrototypeStore((s) => s.paymentMethods);
  const plans = usePrototypeStore((s) => s.plans);
  const updateBillingProfile = usePrototypeStore((s) => s.updateBillingProfile);
  const addPrototypePaymentMethod = usePrototypeStore((s) => s.addPrototypePaymentMethod);
  const setDefaultPrototypePaymentMethod = usePrototypeStore(
    (s) => s.setDefaultPrototypePaymentMethod
  );
  const removePrototypePaymentMethod = usePrototypeStore((s) => s.removePrototypePaymentMethod);
  const cancelSubscription = usePrototypeStore((s) => s.cancelSubscription);
  const resumeSubscription = usePrototypeStore((s) => s.resumeSubscription);
  const capabilities = getBillingCapabilities();

  const [previewOverridden, setPreviewOverridden] = useState(false);
  const [billingEdited, setBillingEdited] = useState(false);
  const [paymentEdited, setPaymentEdited] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [editBillingOpen, setEditBillingOpen] = useState(false);
  const [addPaymentOpen, setAddPaymentOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [billingDraft, setBillingDraft] = useState({
    email: '',
    name: '',
    line1: '',
    cityStatePostal: '',
    country: '',
  });

  const previewInfo = resolveDevSubscriptionPreview(storeSubscription);
  const activePreview = import.meta.env.DEV && previewInfo.isPreview && !previewOverridden;
  const effectiveSubscription = activePreview ? previewInfo.subscription : storeSubscription;
  const isSubscriptionLoading = activePreview ? previewInfo.isLoading : false;
  const norm = normalizeSubscription(effectiveSubscription, plans, {
    isLoading: isSubscriptionLoading,
  });
  const effectivePlan = norm.planId ? plans[norm.planId] || plans.free : null;
  const isPaidTier = Boolean(norm.planId && norm.planId !== 'free');

  let planSummarySubtitle = 'Subscription status is currently unavailable.';
  if (norm.status === 'cancel_at_period_end') {
    planSummarySubtitle = `Your plan ends on ${norm.cancelAt || 'the end of your billing cycle'}.`;
  } else if (norm.status === 'trialing') {
    planSummarySubtitle = norm.trialEndsAt
      ? `Your trial ends on ${norm.trialEndsAt}.`
      : 'Your trial subscription is currently active.';
  } else if (norm.status === 'active' && isPaidTier) {
    planSummarySubtitle = norm.renewal
      ? `Your plan auto-renews on ${norm.renewal}.`
      : `Active ${intervalLabel(norm.billingInterval).toLowerCase()} subscription.`;
  } else if (norm.status === 'canceled') {
    planSummarySubtitle = 'Your previous paid subscription has ended.';
  } else if (norm.status === 'past_due' || norm.status === 'unpaid') {
    planSummarySubtitle = `Payment attention required to keep ${effectivePlan?.name || 'paid'} features active.`;
  } else if (norm.status === 'free') {
    planSummarySubtitle = 'You are currently on the Free plan.';
  } else if (norm.isAvailable && effectivePlan) {
    planSummarySubtitle = `Current plan status: ${norm.status.replace(/_/g, ' ')}.`;
  }

  const [loading, setLoading] = useState(true);
  const [overviewResult, setOverviewResult] = useState(null);
  const [invoicesResult, setInvoicesResult] = useState(null);

  const loadBillingData = useCallback(async () => {
    setLoading(true);
    const devFixture = resolveDevBillingFixture();
    if (devFixture) {
      setOverviewResult(devFixture.overview);
      setInvoicesResult(devFixture.invoices);
      setLoading(false);
      return;
    }

    try {
      const [overviewRes, invoicesRes] = await Promise.all([
        getBillingOverview(),
        getInvoices(),
      ]);
      setOverviewResult(overviewRes);
      setInvoicesResult(invoicesRes);
    } catch {
      setOverviewResult({
        ok: false,
        configured: capabilities.configured,
        status: 'error',
        error: 'Unable to load billing overview.',
        data: null,
      });
      setInvoicesResult({
        ok: false,
        configured: capabilities.configured,
        status: 'error',
        error: 'Unable to load billing history.',
        data: null,
      });
    } finally {
      setLoading(false);
    }
  }, [capabilities.configured]);

  useEffect(() => {
    loadBillingData();
  }, [loadBillingData]);

  const overviewData = overviewResult?.data || null;
  const fixturePm = overviewData?.paymentMethod || null;
  const invoices = Array.isArray(invoicesResult?.data?.invoices)
    ? invoicesResult.data.invoices
    : [];

  const effectiveBillingEmail =
    (!billingEdited && overviewData?.billingEmail) ||
    account?.billingEmail ||
    account?.email ||
    'you@example.com';
  const effectiveBillingName =
    account?.billingName || account?.displayName || 'Alex Morgan';
  const effectiveBillingAddress = {
    line1: account?.billingAddress?.line1 ?? '350 Fifth Avenue',
    cityStatePostal: account?.billingAddress?.cityStatePostal ?? 'New York, NY 10118',
    country:
      (!billingEdited && overviewData?.country) ||
      account?.billingAddress?.country ||
      'United States',
  };

  const basePaymentMethods = Array.isArray(storePaymentMethods)
    ? storePaymentMethods
    : [
        {
          id: 'pm-sample-mastercard',
          brand: 'Mastercard',
          last4: '7555',
          expMonth: '08',
          expYear: '2028',
          isDefault: true,
        },
      ];

  const displayedPaymentMethods =
    !paymentEdited && fixturePm
      ? [
          {
            id: 'pm-fixture-default',
            brand: fixturePm.brand,
            last4: fixturePm.last4,
            expMonth: fixturePm.expMonth,
            expYear: fixturePm.expYear,
            isDefault: true,
          },
        ]
      : basePaymentMethods;

  const handleOpenEditBilling = () => {
    setBillingDraft({
      email: effectiveBillingEmail,
      name: effectiveBillingName,
      line1: effectiveBillingAddress.line1,
      cityStatePostal: effectiveBillingAddress.cityStatePostal,
      country: effectiveBillingAddress.country,
    });
    setEditBillingOpen(true);
  };

  const handleSaveBillingInfo = (e) => {
    e.preventDefault();
    updateBillingProfile({
      billingEmail: billingDraft.email,
      billingName: billingDraft.name,
      billingAddress: {
        line1: billingDraft.line1,
        cityStatePostal: billingDraft.cityStatePostal,
        country: billingDraft.country,
      },
    });
    setBillingEdited(true);
    setEditBillingOpen(false);
  };

  const handleAddPaymentMethodContinue = () => {
    addPrototypePaymentMethod();
    setPaymentEdited(true);
    setAddPaymentOpen(false);
  };

  return (
    <>
      <Surface asChild divided border="none" tone="panel" radius="none">
        <div data-qa="billing-settings-page">
          {/* 0. Plan Upgrade Header */}
          <SettingsSection
            title="Billing"
            desc="View your subscription and payment details."
          >
            <div
              className="flex flex-wrap items-center justify-between gap-4"
              data-qa="billing-plan-summary"
            >
              <div className="min-w-0 space-y-1">
                {isSubscriptionLoading ? (
                  <div className="flex items-center gap-2 type-body-small text-ink-secondary">
                    <Loader2 className="icon-xs animate-spin text-brand" />
                    <span>Loading subscription…</span>
                  </div>
                ) : (
                  <>
                    <p className="type-panel-title text-ink-primary" data-qa="billing-plan-name">
                      {effectivePlan ? `Yueora ${effectivePlan.name}` : 'Subscription unavailable'}
                    </p>
                    <p className="type-body-small text-ink-secondary" data-qa="billing-plan-renewal">
                      {planSummarySubtitle}
                    </p>
                  </>
                )}
              </div>

              <Button intent="subtle" size="sm" asChild>
                <Link to="/plans" state={{ returnTo }} data-qa="billing-upgrade-plan-button">
                  <Sparkles />
                  <span>Upgrade plan</span>
                </Link>
              </Button>
            </div>
          </SettingsSection>

          {/* 1. Billing History / Invoices */}
          <SettingsSection
            title="Billing history"
            desc="Invoices, receipts, and past transaction records."
          >
            <div data-qa="billing-invoices-section">
              {loading ? (
                <Surface padding="md" tone="canvas">
                  <div className="flex items-center gap-2 type-body-small text-ink-secondary">
                    <Loader2 className="icon-xs animate-spin text-ink-tertiary" />
                    <span>Loading invoices…</span>
                  </div>
                </Surface>
              ) : invoicesResult?.status === 'error' ? (
                <Notice tone="danger" padding="sm" data-qa="billing-invoices-error">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="type-body-small">{invoicesResult.error}</span>
                    <Button intent="secondary" size="sm" onClick={loadBillingData}>
                      Retry
                    </Button>
                  </div>
                </Notice>
              ) : invoices.length === 0 ? (
                <Surface divided padding="none" border="none" tone="panel" radius="none" data-qa="billing-invoices-empty">
                  <div className="flex items-center gap-3 py-3">
                    <Receipt className="icon-sm text-ink-tertiary shrink-0" />
                    <div>
                      <p className="type-body-small font-medium text-ink-primary">
                        No billing activity yet.
                      </p>
                      <p className="type-metadata text-ink-secondary">
                        Completed invoices and receipts will appear here once billing is active.
                      </p>
                    </div>
                  </div>
                </Surface>
              ) : (
                <Surface divided padding="none" border="none" tone="panel" radius="none" data-qa="billing-invoices-list">
                  {invoices.map((inv) => {
                    const statusBadge = invoiceBadgeProps(inv.status);
                    const isPaid = String(inv.status || '').trim().toLowerCase() === 'paid';
                    return (
                      <InteractiveRow
                        key={inv.id}
                        className="grid grid-cols-1 gap-2 py-3 type-body-small sm:grid-cols-12 sm:items-center sm:gap-3"
                        data-qa="billing-invoice-row"
                      >
                        <div className="min-w-0 sm:col-span-4">
                          <span className="font-medium text-ink-primary truncate block">
                            {inv.description}
                          </span>
                        </div>

                        <div className="text-ink-secondary sm:col-span-2">
                          {inv.date}
                        </div>

                        <div className="sm:col-span-2">
                          <Badge variant={statusBadge.variant}>
                            {statusBadge.label}
                          </Badge>
                        </div>

                        <div className="text-ink-primary sm:col-span-2">
                          {inv.amount}
                        </div>

                        <div className="flex items-center justify-end gap-2 sm:col-span-2">
                          {inv.invoicePdfUrl ? (
                            <Button intent="subtle" size="xs" asChild>
                              <a
                                href={inv.invoicePdfUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <Download />
                                <span>Receipt</span>
                              </a>
                            </Button>
                          ) : inv.hostedInvoiceUrl ? (
                            <Button intent="subtle" size="xs" asChild>
                              <a
                                href={inv.hostedInvoiceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <ExternalLink />
                                <span>View invoice</span>
                              </a>
                            </Button>
                          ) : isPaid ? (
                            <Button
                              type="button"
                              intent="subtle"
                              size="xs"
                              onClick={() => setSelectedInvoice(inv)}
                              data-qa={`billing-invoice-receipt-${inv.id}`}
                            >
                              View receipt
                            </Button>
                          ) : null}

                          <IconButton
                            icon={ChevronRight}
                            label={`View details for ${inv.description} (${inv.date})`}
                            tone="quiet"
                            size="xs"
                            onClick={() => setSelectedInvoice(inv)}
                            data-qa={`billing-invoice-open-${inv.id}`}
                          />
                        </div>
                      </InteractiveRow>
                    );
                  })}
                </Surface>
              )}
            </div>
          </SettingsSection>

          {/* 2. Billing Information */}
          <SettingsSection
            title="Billing information"
            desc="Contact email, billing name, and address used for invoices and receipts."
            action={
              <Button
                type="button"
                intent="subtle"
                size="sm"
                onClick={handleOpenEditBilling}
                data-qa="billing-info-edit-button"
              >
                Edit
              </Button>
            }
          >
            <div className="space-y-4" data-qa="billing-overview-section">
              {!loading && overviewResult?.status === 'error' && (
                <Notice tone="danger" padding="sm" data-qa="billing-overview-error">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 icon-xs shrink-0" />
                      <span className="type-body-small">{overviewResult.error}</span>
                    </div>
                    <Button intent="secondary" size="sm" onClick={loadBillingData}>
                      Retry
                    </Button>
                  </div>
                </Notice>
              )}

              <Surface divided border="none" tone="panel" radius="none" padding="none">
                <div className="py-3 space-y-0.5" data-qa="billing-info-email">
                  <p className="type-body-small font-medium text-ink-primary">Billing email</p>
                  <p className="type-body-small text-ink-secondary">{effectiveBillingEmail}</p>
                </div>

                <div className="py-3 space-y-0.5" data-qa="billing-info-name">
                  <p className="type-body-small font-medium text-ink-primary">Name</p>
                  <p className="type-body-small text-ink-secondary">{effectiveBillingName}</p>
                </div>

                <div className="py-3 space-y-0.5" data-qa="billing-info-address">
                  <p className="type-body-small font-medium text-ink-primary">Billing address</p>
                  <div className="type-body-small text-ink-secondary space-y-0.5">
                    {effectiveBillingAddress.line1 && <p>{effectiveBillingAddress.line1}</p>}
                    {effectiveBillingAddress.cityStatePostal && (
                      <p>{effectiveBillingAddress.cityStatePostal}</p>
                    )}
                    {effectiveBillingAddress.country && <p>{effectiveBillingAddress.country}</p>}
                    {!effectiveBillingAddress.line1 &&
                      !effectiveBillingAddress.cityStatePostal &&
                      !effectiveBillingAddress.country && <p>Not configured</p>}
                  </div>
                </div>
              </Surface>
            </div>
          </SettingsSection>

          {/* 3. Payment Methods */}
          <SettingsSection
            title="Payment methods"
            desc="Manage your saved payment methods for upcoming renewals."
            action={
              <Button
                type="button"
                intent="subtle"
                size="sm"
                onClick={() => setAddPaymentOpen(true)}
                data-qa="billing-add-payment-method-button"
              >
                Add payment method
              </Button>
            }
          >
            <div data-qa="billing-payment-method-section">
              {loading ? (
                <Surface padding="md" tone="canvas">
                  <div className="flex items-center gap-2 type-body-small text-ink-secondary">
                    <Loader2 className="icon-xs animate-spin text-ink-tertiary" />
                    <span>Checking payment methods…</span>
                  </div>
                </Surface>
              ) : displayedPaymentMethods.length === 0 ? (
                <Surface padding="md" tone="canvas" data-qa="billing-no-payment-method">
                  <div className="flex items-center gap-3">
                    <Surface tone="panel" radius="control" padding="sm">
                      <CreditCard className="icon-sm text-ink-tertiary" />
                    </Surface>
                    <div>
                      <p className="type-body-small font-medium text-ink-primary">
                        No payment method on file
                      </p>
                      <p className="type-metadata text-ink-secondary">
                        Add a payment method to manage your default billing card.
                      </p>
                    </div>
                  </div>
                </Surface>
              ) : (
                <Surface divided border="none" tone="panel" radius="none" padding="none">
                  {displayedPaymentMethods.map((pm) => (
                    <div
                      key={pm.id}
                      className="flex items-center justify-between gap-3 py-3"
                      data-qa="billing-payment-method-row"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CreditCard className="icon-sm text-ink-primary shrink-0" />
                        <div className="min-w-0">
                          <p className="type-body-small font-medium text-ink-primary truncate">
                            {pm.brand}
                          </p>
                          <p className="type-metadata text-ink-secondary truncate">
                            {'•••• '}
                            {pm.last4}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {pm.isDefault && (
                          <Badge variant="secondary" data-qa="billing-pm-default-badge">
                            Default
                          </Badge>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <IconButton
                              icon={MoreHorizontal}
                              label={`Actions for ${pm.brand} ending in ${pm.last4}`}
                              tone="quiet"
                              size="sm"
                              data-qa={`billing-pm-menu-${pm.id}`}
                            />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {!pm.isDefault && (
                              <DropdownMenuItem
                                onClick={() => {
                                  setDefaultPrototypePaymentMethod(pm.id);
                                  setPaymentEdited(true);
                                }}
                                data-qa={`billing-pm-set-default-${pm.id}`}
                              >
                                Set as default
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                              onClick={() => {
                                removePrototypePaymentMethod(pm.id);
                                setPaymentEdited(true);
                              }}
                              data-qa={`billing-pm-remove-${pm.id}`}
                            >
                              Remove
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  ))}
                </Surface>
              )}
            </div>
          </SettingsSection>

        {norm.status === 'cancel_at_period_end' && (
          <SettingsSection
            title="Cancellation scheduled"
            desc={`Your ${effectivePlan?.name || 'paid'} features remain active until ${norm.cancelAt || 'the end of your billing cycle'}.`}
            action={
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
                data-qa="billing-resume-subscription-button"
              >
                Resume subscription
              </Button>
            }
          />
        )}

        {(norm.status === 'active' || norm.status === 'trialing') && isPaidTier && (
          <SettingsSection
            title="Cancel subscription"
            desc="You'll retain full access to your plan features until the end of your billing cycle."
            action={
              <Button
                type="button"
                intent="danger"
                size="sm"
                onClick={() => setCancelDialogOpen(true)}
                data-qa="billing-cancel-subscription-button"
              >
                Cancel subscription
              </Button>
            }
          />
        )}
      </div>
    </Surface>

    <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
      <DialogContent className="max-w-md" data-qa="billing-cancel-dialog">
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
            data-qa="billing-keep-button"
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
            data-qa="billing-confirm-cancel-button"
          >
            Cancel subscription
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog open={editBillingOpen} onOpenChange={setEditBillingOpen}>
      <DialogContent className="max-w-lg" data-qa="billing-info-dialog">
        <DialogHeader>
          <DialogTitle>Edit billing information</DialogTitle>
          <DialogDescription>
            Update the billing contact email, name, and address used on invoices and receipts.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSaveBillingInfo} className="space-y-4">
          <Field label="Billing email" htmlFor="billing-edit-email" required>
            <Input
              id="billing-edit-email"
              type="email"
              required
              value={billingDraft.email}
              onChange={(e) => setBillingDraft((d) => ({ ...d, email: e.target.value }))}
              placeholder="billing@example.com"
              data-qa="billing-edit-email-input"
            />
          </Field>
          <Field label="Name" htmlFor="billing-edit-name" required>
            <Input
              id="billing-edit-name"
              type="text"
              required
              value={billingDraft.name}
              onChange={(e) => setBillingDraft((d) => ({ ...d, name: e.target.value }))}
              placeholder="Full name"
              data-qa="billing-edit-name-input"
            />
          </Field>
          <Field label="Address" htmlFor="billing-edit-line1">
            <Input
              id="billing-edit-line1"
              type="text"
              value={billingDraft.line1}
              onChange={(e) => setBillingDraft((d) => ({ ...d, line1: e.target.value }))}
              placeholder="Street address"
              data-qa="billing-edit-line1-input"
            />
          </Field>
          <Field label="City, state, postal code" htmlFor="billing-edit-city">
            <Input
              id="billing-edit-city"
              type="text"
              value={billingDraft.cityStatePostal}
              onChange={(e) =>
                setBillingDraft((d) => ({ ...d, cityStatePostal: e.target.value }))
              }
              placeholder="City, state, postal code"
              data-qa="billing-edit-city-input"
            />
          </Field>
          <Field label="Country or region" htmlFor="billing-edit-country">
            <Input
              id="billing-edit-country"
              type="text"
              value={billingDraft.country}
              onChange={(e) => setBillingDraft((d) => ({ ...d, country: e.target.value }))}
              placeholder="Country or region"
              data-qa="billing-edit-country-input"
            />
          </Field>
          <DialogFooter>
            <Button
              type="button"
              intent="secondary"
              size="md"
              onClick={() => setEditBillingOpen(false)}
              data-qa="billing-edit-cancel-button"
            >
              Cancel
            </Button>
            <Button type="submit" intent="primary" size="md" data-qa="billing-edit-save-button">
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <AddPaymentMethodDialog
      open={addPaymentOpen}
      onOpenChange={setAddPaymentOpen}
      onContinue={handleAddPaymentMethodContinue}
      billingProfile={{
        name: effectiveBillingName,
        country: effectiveBillingAddress.country,
        addressLine: effectiveBillingAddress.line1,
      }}
      dialogDataQa="billing-add-pm-dialog"
      walletsDataQa="billing-add-pm-wallets"
      formDataQa="billing-add-pm-form"
      continueDataQa="billing-add-pm-continue"
      inputIdPrefix="billing-pm-preview"
    />

    <Dialog
      open={Boolean(selectedInvoice)}
      onOpenChange={(open) => {
        if (!open) setSelectedInvoice(null);
      }}
    >
      <DialogContent className="max-w-md" data-qa="billing-invoice-dialog">
        {selectedInvoice && (
          <>
            <DialogHeader>
              <DialogTitle>Invoice details</DialogTitle>
              <DialogDescription>
                {selectedInvoice.number || selectedInvoice.id} · {selectedInvoice.date}
              </DialogDescription>
            </DialogHeader>
            <Surface divided border="none" tone="panel" radius="none" padding="none">
              <div className="flex items-center justify-between gap-4 py-3 type-body-small">
                <span className="text-ink-secondary">Plan</span>
                <span className="font-medium text-ink-primary">
                  {selectedInvoice.description}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 py-3 type-body-small">
                <span className="text-ink-secondary">Status</span>
                <Badge variant={invoiceBadgeProps(selectedInvoice.status).variant}>
                  {invoiceBadgeProps(selectedInvoice.status).label}
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-4 py-3 type-body-small">
                <span className="text-ink-secondary">Amount</span>
                <span className="font-medium text-ink-primary">{selectedInvoice.amount}</span>
              </div>
              <div className="flex items-center justify-between gap-4 py-3 type-body-small">
                <span className="text-ink-secondary">Billing email</span>
                <span className="text-ink-primary">{effectiveBillingEmail}</span>
              </div>
            </Surface>
            <DialogFooter>
              {selectedInvoice.hostedInvoiceUrl && (
                <Button intent="secondary" size="md" asChild>
                  <a
                    href={selectedInvoice.hostedInvoiceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink />
                    <span>View invoice</span>
                  </a>
                </Button>
              )}
              {selectedInvoice.invoicePdfUrl && (
                <Button intent="secondary" size="md" asChild>
                  <a
                    href={selectedInvoice.invoicePdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download />
                    <span>Download PDF</span>
                  </a>
                </Button>
              )}
              <Button
                type="button"
                intent="primary"
                size="md"
                onClick={() => setSelectedInvoice(null)}
                data-qa="billing-invoice-dialog-close"
              >
                Done
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
    </>
  );
}
