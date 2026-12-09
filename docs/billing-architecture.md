# Yueora Billing & Subscription Architecture

> **Status Summary:**
> - **UI Architecture:** Implemented (`/pricing`, `/checkout`, `/checkout/success`, `/checkout/cancelled`, `/settings/subscription`, `/settings/billing`, unified Shell navigation & `UserAccountMenu`)
> - **Frontend Service Contract:** Implemented (`src/lib/billingService.js`, `src/lib/commercialEntitlements.js`)
> - **Backend Billing API Integration:** Pending (requires server `/api/billing/*` endpoints & webhook consumer)
> - **Stripe Live Payment & Portal Integration:** Pending (requires Stripe Secret Key, Webhook Secret, `VITE_STRIPE_PUBLISHABLE_KEY`, and `VITE_BILLING_API_BASE`)

---

## 1. Domain & Module Separation

Yueora strictly separates commercial responsibilities so no page duplicates another:

| Surface | Route | Responsibility | Out of Scope |
|---|---|---|---|
| **Pricing** | `/pricing` | Compare plans (`Free`, `Plus`, `Pro`), toggle monthly/yearly pricing, start free or proceed to checkout, route existing paid users to Subscription management | Card inputs, invoice lists, direct plan switching checkouts |
| **Checkout** | `/checkout` | Validate selected plan/interval, guard against duplicate active paid subscriptions, explain Stripe Hosted Checkout handoff, initiate server-created Checkout Session | Collecting PAN/CVC client-side, simulating card declines, granting client entitlements |
| **Checkout Confirmation** | `/checkout/success` | Display confirmation after Stripe redirect (`?session_id=...`), or show webhook-pending copy (`Payment received. We're confirming your subscription. This usually takes a moment.`) | Marking a subscription active on client without confirmed server/webhook status |
| **Subscription Settings** | `/settings/subscription` | Current plan identity, normalized lifecycle state (12 states), renewal/trial/cancel dates, plan entitlements & usage quotas (`commercialEntitlements.js`), Customer Portal launch / Pricing links | Card details, payment forms, invoice tables, 3-column Pricing matrix |
| **Billing Settings** | `/settings/billing` | Independent billing email, country/currency overview, read-only Stripe payment method summary, invoice history (`Paid`, `Open`, `Failed`, `Void`, `Uncollectible`), Stripe Customer Portal `[Manage billing]` | Plan comparison matrices, local credit card inputs, client-fabricated receipts |

Legacy `/settings/plan` permanently redirects (`Navigate replace`) to `/settings/subscription`, and `/settings` redirects to `/settings/account`.

---

## 2. Shell & Account Menu Navigation Matrix

| Shell / Component | Primary Role | Subscription / Account Links | Help Entry Points |
|---|---|---|---|
| `UserAccountMenu` (`app` / `public` / `help`) | Shared user identity, plan badge, settings, single subscription CTA, Help submenu, auth action | One `Settings` link (`/settings/account`) + dynamic Subscription CTA from `getSubscriptionAction` (`Upgrade plan` -> `/pricing`, `Manage subscription` -> `/settings/subscription`, `Choose a plan` -> `/pricing`, omitted while `loading`/`unavailable`) | Submenu `Help & Support`: `Help Center` (`/help`, omitted when `context="help"`) + `Contact Support` (global `SupportDialogProvider`) |
| `PublicHeader` / `PublicMobileMenu` | Marketing & public onboarding chrome | Authenticated: `Open Yueora` (`/practice`) + `UserAccountMenu` | Guest (`!isAuthenticated`): `Help Center` (`/help`) in header/mobile menu; authenticated users use `UserAccountMenu` (`Help Center` remains in `PublicFooter`) |
| `AppShell` / `Sidebar` | Authenticated workspace rail + mobile chrome | Sidebar Subscription Card via `getSidebarSubscriptionSummary` (`Explore plans` -> `/pricing`, `Manage subscription` -> `/settings/subscription`, `Choose a plan` -> `/pricing`) | Via `UserAccountMenu` and global `SupportDialogProvider` |
| `HelpCenterShell` | Independent Help Center header/footer | Authenticated/Guest `UserAccountMenu` with `context="help"` (`Help Center` self-link hidden inside submenu) | `HelpCenterHeader` quiet `Back to Yueora`; `HelpCenterFooter` kept minimal (`Yueora Help Center`, `Privacy`, `Terms`) |
| `CheckoutShell` | Distraction-free commercial shell | No Sidebar, Search, Notifications, or UserAccountMenu | Subtle `Help Center` link (`/help`) next to `Terms` and `Privacy` in footer |

---

## 3. Stripe Integration Contract (`src/lib/billingService.js`)

All Stripe interactions traverse `src/lib/billingService.js`, which checks `getBillingCapabilities()` (`VITE_STRIPE_PUBLISHABLE_KEY` + `VITE_BILLING_API_BASE`) and fails closed (`status: 'not_configured'`) whenever backend Stripe configuration is absent:

- `GET /api/billing/overview` -> `{ billingEmail, country, currency, taxStatus, paymentMethod: { brand, last4, expMonth, expYear } | null }`
- `GET /api/billing/subscription` -> normalized subscription payload synced from Stripe webhook state
- `GET /api/billing/invoices` -> `{ invoices: [{ id, number, date, description, amount, status, hostedInvoiceUrl, invoicePdfUrl }] }`
- `POST /api/billing/checkout-session` -> `{ planId, interval, idempotencyKey }` -> `{ url, sessionId }` (Stripe Hosted Checkout redirect URL)
- `POST /api/billing/portal-session` -> `{ returnPath }` -> `{ url }` (short-lived Stripe Customer Portal URL)
- `POST /api/billing/subscription-change` -> `{ planId, interval }` (server-managed upgrade/downgrade on existing Stripe Subscription)

---

## 4. Stripe Webhook Events & Lifecycle Normalization

Backend webhook processing updates persisted subscription records on signature-verified Stripe events:

- `checkout.session.completed` — Links Checkout Session to customer & initial subscription record
- `customer.subscription.created` — Persists initial active or trialing state
- `customer.subscription.updated` — Syncs plan changes, `cancel_at_period_end`, `trial_end`, `past_due`, `paused`, `unpaid`, or `incomplete` transitions
- `customer.subscription.deleted` — Transitions subscription to `canceled` at period termination
- `invoice.paid` — Appends/updates paid invoice record with Stripe `hosted_invoice_url` & `invoice_pdf`
- `invoice.payment_failed` — Updates invoice status (`failed`/`open`) and transitions subscription to `past_due`
- `invoice.finalized` — Exposes finalized open invoice URL before settlement

### Normalized States (`SUBSCRIPTION_STATUSES` in `src/lib/commercialEntitlements.js`)

1. `free`
2. `active`
3. `trialing`
4. `cancel_at_period_end`
5. `past_due`
6. `unpaid`
7. `canceled`
8. `incomplete`
9. `incomplete_expired`
10. `paused`
11. `loading`
12. `unavailable`

Paid entitlements (`hasPaidAccess`) apply exclusively when a verified paid tier (`plus` / `pro`) is in `active`, `trialing`, `cancel_at_period_end`, or `past_due`. During `loading`, `unavailable`, `canceled`, `incomplete`, `incomplete_expired`, `paused`, and `unpaid`, paid upgrades are not unlocked.

---

## 5. Security & Verification Boundaries

1. **Zero Card Collection in Client Code:** Yueora collects zero card numbers, expiry dates, or CVC codes anywhere (`Checkout.jsx`, `BillingSettings.jsx`, `SubscriptionSettings.jsx`).
2. **Zero Client Secret Keys:** Stripe Secret Keys (`sk_*`) and Webhook Secrets (`whsec_*`) never enter client bundles or env (`VITE_*` exposes publishable key only).
3. **Fail-Closed Default:** Unconfigured environments return `{ ok: false, configured: false, status: 'not_configured' }` instead of fabricating charges, Visa cards, or receipts.
4. **No URL-Parameter Entitlement Bypass:** Query params such as `?demo=true` or `?state=declined` cannot unlock subscriptions or mutate state in production; dev preview presets on Settings are strictly gated behind `import.meta.env.DEV`.
5. **Single-Flight Checkout Requests & Safe Return Paths:** Checkout uses per-visit idempotency keys + `submittingRef` deduplication, and `billingService.sanitizeReturnPath` permits internal root-relative paths only.
