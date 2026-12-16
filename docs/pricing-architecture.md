# Yueora Pricing & Plans Architecture

## 1. Surface Ownership & Separation

| Route | Component | Shell | Primary Purpose | Target Audience |
|---|---|---|---|---|
| `/` (`#pricing`) | `Landing.jsx` | `PublicShell` | High-level tier preview (`Free`, `Plus`, `Pro`) + `Explore all plans` CTA -> `/pricing` (or `/plans` when signed in) + product-intro FAQs | First-time visitors |
| `/pricing` | `Pricing.jsx` | `PublicShell` | Full plan comparison, Monthly/Yearly switcher, shared Plan Catalog cards, `PlanComparisonTable`, Pricing/Billing FAQ | Guests & signed-in visitors |
| `/plans` | `Plans.jsx` | `AppShell` | Wide-width plan comparison, dynamic Upgrade/Switch/Downgrade options, pre-checkout change confirmation + billing quote preview | Authenticated users |
| `/checkout` | `Checkout.jsx` | `CheckoutShell` | Verified plan validation, single-flight Stripe Hosted Checkout session initiation | Authenticated users upgrading to paid |

---

## 2. Shared Plan Catalog Contract (`src/lib/commercial.js` + `src/lib/commercialEntitlements.js`)

All tier names, prices, intervals, features, and quotas originate from `mockData.js` `plans`, consumed through:

- `buildPlanCatalog(plans)`: produces normalized catalog entries `{ planId, id, name, description, eyebrow, badge, price: { monthly, yearly }, currency: 'USD', billingIntervals, features, entitlements, usageLimits, displayOrder, availability }`. If pricing metadata is missing or invalid, marks `availability: 'unavailable'` rather than inventing `$0`.
- `determinePlanTransition(targetPlanId, targetInterval, normalizedSub, catalog)`: derives `{ actionType, ctaLabel, isCurrent, canTransition, requiresCheckout }` using `displayOrder` and subscription lifecycle state (never alphabetical name ordering), returning `Upgrade to ...` for higher tiers, `Switch to ...` for lower tiers (`Switch to Plus`, `Switch to Free`), and blocking duplicate purchases of an already-active plan.

---

## 3. Public `/pricing` vs In-app `/plans` Flows

### `/pricing` CTA Rules (`PublicShell`)
- Unregistered / Logged-out -> `Get started` (`/register?returnTo=%2Fplans`) + `Sign in` (`/login?returnTo=%2Fplans`).
- Authenticated Free -> `Current plan` (Free) / `Upgrade to Plus` / `Upgrade to Pro` -> `/plans` (never straight to `/checkout`).
- Authenticated Plus -> `Switch to Free` / `Current plan` (Plus) / `Upgrade to Pro` -> `/plans`.
- Authenticated Pro -> `Switch to Free` / `Switch to Plus` / `Current plan` (Pro) -> `/plans`.

### `/plans` Upgrade / Switch Confirmation Flow (`AppShell`)
1. Toggle Monthly / Yearly interval and compare plans in the catalog grid (active tier is marked `Current plan`; `/settings/subscription` owns detailed current plan status and quota usage).
2. Select target tier (`Upgrade to Plus`, `Upgrade to Pro`, `Switch to Plus`, `Switch to Free`).
3. Review **Plan Change Summary** (`Current Plan -> Target Plan`, rate, interval, price difference, live server quote via `getPlanChangeQuote` or honest `not_configured` notice regarding proration/taxes/effective timing).
4. Continue via **Continue to checkout** (`/checkout?plan=...&interval=...`) for new paid subscriptions, or `requestSubscriptionChange` when connected to server Stripe billing.

---

## 4. FAQ Separation Rules

- **Landing FAQ (`Landing.jsx`):** Product scope, supported formats, privacy default, browser/device compatibility, getting started.
- **Pricing FAQ (`Pricing.jsx`):** Free tier scope, Plus vs Pro differences, billing interval switching, upgrades/downgrades, cancellation continuation, post-downgrade score safety, quota enforcement, failed payment handling, Stripe invoice access, refund submission policy.
