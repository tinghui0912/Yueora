# Yueora Billing & Subscription Architecture

> **Status Summary:**
> - **UI Architecture:** Implemented (`/plans`, `/pricing`, `/payment`, `/payment/success`, `/payment/cancelled`, `/settings/subscription`, `/settings/billing`, unified Shell navigation & `UserAccountMenu`)
> - **Local Prototype Subscription Simulation:** Implemented (`src/lib/prototypeBilling.js`, `src/stores/prototypeStore.js`, `src/components/commercial/PlanChangeConfirmationModal.jsx`)
> - **Backend Billing API Integration:** Pending (requires server `/api/billing/*` endpoints & webhook consumer)
> - **Stripe Live Payment Integration:** Pending (requires Stripe Secret Key, `VITE_STRIPE_PUBLISHABLE_KEY`, and `VITE_BILLING_API_BASE`)
> - **Stripe Webhook Synchronization:** Pending (server webhook verification & authoritative subscription sync)

---

## 1. Hybrid Checkout & Domain Separation

Yueora combines **Flow A (Dedicated Prototype Checkout)** for first-time paid acquisitions and **Flow B (In-App Plan Change Confirmation Modal)** for existing subscribers inside `/plans`, while preserving every Shell boundary:

| Surface | Route | Shell | Responsibility | Prototype Boundaries |
|---|---|---|---|---|
| **Public Pricing** | `/pricing` | `PublicShell` | Marketing overview, Monthly/Yearly pricing, shared Plan Catalog comparison, Pricing FAQ | Signed-in selections route through `/plans?plan=...&interval=...` rather than bypassing in-app confirmation |
| **In-app Plans (Flow B & Selection)** | `/plans` | `CommercialFlowShell` (`mode="selection"`) | Dedicated full-screen plan selection experience (no Sidebar, Mobile Header, Footer, Current subscription summary, or top pending-change banner; single top-right Close action returning to safe `location.state.returnTo` or `/practice`), 3-tier comparison cards, `PlanChangeConfirmationModal` for existing subscribers | All upgrade proration/totals explicitly labeled `Illustrative estimate` (`prototypeBilling.js`); sample `Mastercard •••• 4242` only |
| **Prototype Checkout (Flow A)** | `/payment` (`/checkout` redirects here) | `CommercialFlowShell` (`mode="checkout"`) | Yueora Logo + `Back to plans` header (preserving `returnTo`), Contact info preview, Billing region preview, disabled visual-only card placeholders, `OrderSummary`, `"Complete demo purchase"` & `"Cancel"`, concise footer | Zero live Stripe API calls, zero real card PAN/CVC storage, explicitly labeled `Prototype checkout. Demo only — no real payment will be processed.` |
| **Checkout Confirmation** | `/payment/success` (`/checkout/success` redirects) | `CommercialFlowShell` (`mode="checkout"`) | Validates local completed `checkout` state and displays `"Your demo subscription is active"` + `"This is a prototype confirmation. No real payment was processed."` | Zero fake Stripe session IDs, zero fake invoices, zero `"Payment received"` claims |
| **Checkout Cancelled** | `/payment/cancelled` (`/checkout/cancelled` redirects) | `CommercialFlowShell` (`mode="checkout"`) | Displays `"Checkout cancelled"` with links back to `/plans` (preserving `returnTo`) & safe return destination | Leaves existing subscription state untouched |
| **Subscription Settings** | `/settings/subscription` | `AppShell` (`Settings`) | Current plan summary, normalized lifecycle state (12 states), pending scheduled-change banner (`"Cancel scheduled change"`), entitlements & quotas | No card collection or inline 3-column comparison grid |
| **Billing Settings** | `/settings/billing` | `AppShell` (`Settings`) | Fail-closed future Stripe Billing Overview & Invoice History host | Empty invoices until live Stripe billing is connected |

Settings navigation keeps 7 sections (`Account`, `Security`, `Preferences`, `Notifications`, `Subscription`, `Billing`, `Data & privacy`), and legacy `/settings/plan`, `/checkout`, `/checkout/success`, and `/checkout/cancelled` redirect cleanly via `<Navigate replace>` while preserving query strings and `location.state.returnTo` (`src/lib/commercialNavigation.js`).

---

## 2. Prototype Transition Rules (`prototypeBilling.js` + `prototypeStore.js`)

Plan pricing always originates from `src/lib/mockData.js` -> `src/lib/commercial.js` (`buildPlanCatalog()` & `determinePlanTransition()`).

- **First-time Paid (`Free -> Plus/Pro`, `Canceled -> Paid`):** Routes to `/payment?plan=...&interval=...` -> `applyPrototypePurchase()` activates subscription locally on `"Complete demo purchase"`.
- **Immediate Paid Upgrade (`Plus -> Pro`):** Checks `hasReusablePrototypePaymentMethod()`.
  - When sample reusable payment method exists: opens `PlanChangeConfirmationModal` inside `/plans` -> deducts illustrative unused-cycle credit (`-$1.80` on Plus Monthly) and calculates difference due today -> `applyPrototypePlanUpgrade()` activates the higher tier immediately upon `"Pay now"`.
  - When reusable payment method is absent (e.g., `?pm=none` dev fixture): routes to `/payment`.
- **Downgrades & Pre-paid Annual Switches:**
  - **Downgrades (`Pro · Monthly -> Plus · Monthly`, `Paid -> Free`):** Never prorated or refunded (`$0.00` due today); `schedulePrototypePlanChange()` preserves higher benefits until current renewal and switches via `"Confirm"`.
  - **Monthly -> Yearly Prepayment (`Pro · Monthly -> Plus · Yearly`, `Pro · Monthly -> Pro · Yearly`, `Plus · Monthly -> Plus · Yearly`):** Keeps current active benefits until the current paid month expires (`effectiveDate = currentPeriodEnd`, zero proration/refund), collects full annual advance payment today (`$30.00` or `$60.00` via `"Pay now"`), and schedules the annual plan to start at `currentPeriodEnd`.
  - **Yearly -> Monthly Switch:** Schedules monthly billing starting at `currentPeriodEnd` (`$0.00` due today via `"Confirm billing change"`). Cancelling via `"Cancel scheduled change"` in Subscription Settings runs `cancelPrototypePendingChange()`.

---

## 3. Future Stripe Integration Contract (`src/lib/billingService.js`)

`src/lib/billingService.js` remains isolated and fail-closed (`status: 'not_configured'`) whenever `VITE_STRIPE_PUBLISHABLE_KEY` / `VITE_BILLING_API_BASE` are absent:

- `GET /api/billing/overview`
- `GET /api/billing/subscription`
- `GET /api/billing/invoices`
- `POST /api/billing/plan-change-quote`
- `POST /api/billing/checkout-session`
- `POST /api/billing/portal-session`
- `POST /api/billing/subscription-change`

All new prototype checkout & quote flows stay in `src/lib/prototypeBilling.js` and `src/stores/prototypeStore.js` so real Stripe server endpoints can swap in later without redesigning UI components.

---

## 4. Security Boundaries

1. **Zero Real Card Collection:** Checkout card fields are disabled non-editable visual placeholders; no PAN, expiration, or CVC is accepted, logged, or persisted.
2. **Zero Client Secret Keys or Fake Invoices:** `billingHistory` stays `[]`; `checkout` records contain no fake Stripe session IDs.
3. **Explicit Prototype Disclosure:** Modal quotes carry `isPrototype: true, quoteType: 'illustrative'` and explicit prototype notices; Checkout displays `"Prototype checkout. Demo only — no real payment will be processed."` and `"This is a prototype confirmation. No real payment was processed."`.
4. **DEV Fixture Isolation:** Preview params (`?state=`, `?pm=none`, `?fixture=`) are strictly gated behind `import.meta.env.DEV`.
