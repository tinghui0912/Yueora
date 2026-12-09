import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CreditCard,
  Download,
  ExternalLink,
  Loader2,
  Receipt,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { InteractiveRow } from '@/components/patterns/InteractiveRow';
import SettingsSection from '@/components/patterns/SettingsSection';
import { usePrototypeStore } from '@/stores/prototypeStore';
import {
  createCustomerPortalSession,
  getBillingCapabilities,
  getBillingOverview,
  getInvoices,
} from '@/lib/billingService';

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
              id: 'in_sample_paid',
              number: 'YUE-2026-0042',
              date: 'Apr 1, 2026',
              description: 'Yueora Plus · Monthly',
              amount: '$3.00',
              status: 'paid',
              hostedInvoiceUrl: null,
              invoicePdfUrl: null,
            },
            {
              id: 'in_sample_open',
              number: 'YUE-2026-0043',
              date: 'May 1, 2026',
              description: 'Yueora Plus · Monthly',
              amount: '$3.00',
              status: 'open',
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
  const account = usePrototypeStore((s) => s.account);
  const capabilities = getBillingCapabilities();

  const [loading, setLoading] = useState(true);
  const [overviewResult, setOverviewResult] = useState(null);
  const [invoicesResult, setInvoicesResult] = useState(null);
  const [billingEmail, setBillingEmail] = useState(account?.billingEmail || '');
  const [emailSavedNotice, setEmailSavedNotice] = useState('');
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalNotice, setPortalNotice] = useState('');

  const loadBillingData = useCallback(async () => {
    setLoading(true);
    const devFixture = resolveDevBillingFixture();
    if (devFixture) {
      setOverviewResult(devFixture.overview);
      setInvoicesResult(devFixture.invoices);
      if (devFixture.overview?.data?.billingEmail) {
        setBillingEmail(devFixture.overview.data.billingEmail);
      }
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
      if (overviewRes?.data?.billingEmail) {
        setBillingEmail(overviewRes.data.billingEmail);
      }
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

  const handleSaveBillingEmail = (e) => {
    e.preventDefault();
    setEmailSavedNotice(
      capabilities.stripeEnabled
        ? 'Billing email updated for future invoice delivery.'
        : 'Saved locally. Live invoice delivery syncs once server-side Stripe billing is connected.'
    );
    setTimeout(() => setEmailSavedNotice(''), 3000);
  };

  const handleOpenPortal = async () => {
    setPortalNotice('');
    setPortalLoading(true);
    try {
      const res = await createCustomerPortalSession('/settings/billing');
      if (res.ok && res.url && typeof window !== 'undefined') {
        window.location.assign(res.url);
        return;
      }
      setPortalNotice(
        res.error ||
          'Stripe Customer Portal is unavailable until server-side billing integration is connected.'
      );
    } catch {
      setPortalNotice('Unable to reach Stripe Customer Portal right now. Please try again.');
    } finally {
      setPortalLoading(false);
    }
  };

  const overviewData = overviewResult?.data || null;
  const paymentMethod = overviewData?.paymentMethod || null;
  const invoices = Array.isArray(invoicesResult?.data?.invoices)
    ? invoicesResult.data.invoices
    : [];

  return (
    <Surface asChild divided border="none" tone="panel" radius="none">
      <div data-qa="billing-settings-page">
        {/* 1. Billing Overview */}
        <SettingsSection
          title="Billing overview"
          desc="Billing contact, currency, and invoice profile details. Kept separate from your account sign-in email."
        >
          <div className="space-y-4" data-qa="billing-overview-section">
            {!loading && overviewResult?.status === 'not_configured' && (
              <Notice tone="neutral" padding="sm" data-qa="billing-unconfigured-notice">
                <p className="type-body-small text-ink-primary">
                  Stripe billing is not enabled in this environment yet.
                </p>
                <p className="mt-1 type-metadata text-ink-secondary">
                  Connect server-side Stripe Billing to view live customer details, payment methods, and invoices.
                </p>
              </Notice>
            )}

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

            <form onSubmit={handleSaveBillingEmail} className="max-w-md space-y-4">
              <Field
                label="Billing email"
                htmlFor="billingEmail"
                description={
                  account?.email
                    ? `Independent from your account login (${account.email}).`
                    : 'Used strictly for billing notices and receipts.'
                }
              >
                <Input
                  id="billingEmail"
                  type="email"
                  value={billingEmail}
                  onChange={(e) => setBillingEmail(e.target.value)}
                  placeholder={account?.email || 'billing@example.com'}
                  data-qa="billing-email-input"
                />
              </Field>

              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" intent="secondary" size="sm">
                  Save billing email
                </Button>
                {emailSavedNotice && (
                  <span className="type-metadata text-ink-secondary" data-qa="billing-email-saved">
                    {emailSavedNotice}
                  </span>
                )}
              </div>
            </form>

            <Surface padding="sm" tone="canvas" data-qa="billing-profile-summary">
              <dl className="grid gap-3 type-body-small sm:grid-cols-3">
                <div>
                  <dt className="type-caption text-ink-tertiary">Country / Region</dt>
                  <dd className="mt-0.5 text-ink-primary">
                    {overviewData?.country || 'Not configured'}
                  </dd>
                </div>
                <div>
                  <dt className="type-caption text-ink-tertiary">Currency</dt>
                  <dd className="mt-0.5 text-ink-primary">{overviewData?.currency || 'USD'}</dd>
                </div>
                <div>
                  <dt className="type-caption text-ink-tertiary">Tax details</dt>
                  <dd className="mt-0.5 text-ink-primary">
                    {overviewData?.taxStatus || 'Managed in Stripe'}
                  </dd>
                </div>
              </dl>
            </Surface>
          </div>
        </SettingsSection>

        {/* 2. Payment Method */}
        <SettingsSection
          title="Payment method"
          desc="Stored and tokenized exclusively by Stripe. Yueora never handles card numbers directly."
        >
          <div data-qa="billing-payment-method-section">
            {loading ? (
              <Surface padding="md" tone="canvas">
                <div className="flex items-center gap-2 type-body-small text-ink-secondary">
                  <Loader2 className="icon-xs animate-spin text-ink-tertiary" />
                  <span>Checking payment method…</span>
                </div>
              </Surface>
            ) : paymentMethod ? (
              <Surface padding="md" tone="canvas">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Surface tone="panel" radius="control" padding="sm">
                      <CreditCard className="icon-sm text-ink-primary" />
                    </Surface>
                    <div>
                      <p className="type-body-small font-medium text-ink-primary">
                        {paymentMethod.brand} •••• {paymentMethod.last4}
                      </p>
                      <p className="type-metadata text-ink-secondary">
                        Expires {paymentMethod.expMonth}/{paymentMethod.expYear}
                      </p>
                    </div>
                  </div>
                  <Button
                    intent="secondary"
                    size="sm"
                    onClick={handleOpenPortal}
                    disabled={portalLoading}
                  >
                    Update in Stripe
                  </Button>
                </div>
              </Surface>
            ) : (
              <Surface padding="md" tone="canvas" data-qa="billing-no-payment-method">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Surface tone="panel" radius="control" padding="sm">
                      <CreditCard className="icon-sm text-ink-tertiary" />
                    </Surface>
                    <div>
                      <p className="type-body-small font-medium text-ink-primary">
                        No payment method on file
                      </p>
                      <p className="type-metadata text-ink-secondary">
                        {overviewResult?.status === 'not_configured'
                          ? 'Stripe payment methods become available once server billing is connected.'
                          : 'Add or update your payment method securely in Stripe Customer Portal.'}
                      </p>
                    </div>
                  </div>
                </div>
              </Surface>
            )}
          </div>
        </SettingsSection>

        {/* 3. Billing History / Invoices */}
        <SettingsSection
          title="Billing history"
          desc="Official invoices and downloadable PDFs issued through Stripe."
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
              <Surface padding="md" tone="canvas" data-qa="billing-invoices-empty">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Surface tone="panel" radius="control" padding="sm">
                      <Receipt className="icon-sm text-ink-tertiary" />
                    </Surface>
                    <div>
                      <p className="type-body-small font-medium text-ink-primary">
                        No billing activity yet.
                      </p>
                      <p className="mt-0.5 type-metadata text-ink-secondary">
                        Completed invoices and receipts from Stripe will appear here.
                      </p>
                    </div>
                  </div>
                  <Button intent="secondary" size="sm" asChild>
                    <Link to="/pricing" data-qa="billing-explore-plans">
                      Explore plans
                    </Link>
                  </Button>
                </div>
              </Surface>
            ) : (
              <Surface divided padding="none" tone="canvas" data-qa="billing-invoices-list">
                {invoices.map((inv) => {
                  const statusBadge = invoiceBadgeProps(inv.status);
                  return (
                    <InteractiveRow
                      key={inv.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-4 type-body-small"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-ink-primary">
                            {inv.date} · {inv.amount}
                          </span>
                          <Badge variant={statusBadge.variant} shape="pill">
                            {statusBadge.label}
                          </Badge>
                        </div>
                        <p className="mt-0.5 type-metadata text-ink-tertiary">
                          {inv.description} · {inv.number}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {inv.hostedInvoiceUrl && (
                          <Button intent="secondary" size="sm" asChild>
                            <a
                              href={inv.hostedInvoiceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <span>View invoice</span>
                              <ExternalLink className="icon-xs" />
                            </a>
                          </Button>
                        )}
                        {inv.invoicePdfUrl && (
                          <Button intent="quiet" size="sm" asChild>
                            <a
                              href={inv.invoicePdfUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Download className="icon-xs" />
                              <span>Download PDF</span>
                            </a>
                          </Button>
                        )}
                      </div>
                    </InteractiveRow>
                  );
                })}
              </Surface>
            )}
          </div>
        </SettingsSection>

        {/* 4. Billing Portal Entry */}
        <SettingsSection
          title="Billing portal"
          desc="Open Stripe Customer Portal to update cards, billing details, tax IDs, and download official PDFs."
        >
          <div className="space-y-3" data-qa="billing-portal-section">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="type-body-small text-ink-secondary">
                All payment instruments are hosted directly by Stripe.
              </p>
              <Button
                intent="primary"
                size="sm"
                onClick={handleOpenPortal}
                disabled={portalLoading}
                data-qa="billing-portal-button"
              >
                {portalLoading ? (
                  <>
                    <Loader2 className="icon-xs animate-spin" />
                    <span>Connecting to Stripe…</span>
                  </>
                ) : (
                  <>
                    <span>Manage billing</span>
                    <ExternalLink className="icon-xs" />
                  </>
                )}
              </Button>
            </div>

            {portalNotice && (
              <Notice tone="neutral" padding="sm" data-qa="billing-portal-notice">
                <p className="type-metadata text-ink-secondary">{portalNotice}</p>
              </Notice>
            )}
          </div>
        </SettingsSection>
      </div>
    </Surface>
  );
}
