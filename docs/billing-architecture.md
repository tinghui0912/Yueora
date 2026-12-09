# Yueora Billing & Subscription Architecture

> **Status Summary:**
> - **UI Architecture:** Implemented (`/plans`, `/pricing`, `/checkout`, `/checkout/success`, `/checkout/cancelled`, `/settings/subscription`, `/settings/billing`, unified Shell navigation & `UserAccountMenu`)
> - **Frontend Service Contract:** Implemented (`src/lib/billingService.js`, `src/lib/commercial.js` shared Plan Catalog, `src/lib/commercialEntitlements.js`)
> - **Backend Billing API Integration:** Pending (requires server `/api/billing/*` endpoints & webhook consumer)
> - **Stripe Live Payment & Portal Integration:** Pending (requires Stripe Secret Key, Webhook Secret, `VITE_STRIPE_PUBLISHABLE_KEY`, and `VITE_BILLING_API_BASE`)

---

## 1. Domain & Module Separation

Yueora strictly separates commercial responsibilities across dedicated surfaces:

| Surface | Route | Shell | Responsibility | Out of Scope |
|---|---|---|---|---|
| **Public Pricing** | `/pricing` | `PublicShell` | Marketing overview, Monthly/Yearly pricing, shared Plan Catalog comparison, Pricing FAQ | Card collection, invoices, direct Checkout bypass for logged-in users |
| **In-app Plans** | `/plans` | `AppShell` | Authenticated Current Plan Summary, usage limits, dynamic Upgrade / Switch / Downgrade selection, Plan Change Confirmation & quote review | Card PAN/CVC entry, invoice PDFs |
| **Checkout** | `/checkout` | `CheckoutShell` | Validate selected plan/interval, guard against duplicate active paid subscriptions, explain Stripe Hosted Checkout handoff, initiate Checkout Session | Collecting cards client-side, simulating card declines, client entitlements |
| **Checkout Confirmation** | `/checkout/success` | `CheckoutShell` | Display confirmation after Stripe redirect (`?session_id=...`), or honest webhook-pending status (`Payment received. We're confirming your subscription. This usually takes a moment.`) | Marking subscriptions active client-side without server confirmation |
| **Subscription Settings** | `/settings/subscription` | `AppShell` (`Settings`) | Current plan summary, normalized lifecycle state (12 states), entitlements & usage quotas, Customer Portal link, and direct CTA entries (`Explore plans` / `Change plan` / `Choose a plan`) routing into `/plans` | Full 3-column plan comparison matrix, card inputs, invoice tables |
| **Billing Settings** | `/settings/billing` | `AppShell` (`Settings`) | Independent billing email, country/currency overview, read-only Stripe payment method summary, invoice history (`Paid`, `Open`, `Failed`, `Void`, `Uncollectible`), Customer Portal `[Manage billing]` | Plan comparison grids, plan upgrade/downgrade picking, fabricated Visa/invoices |

Settings navigation includes 7 sections: `Account`, `Security`, `Preferences`, `Notifications`, `Subscription`, `Billing`, `Data & privacy`. Legacy `/settings/plan` redirects (`Navigate replace`) directly to `/plans`.

---

## 2. Shell & Account Menu Navigation Matrix

| Shell / Component | Commercial Entry Points | Support & Help Entry Points |
|---|---|---|
| `UserAccountMenu` (`app` / `public` / `help`) | Optional `Upgrade plan` (Free/Plus) / `Choose a plan` (expired/canceled) routing to `/plans` (omitted on Pro) + `Settings` (`/settings/account`); sidebar footer trigger shows email under display name | Submenu `Help & Support`: `Help Center` (`/help`, omitted when `context="help"`), `Contact Support` (`/support/new`), `My support requests` (`/support/requests`), `Send Feedback` (`/feedback`) |
| `AppShell` / `Sidebar` | Sidebar Subscription Area routes to `/plans` (`Explore plans`, `View plan`, `Choose a plan`) | Via `UserAccountMenu` |
| `PublicHeader` / `PublicMobileMenu` | Guests: `Get started` / `Log in`; Signed-in: `Open Yueora` + `UserAccountMenu` | Guests: `Help Center` (`/help`); Signed-in: via `UserAccountMenu` |
| `HelpCenterShell` | Authenticated `UserAccountMenu` (`context="help"`); Guests: `Sign in` + `Contact Support` | `HelpCenterHeader` (`Search Help` on articles, `Back to Yueora`), `HelpCenterFooter` (`Send Feedback`, `Privacy`, `Terms`) |
| `CheckoutShell` | Header: `Back to plans` (`/plans`) | Footer: `Help Center` (`/help`), `Contact Support` (`/support/new`), `Terms`, `Privacy` |

---

## 3. Stripe Integration Contract (`src/lib/billingService.js`)

All Stripe requests use `src/lib/billingService.js`, failing closed (`status: 'not_configured'`) whenever `VITE_STRIPE_PUBLISHABLE_KEY` / `VITE_BILLING_API_BASE` are absent:

- `GET /api/billing/overview` -> `{ billingEmail, country, currency, taxStatus, paymentMethod }`
- `GET /api/billing/subscription` -> webhook-synced subscription status
- `GET /api/billing/invoices` -> `{ invoices: [...] }`
- `POST /api/billing/plan-change-quote` -> `{ planId, interval }` -> `{ immediateCharge, applicableTaxes, effectiveTiming }`
- `POST /api/billing/checkout-session` -> `{ planId, interval, idempotencyKey }` -> `{ url, sessionId }`
- `POST /api/billing/portal-session` -> `{ returnPath }` -> `{ url }`
- `POST /api/billing/subscription-change` -> `{ planId, interval }`

---

## 4. Stripe Webhook Events & 12-State Normalization

Required webhook handlers: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `invoice.finalized`.

Normalized statuses (`SUBSCRIPTION_STATUSES` in `src/lib/commercialEntitlements.js`):
`free`, `active`, `trialing`, `cancel_at_period_end`, `past_due`, `unpaid`, `canceled`, `incomplete`, `incomplete_expired`, `paused`, `loading`, `unavailable`.

---

## 5. Security Boundaries

1. **Zero Client Card Collection:** No PAN, expiration, or CVC inputs anywhere in React pages.
2. **Zero Client Secret Keys:** Stripe Secret Keys and Webhook Secrets stay strictly on server.
3. **Fail-Closed Default:** Unconfigured calls return `{ ok: false, configured: false, status: 'not_configured' }` without fabricating charges, Visa cards, quotes, or receipts.
4. **No URL Entitlement Bypass:** Production rejects `?demo=true` / query-string privilege spoofing; dev preview fixtures (`?state=`, `?fixture=`) are strictly gated behind `import.meta.env.DEV`.
