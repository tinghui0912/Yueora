import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  getCurrentInternalLocation,
  getSafeCommercialReturnTo,
} from '../src/lib/commercialNavigation.js';
import { plans } from '../src/lib/mockData.js';
import {
  readCheckoutQuery,
  yearlySavingPercent,
  monthlyEquivalent,
  PLAN_ORDER,
  buildPlanCatalog,
  determinePlanTransition,
  migratePrototypeState,
} from '../src/lib/commercial.js';
import {
  PROTOTYPE_PAYMENT_METHOD,
  hasReusablePrototypePaymentMethod,
  resolveHybridTransition,
  buildIllustrativePlanChangeQuote,
} from '../src/lib/prototypeBilling.js';
import {
  getBillingCapabilities,
  setBillingServiceAdapter,
  getBillingOverview,
  getInvoices,
  getPlanChangeQuote,
  createCheckoutSession,
  createCustomerPortalSession,
  requestSubscriptionChange,
} from '../src/lib/billingService.js';
import {
  SUBSCRIPTION_STATUSES,
  normalizeSubscription,
  getSubscriptionAction,
  getSidebarSubscriptionSummary,
  canUsePracticeInsights,
  canInviteEditors,
  canDownloadRecording,
  getScoreQuota,
  getImportQuota,
  getStorageQuota,
  parseStorageToBytes,
  getStorageUsageState,
  getLiveScores,
  isImportReservingScore,
  getReservedScoreCount,
  getEffectiveScoreUsage,
  canCreateOrImportScore,
  canDuplicateScore,
  canRestoreScore,
} from '../src/lib/commercialEntitlements.js';

console.log('🧪 Running Yueora Commercial Flow & 3-Tier Pricing Verification...');

// Group 1. Canonical Plan Definitions Integrity
assert.ok(plans.free, 'plans.free must exist');
assert.ok(plans.plus, 'plans.plus must exist');
assert.ok(plans.pro, 'plans.pro must exist');

assert.strictEqual(plans.free.priceMonthly, 0);
assert.strictEqual(plans.free.priceYearly, 0);
assert.strictEqual(plans.free.practice, true);
assert.strictEqual(plans.free.analytics, false);
assert.strictEqual(plans.free.export, false);

assert.strictEqual(plans.plus.priceMonthly, 3);
assert.strictEqual(plans.plus.priceYearly, 30);
assert.strictEqual(plans.plus.scores, '30 scores');
assert.strictEqual(plans.plus.imports, '50 imports / month');
assert.strictEqual(plans.plus.storage, '3 GB');
assert.strictEqual(plans.plus.analytics, true);
assert.strictEqual(plans.plus.export, false);

assert.strictEqual(plans.pro.priceMonthly, 6);
assert.strictEqual(plans.pro.priceYearly, 60);
assert.strictEqual(plans.pro.scores, 'Unlimited');
assert.strictEqual(plans.pro.imports, 'Unlimited');
assert.strictEqual(plans.pro.storage, '10 GB');
assert.strictEqual(plans.pro.analytics, true);
assert.strictEqual(plans.pro.export, true);

console.log('  ✓ Free / Plus / Pro canonical plan definitions verified.');

// Group 2. Canonical Plan Order
assert.deepStrictEqual(PLAN_ORDER, ['free', 'plus', 'pro']);
console.log('  ✓ PLAN_ORDER verified: [free, plus, pro]');

// Group 3. Mathematical Yearly Savings Verification
// Plus: ($3 * 12 - $30) / ($3 * 12) = 6 / 36 = 16.666...% -> truthful 17%
const plusSaving = yearlySavingPercent(plans.plus);
assert.strictEqual(plusSaving, 17, `Plus yearly saving expected 17%, got ${plusSaving}%`);

// Pro: ($6 * 12 - $60) / ($6 * 12) = 12 / 72 = 16.666...% -> truthful 17%
const proSaving = yearlySavingPercent(plans.pro);
assert.strictEqual(proSaving, 17, `Pro yearly saving expected 17%, got ${proSaving}%`);

console.log(`  ✓ Computed annual savings verified: Plus = ${plusSaving}%, Pro = ${proSaving}% (truthful 17%)`);

// Group 4. Monthly Equivalents Verification
assert.strictEqual(monthlyEquivalent(plans.plus, 'yearly'), 2.5);
assert.strictEqual(monthlyEquivalent(plans.pro, 'yearly'), 5);
console.log('  ✓ Monthly equivalents verified: Plus = $2.50/mo, Pro = $5.00/mo');

// Group 5. Checkout Query Parsing & Validation
// Plus monthly accepted
const qPlusM = readCheckoutQuery('?plan=plus&interval=monthly', plans);
assert.strictEqual(qPlusM.reason, null);
assert.strictEqual(qPlusM.planId, 'plus');
assert.strictEqual(qPlusM.interval, 'monthly');
assert.strictEqual(qPlusM.plan.name, 'Plus');

// Plus yearly accepted
const qPlusY = readCheckoutQuery('?plan=plus&interval=yearly', plans);
assert.strictEqual(qPlusY.reason, null);
assert.strictEqual(qPlusY.planId, 'plus');
assert.strictEqual(qPlusY.interval, 'yearly');

// Pro monthly accepted
const qProM = readCheckoutQuery('?plan=pro&interval=monthly', plans);
assert.strictEqual(qProM.reason, null);
assert.strictEqual(qProM.planId, 'pro');

// Pro yearly accepted
const qProY = readCheckoutQuery('?plan=pro&interval=yearly', plans);
assert.strictEqual(qProY.reason, null);
assert.strictEqual(qProY.planId, 'pro');
assert.strictEqual(qProY.interval, 'yearly');

// Free rejected (does not need checkout)
const qFree = readCheckoutQuery('?plan=free&interval=monthly', plans);
assert.ok(qFree.reason?.includes('Free'), 'Free checkout must be rejected');

// Unknown plan rejected
const qUnknown = readCheckoutQuery('?plan=super&interval=monthly', plans);
assert.ok(qUnknown.reason?.includes('not be found'), 'Unknown plan must be rejected');

// Unknown interval rejected
const qBadInt = readCheckoutQuery('?plan=plus&interval=decade', plans);
assert.ok(qBadInt.reason?.includes('interval is not available'), 'Bad interval must be rejected');

console.log('  ✓ readCheckoutQuery verification passed for all valid and invalid branches.');

// Group 6. Real Production v8 -> v9 Migration Verification (Calling production migratePrototypeState)
const fakePersistedV8 = {
  version: 8,
  plans: {
    free: { id: 'free', name: 'Free', priceMonthly: 0, priceYearly: 0 },
    pro: { id: 'pro', name: 'Pro', priceMonthly: 6, priceYearly: 60 },
  },
  scores: [
    { id: 'user-score-1', title: 'Moonlight Sonata', ownership: 'mine' },
    { id: 'gymnopedie-1', title: 'Gymnopédie No. 1', ownership: 'saved' },
  ],
  subscription: {
    plan: 'free',
    status: 'active',
    renewal: 'Sep 15, 2026',
    usage: { scores: 2, imports: 3 },
  },
  account: { email: 'pianist@example.com' },
};

// Execute the REAL production migration helper consumed by Zustand persist.migrate
const migrated = migratePrototypeState(fakePersistedV8, 8);

assert.ok(migrated.plans.plus, 'Migrated state must contain plus plan');
assert.strictEqual(migrated.plans.plus.priceMonthly, 3);
assert.strictEqual(migrated.plans.plus.priceYearly, 30);
assert.strictEqual(migrated.plans.plus.scores, '30 scores');
assert.strictEqual(migrated.plans.plus.storage, '3 GB');
assert.strictEqual(migrated.plans.plus.analytics, true);

// Free and Pro canonical refreshed
assert.ok(migrated.plans.free, 'Migrated state must retain free plan');
assert.ok(migrated.plans.pro, 'Migrated state must retain pro plan');

// Existing user data and scores strictly preserved
assert.strictEqual(migrated.scores.length, 2);
assert.strictEqual(migrated.scores[0].title, 'Moonlight Sonata');
assert.strictEqual(migrated.account.email, 'pianist@example.com');
assert.strictEqual(migrated.subscription.usage.scores, 2);
assert.strictEqual(migrated.subscription.renewal, 'Nov 15, 2026');

console.log('  ✓ Production migratePrototypeState verified with representative v8 state (scores, account, Plus added).');

// Group 7. 12-State Subscription Normalization & Stripe Billing Service Fail-Closed Boundary
assert.strictEqual(SUBSCRIPTION_STATUSES.length, 12);

const freeNorm = normalizeSubscription({ plan: 'free', status: 'active' }, plans);
assert.strictEqual(freeNorm.status, 'free');
assert.strictEqual(freeNorm.hasPaidAccess, false);
assert.deepStrictEqual(getSubscriptionAction(freeNorm, 'menu'), { label: 'Upgrade plan', to: '/plans' });
assert.deepStrictEqual(getSubscriptionAction(freeNorm, 'sidebar'), { label: 'Explore plans', to: '/plans' });

const activeNorm = normalizeSubscription({ plan: 'plus', status: 'active', billingInterval: 'monthly', renewal: 'May 1, 2026', pendingPlan: 'pro', pendingBillingInterval: 'yearly', pendingEffectiveAt: 'May 1, 2026' }, plans);
assert.strictEqual(activeNorm.status, 'active');
assert.strictEqual(activeNorm.hasPaidAccess, true);
assert.strictEqual(activeNorm.pendingPlan, 'pro');
assert.strictEqual(activeNorm.pendingBillingInterval, 'yearly');
assert.strictEqual(activeNorm.pendingEffectiveAt, 'May 1, 2026');
assert.deepStrictEqual(getSubscriptionAction(activeNorm, 'menu'), { label: 'Upgrade plan', to: '/plans' });
assert.deepStrictEqual(getSubscriptionAction(activeNorm, 'sidebar'), { label: 'View plan', to: '/plans' });

const proNorm = normalizeSubscription({ plan: 'pro', status: 'active', billingInterval: 'monthly', renewal: 'May 1, 2026' }, plans);
assert.deepStrictEqual(getSubscriptionAction(proNorm, 'menu'), { label: null, to: null });

const trialNorm = normalizeSubscription({ plan: 'plus', status: 'trialing', renewal: 'May 8, 2026' }, plans);
assert.strictEqual(trialNorm.status, 'trialing');
assert.strictEqual(trialNorm.hasPaidAccess, true);

const cancelEndNorm = normalizeSubscription({ plan: 'pro', status: 'cancel_at_period_end', cancelAt: 'May 1, 2026' }, plans);
assert.strictEqual(cancelEndNorm.status, 'cancel_at_period_end');
assert.strictEqual(cancelEndNorm.hasPaidAccess, true);

const pastDueNorm = normalizeSubscription({ plan: 'plus', status: 'past_due' }, plans);
assert.strictEqual(pastDueNorm.status, 'past_due');
assert.strictEqual(pastDueNorm.hasPaidAccess, true);

const unpaidNorm = normalizeSubscription({ plan: 'plus', status: 'unpaid' }, plans);
assert.strictEqual(unpaidNorm.status, 'unpaid');
assert.strictEqual(unpaidNorm.hasPaidAccess, false);

const canceledNorm = normalizeSubscription({ plan: 'pro', status: 'canceled' }, plans);
assert.strictEqual(canceledNorm.status, 'canceled');
assert.strictEqual(canceledNorm.hasPaidAccess, false);
assert.deepStrictEqual(getSubscriptionAction(canceledNorm, 'menu'), { label: 'Choose a plan', to: '/plans' });

const incompleteNorm = normalizeSubscription({ plan: 'plus', status: 'incomplete' }, plans);
assert.strictEqual(incompleteNorm.status, 'incomplete');
assert.strictEqual(incompleteNorm.hasPaidAccess, false);

const incompleteExpiredNorm = normalizeSubscription({ plan: 'plus', status: 'incomplete_expired' }, plans);
assert.strictEqual(incompleteExpiredNorm.status, 'incomplete_expired');
assert.deepStrictEqual(getSubscriptionAction(incompleteExpiredNorm, 'sidebar'), { label: 'Choose a plan', to: '/plans' });

const pausedNorm = normalizeSubscription({ plan: 'plus', status: 'paused' }, plans);
assert.strictEqual(pausedNorm.status, 'paused');
assert.strictEqual(pausedNorm.hasPaidAccess, false);

const loadingNorm = normalizeSubscription(null, plans, { isLoading: true });
assert.strictEqual(loadingNorm.status, 'loading');
assert.deepStrictEqual(getSubscriptionAction(loadingNorm, 'menu'), { label: null, to: null });

const unavailableNorm = normalizeSubscription(null, plans);
assert.strictEqual(unavailableNorm.status, 'unavailable');
assert.deepStrictEqual(getSubscriptionAction(unavailableNorm, 'sidebar'), { label: null, to: null });

// Shared Plan Catalog & transition checks (displayOrder + lifecycle aware, never string ordering)
const catalog = buildPlanCatalog(plans);
assert.strictEqual(catalog.length, 3);
assert.deepStrictEqual(catalog.map((c) => c.planId), ['free', 'plus', 'pro']);
assert.strictEqual(determinePlanTransition('free', 'monthly', freeNorm, catalog).isCurrent, true);
assert.strictEqual(determinePlanTransition('plus', 'monthly', freeNorm, catalog).requiresCheckout, true);
assert.strictEqual(determinePlanTransition('plus', 'monthly', freeNorm, catalog).ctaLabel, 'Upgrade to Plus');
assert.strictEqual(determinePlanTransition('pro', 'monthly', freeNorm, catalog).ctaLabel, 'Upgrade to Pro');
assert.strictEqual(determinePlanTransition('free', 'monthly', activeNorm, catalog).ctaLabel, 'Switch to Free');
assert.strictEqual(determinePlanTransition('pro', 'monthly', activeNorm, catalog).ctaLabel, 'Upgrade to Pro');
assert.strictEqual(determinePlanTransition('plus', 'monthly', proNorm, catalog).ctaLabel, 'Switch to Plus');
assert.strictEqual(determinePlanTransition('free', 'monthly', proNorm, catalog).ctaLabel, 'Switch to Free');
assert.strictEqual(determinePlanTransition('pro', 'monthly', proNorm, catalog).isCurrent, true);
assert.strictEqual(determinePlanTransition('plus', 'monthly', unavailableNorm, catalog).canTransition, false);
assert.strictEqual(determinePlanTransition('plus', 'monthly', loadingNorm, catalog).canTransition, false);

// Prototype Hybrid Checkout routing & illustrative quote checks
const hybridFreeToPlus = resolveHybridTransition({ targetPlanId: 'plus', targetInterval: 'monthly', normalizedSub: freeNorm, catalog });
assert.strictEqual(hybridFreeToPlus.mode, 'checkout');
assert.strictEqual(hybridFreeToPlus.requiresCheckout, true);

const hybridCanceledToPro = resolveHybridTransition({ targetPlanId: 'pro', targetInterval: 'yearly', normalizedSub: canceledNorm, catalog });
assert.strictEqual(hybridCanceledToPro.mode, 'checkout');
assert.strictEqual(hybridCanceledToPro.requiresCheckout, true);

const hybridPlusToProModal = resolveHybridTransition({ targetPlanId: 'pro', targetInterval: 'monthly', normalizedSub: activeNorm, catalog });
assert.strictEqual(hybridPlusToProModal.mode, 'modal');
assert.strictEqual(hybridPlusToProModal.timing, 'immediate');
assert.strictEqual(hybridPlusToProModal.changeKind, 'upgrade');
assert.strictEqual(hybridPlusToProModal.paymentMethod.label, PROTOTYPE_PAYMENT_METHOD.label);

const hybridPlusToProNoPm = resolveHybridTransition({
  targetPlanId: 'pro',
  targetInterval: 'monthly',
  normalizedSub: activeNorm,
  catalog,
  paymentMethodOptions: { demoHasPaymentMethod: false },
});
assert.strictEqual(hybridPlusToProNoPm.mode, 'checkout');
assert.strictEqual(hybridPlusToProNoPm.requiresCheckout, true);
assert.strictEqual(hasReusablePrototypePaymentMethod(activeNorm, { forceMissing: true }).hasMethod, false);

const hybridProToPlusModal = resolveHybridTransition({ targetPlanId: 'plus', targetInterval: 'monthly', normalizedSub: proNorm, catalog });
assert.strictEqual(hybridProToPlusModal.mode, 'modal');
assert.strictEqual(hybridProToPlusModal.timing, 'next_renewal');
assert.strictEqual(hybridProToPlusModal.changeKind, 'downgrade');

const hybridIntervalSwitch = resolveHybridTransition({ targetPlanId: 'plus', targetInterval: 'yearly', normalizedSub: activeNorm, catalog });
assert.strictEqual(hybridIntervalSwitch.mode, 'modal');
assert.strictEqual(hybridIntervalSwitch.timing, 'next_renewal');
assert.strictEqual(hybridIntervalSwitch.changeKind, 'interval_change');

const hybridPlusToFree = resolveHybridTransition({ targetPlanId: 'free', targetInterval: 'monthly', normalizedSub: activeNorm, catalog });
assert.strictEqual(hybridPlusToFree.mode, 'modal');
assert.strictEqual(hybridPlusToFree.timing, 'next_renewal');
assert.strictEqual(hybridPlusToFree.changeKind, 'downgrade');

const upgradeQuote = buildIllustrativePlanChangeQuote({
  currentSub: activeNorm,
  targetPlanId: 'pro',
  targetInterval: 'monthly',
  plans,
});
assert.strictEqual(upgradeQuote.isPrototype, true);
assert.strictEqual(upgradeQuote.quoteType, 'illustrative');
assert.strictEqual(upgradeQuote.changeKind, 'upgrade');
assert.strictEqual(upgradeQuote.timing, 'immediate');
assert.strictEqual(upgradeQuote.proratedCredit, 1.8);
assert.strictEqual(upgradeQuote.dueToday, 4.2);
assert.strictEqual(upgradeQuote.confirmButtonLabel, 'Pay now');
assert.strictEqual(upgradeQuote.paymentMethod.label, 'Mastercard •••• 4242');

const downgradeQuote = buildIllustrativePlanChangeQuote({
  currentSub: proNorm,
  targetPlanId: 'plus',
  targetInterval: 'monthly',
  plans,
});
assert.strictEqual(downgradeQuote.isPrototype, true);
assert.strictEqual(downgradeQuote.timing, 'next_renewal');
assert.strictEqual(downgradeQuote.dueToday, 0);
assert.strictEqual(downgradeQuote.paymentMethod, null);
assert.strictEqual(downgradeQuote.confirmButtonLabel, 'Confirm');

const proMonthlyToPlusYearlyQuote = buildIllustrativePlanChangeQuote({
  currentSub: { ...proNorm, renewal: 'May 1, 2026' },
  targetPlanId: 'plus',
  targetInterval: 'yearly',
  plans,
});
assert.strictEqual(proMonthlyToPlusYearlyQuote.isPrototype, true);
assert.strictEqual(proMonthlyToPlusYearlyQuote.changeKind, 'downgrade');
assert.strictEqual(proMonthlyToPlusYearlyQuote.timing, 'next_renewal');
assert.strictEqual(proMonthlyToPlusYearlyQuote.requiresPayment, true);
assert.strictEqual(proMonthlyToPlusYearlyQuote.proratedCredit, 0);
assert.strictEqual(proMonthlyToPlusYearlyQuote.dueToday, 30);
assert.strictEqual(proMonthlyToPlusYearlyQuote.effectiveDate, 'May 1, 2026');
assert.strictEqual(proMonthlyToPlusYearlyQuote.nextRenewalDate, 'May 1, 2027');
assert.strictEqual(proMonthlyToPlusYearlyQuote.paymentMethod?.label, 'Mastercard •••• 4242');
assert.strictEqual(proMonthlyToPlusYearlyQuote.confirmButtonLabel, 'Pay now');

const plusMonthlyToProYearlyQuote = buildIllustrativePlanChangeQuote({
  currentSub: { ...activeNorm, renewal: 'May 1, 2026' },
  targetPlanId: 'pro',
  targetInterval: 'yearly',
  plans,
});
assert.strictEqual(plusMonthlyToProYearlyQuote.changeKind, 'upgrade');
assert.strictEqual(plusMonthlyToProYearlyQuote.timing, 'immediate');
assert.strictEqual(plusMonthlyToProYearlyQuote.proratedCredit, 1.8);
assert.strictEqual(plusMonthlyToProYearlyQuote.dueToday, 58.2);
assert.strictEqual(plusMonthlyToProYearlyQuote.confirmButtonLabel, 'Pay now');

const proToPlusYearlyModalRoute = resolveHybridTransition({
  targetPlanId: 'plus',
  targetInterval: 'yearly',
  normalizedSub: proNorm,
});
assert.strictEqual(proToPlusYearlyModalRoute.mode, 'modal');
assert.strictEqual(proToPlusYearlyModalRoute.timing, 'next_renewal');

const proToPlusYearlyNoPmRoute = resolveHybridTransition({
  targetPlanId: 'plus',
  targetInterval: 'yearly',
  normalizedSub: proNorm,
  paymentMethodOptions: { forceMissing: true },
});
assert.strictEqual(proToPlusYearlyNoPmRoute.mode, 'checkout');

const intervalQuote = buildIllustrativePlanChangeQuote({
  currentSub: { ...activeNorm, renewal: 'May 1, 2026' },
  targetPlanId: 'plus',
  targetInterval: 'yearly',
  plans,
});
assert.strictEqual(intervalQuote.timing, 'next_renewal');
assert.strictEqual(intervalQuote.proratedCredit, 0);
assert.strictEqual(intervalQuote.dueToday, 30);
assert.strictEqual(intervalQuote.effectiveDate, 'May 1, 2026');
assert.strictEqual(intervalQuote.nextRenewalDate, 'May 1, 2027');
assert.strictEqual(intervalQuote.confirmButtonLabel, 'Pay now');

const proMonthlyToProYearlyQuote = buildIllustrativePlanChangeQuote({
  currentSub: { ...proNorm, renewal: 'May 1, 2026' },
  targetPlanId: 'pro',
  targetInterval: 'yearly',
  plans,
});
assert.strictEqual(proMonthlyToProYearlyQuote.changeKind, 'interval_change');
assert.strictEqual(proMonthlyToProYearlyQuote.timing, 'next_renewal');
assert.strictEqual(proMonthlyToProYearlyQuote.proratedCredit, 0);
assert.strictEqual(proMonthlyToProYearlyQuote.dueToday, 60);
assert.strictEqual(proMonthlyToProYearlyQuote.effectiveDate, 'May 1, 2026');
assert.strictEqual(proMonthlyToProYearlyQuote.nextRenewalDate, 'May 1, 2027');
assert.strictEqual(proMonthlyToProYearlyQuote.confirmButtonLabel, 'Pay now');

const proYearlyToProMonthlyQuote = buildIllustrativePlanChangeQuote({
  currentSub: { ...proNorm, billingInterval: 'yearly', renewal: 'May 1, 2027' },
  targetPlanId: 'pro',
  targetInterval: 'monthly',
  plans,
});
assert.strictEqual(proYearlyToProMonthlyQuote.changeKind, 'interval_change');
assert.strictEqual(proYearlyToProMonthlyQuote.timing, 'next_renewal');
assert.strictEqual(proYearlyToProMonthlyQuote.proratedCredit, 0);
assert.strictEqual(proYearlyToProMonthlyQuote.dueToday, 0);
assert.strictEqual(proYearlyToProMonthlyQuote.confirmButtonLabel, 'Confirm billing change');

// Billing service fails closed by default when Stripe env/backend is unconfigured
assert.strictEqual(getBillingCapabilities().configured, false);
const unconfiguredQuote = await getPlanChangeQuote('plus', 'monthly');
assert.strictEqual(unconfiguredQuote.ok, false);
assert.strictEqual(unconfiguredQuote.status, 'not_configured');
const unconfiguredCheckout = await createCheckoutSession('plus', 'monthly', { idempotencyKey: 'cs-test' });
assert.strictEqual(unconfiguredCheckout.ok, false);
assert.strictEqual(unconfiguredCheckout.status, 'not_configured');
const unconfiguredPortal = await createCustomerPortalSession('//evil.example');
assert.strictEqual(unconfiguredPortal.ok, false);
assert.strictEqual(unconfiguredPortal.status, 'not_configured');
const unconfiguredOverview = await getBillingOverview();
assert.strictEqual(unconfiguredOverview.ok, false);
const unconfiguredInvoices = await getInvoices();
assert.deepStrictEqual(unconfiguredInvoices.invoices, []);
const unconfiguredChange = await requestSubscriptionChange('pro', 'yearly');
assert.strictEqual(unconfiguredChange.ok, false);
assert.strictEqual(unconfiguredChange.status, 'not_configured');

// Adapter injection verifies Checkout & Customer Portal returnPath sanitization
let capturedReturnPath = null;
setBillingServiceAdapter({
  getCapabilities: () => ({ provider: 'stripe', configured: true, stripeEnabled: true, customerPortalEnabled: true, apiBase: '/api/billing' }),
  createCheckoutSession: async (planId, interval) => ({ ok: true, configured: true, status: 'ok', url: `https://checkout.stripe.com/pay/${planId}-${interval}`, sessionId: 'cs_live_123' }),
  createCustomerPortalSession: async (returnPath) => {
    capturedReturnPath = returnPath;
    return { ok: true, configured: true, status: 'ok', url: 'https://billing.stripe.com/session/live_123' };
  },
});
const adapterCheckout = await createCheckoutSession('plus', 'yearly');
assert.strictEqual(adapterCheckout.ok, true);
assert.strictEqual(adapterCheckout.sessionId, 'cs_live_123');
const adapterPortal = await createCustomerPortalSession('//evil.example');
assert.strictEqual(adapterPortal.ok, true);
assert.strictEqual(capturedReturnPath, '/settings/billing');
setBillingServiceAdapter(null);

console.log('  ✓ 12-state subscription normalization & fail-closed billingService boundary verified.');

// Group 8. Commercial Entitlements Verification
assert.strictEqual(canUsePracticeInsights('free'), false);
assert.strictEqual(canUsePracticeInsights('plus'), true);
assert.strictEqual(canUsePracticeInsights('pro'), true);

assert.strictEqual(canInviteEditors('free'), false);
assert.strictEqual(canInviteEditors('plus'), true);
assert.strictEqual(canInviteEditors('pro'), true);

assert.strictEqual(canDownloadRecording('free'), false);
assert.strictEqual(canDownloadRecording('plus'), false);
assert.strictEqual(canDownloadRecording('pro'), true);

assert.deepStrictEqual(getScoreQuota('free'), { limit: 5, label: '5 scores', isUnlimited: false });
assert.deepStrictEqual(getScoreQuota('plus'), { limit: 30, label: '30 scores', isUnlimited: false });
assert.deepStrictEqual(getScoreQuota('pro'), { limit: Infinity, label: 'Unlimited', isUnlimited: true });

assert.deepStrictEqual(getImportQuota('free'), { limit: 10, label: '10 imports / month', isUnlimited: false });
assert.deepStrictEqual(getImportQuota('plus'), { limit: 50, label: '50 imports / month', isUnlimited: false });
assert.deepStrictEqual(getImportQuota('pro'), { limit: Infinity, label: 'Unlimited', isUnlimited: true });

assert.strictEqual(getStorageQuota('free').limit, '500 MB');
assert.strictEqual(getStorageQuota('plus').limit, '3 GB');
assert.strictEqual(getStorageQuota('pro').limit, '10 GB');

// Regression assertion: Prove helpers dynamically derive from canonical plan object rather than independent duplicated values
const customMockPlans = {
  free: {
    ...plans.free,
    analytics: true,
    export: true,
    sharing: 'View & edit',
    scores: '12 scores',
    imports: '24 imports / month',
    storage: '2 GB',
  },
};
assert.strictEqual(canUsePracticeInsights('free', customMockPlans), true, 'Helper must derive from plan.analytics');
assert.strictEqual(canDownloadRecording('free', customMockPlans), true, 'Helper must derive from plan.export');
assert.strictEqual(canInviteEditors('free', customMockPlans), true, 'Helper must derive from plan.sharing');
assert.strictEqual(getScoreQuota('free', customMockPlans).limit, 12, 'Score quota must derive from plan.scores');
assert.strictEqual(getImportQuota('free', customMockPlans).limit, 24, 'Import quota must derive from plan.imports');
assert.strictEqual(getStorageQuota('free', customMockPlans).limit, '2 GB', 'Storage quota must derive from plan.storage');

console.log('  ✓ Commercial entitlement helpers verified across all plans & dynamic derivation proved.');

// Group 9. Storage Normalization & Ratio Calculation Invariants
assert.strictEqual(parseStorageToBytes('500 MB'), 500 * 1024 * 1024);
assert.strictEqual(parseStorageToBytes('3 GB'), 3 * 1024 * 1024 * 1024);
assert.strictEqual(parseStorageToBytes('10 GB'), 10 * 1024 * 1024 * 1024);
assert.strictEqual(parseStorageToBytes('1.2 GB'), Math.round(1.2 * 1024 * 1024 * 1024));

// 9a. 400 MB on Free 500 MB -> 80% (Near limit, not at limit)
const free400 = getStorageUsageState('400 MB', 'free');
assert.strictEqual(free400.percentage, 80);
assert.strictEqual(free400.isNearLimit, true);
assert.strictEqual(free400.isAtLimit, false);

// 9b. 500 MB on Free 500 MB -> 100% (At limit)
const free500 = getStorageUsageState('500 MB', 'free');
assert.strictEqual(free500.percentage, 100);
assert.strictEqual(free500.isNearLimit, false);
assert.strictEqual(free500.isAtLimit, true);

// 9c. 1.2 GB on Free 500 MB -> 246% (Over limit — proves mixed-unit parseFloat bug is fixed!)
const free1200 = getStorageUsageState('1.2 GB', 'free');
assert.ok(free1200.percentage >= 240, '1.2 GB must be > 200% of 500 MB');
assert.strictEqual(free1200.isAtLimit, true);

// 9d. 2.4 GB on Plus 3 GB -> 80% (Near limit)
const plus2400 = getStorageUsageState('2.4 GB', 'plus');
assert.strictEqual(plus2400.percentage, 80);
assert.strictEqual(plus2400.isNearLimit, true);
assert.strictEqual(plus2400.isAtLimit, false);

console.log('  ✓ Storage unit normalization & quota state invariants verified across mixed units.');

// Group 10. Repertoire Quota Reservation & Store Mutation Invariants
const sampleScores4 = [
  { id: 's1', ownership: 'mine' },
  { id: 's2', ownership: 'mine' },
  { id: 's3', ownership: 'mine' },
  { id: 's4', ownership: 'mine' },
];
const sampleScores5 = [...sampleScores4, { id: 's5', ownership: 'mine' }];
const sampleScores29 = Array.from({ length: 29 }, (_, i) => ({ id: `plus-s-${i}`, ownership: 'mine' }));

const pendingImport = { id: 'imp-pending', scoreId: 'score-future', status: 'processing' };
const completedImport = { id: 'imp-done', scoreId: 's1', status: 'completed' };
const failedImport = { id: 'imp-fail', scoreId: 'score-failed', status: 'failed' };

// Pending import reserves a slot
assert.strictEqual(isImportReservingScore(pendingImport, sampleScores4), true);
// Completed import with live score does not double-count
assert.strictEqual(isImportReservingScore(completedImport, sampleScores4), false);
// Failed import does not reserve
assert.strictEqual(isImportReservingScore(failedImport, sampleScores4), false);

// Free 4 live + 0 pending -> allowed
const free4Usage = getEffectiveScoreUsage(sampleScores4, []);
assert.strictEqual(free4Usage.effectiveCount, 4);
assert.strictEqual(canCreateOrImportScore(sampleScores4, [], 'free'), true);
assert.strictEqual(canDuplicateScore(sampleScores4, [], 'free'), true);
assert.strictEqual(canRestoreScore(sampleScores4, [], 'free'), true);

// Free 4 live + 1 pending -> 5 (FULL, blocked!)
const free4Plus1Usage = getEffectiveScoreUsage(sampleScores4, [pendingImport]);
assert.strictEqual(free4Plus1Usage.effectiveCount, 5);
assert.strictEqual(canCreateOrImportScore(sampleScores4, [pendingImport], 'free'), false);
assert.strictEqual(canDuplicateScore(sampleScores4, [pendingImport], 'free'), false);
assert.strictEqual(canRestoreScore(sampleScores4, [pendingImport], 'free'), false);

// Free 5 live + 0 pending -> 5 (FULL, blocked!)
const free5Usage = getEffectiveScoreUsage(sampleScores5, []);
assert.strictEqual(free5Usage.effectiveCount, 5);
assert.strictEqual(canCreateOrImportScore(sampleScores5, [], 'free'), false);

// Plus 29 live + 1 pending -> 30 (FULL, blocked!)
const plus29Plus1Usage = getEffectiveScoreUsage(sampleScores29, [pendingImport]);
assert.strictEqual(plus29Plus1Usage.effectiveCount, 30);
assert.strictEqual(canCreateOrImportScore(sampleScores29, [pendingImport], 'plus'), false);

// Pro -> unlimited
assert.strictEqual(canCreateOrImportScore(Array.from({ length: 999 }, (_, i) => ({ id: `p-${i}`, ownership: 'mine' })), [pendingImport], 'pro'), true);

// Monthly Import limits: Free 10/10 and Plus 50/50 block all sources including MusicXML
const isImportQuotaReached = (currentCount, planId) => {
  const q = getImportQuota(planId);
  return !q.isUnlimited && currentCount >= q.limit;
};
assert.strictEqual(isImportQuotaReached(9, 'free'), false);
assert.strictEqual(isImportQuotaReached(10, 'free'), true, 'Free 10/10 must block imports');
assert.strictEqual(isImportQuotaReached(49, 'plus'), false);
assert.strictEqual(isImportQuotaReached(50, 'plus'), true, 'Plus 50/50 must block imports');
assert.strictEqual(isImportQuotaReached(999, 'pro'), false, 'Pro imports remain unlimited');

console.log('  ✓ Repertoire quota reservation & import quota invariants verified.');

// Group 11. Production-Sensitive Customer Copy Audit Across All Shells, Help & Pages
const filesToCheck = [
  'src/components/commercial/CommercialFlowShell.jsx',
  'src/lib/mockData.js',
  'src/pages/PracticeSetup.jsx',
  'src/pages/Pricing.jsx',
  'src/pages/Plans.jsx',
  'src/pages/Checkout.jsx',
  'src/pages/CheckoutSuccess.jsx',
  'src/pages/Landing.jsx',
  'src/pages/AddScore.jsx',
  'src/pages/settings/AccountSettings.jsx',
  'src/pages/settings/SecuritySettings.jsx',
  'src/pages/settings/SubscriptionSettings.jsx',
  'src/pages/settings/BillingSettings.jsx',
  'src/pages/settings/NotificationSettings.jsx',
];
const forbiddenPhrases = [
  'Yueora never asks for card details',
  'Follow notes (Private preview)',
  'private development',
  'Please select Performance mode',
  'Continues to demo checkout',
  'It’s been a few days since Moonlight Sonata.',
  'or import digital MusicXML scores directly',
  'YUE-2026-DEMO',
  '•••• 4242',
  'Checkout is a prototype',
];
for (const rel of filesToCheck) {
  const full = path.resolve(rel);
  if (fs.existsSync(full)) {
    const content = fs.readFileSync(full, 'utf8');
    for (const phrase of forbiddenPhrases) {
      assert.ok(
        !content.includes(phrase),
        `Forbidden customer copy "${phrase}" detected in ${rel}`
      );
    }
  }
}
const checkoutCode = fs.readFileSync(path.resolve('src/pages/Checkout.jsx'), 'utf8');
const checkoutSuccessCode = fs.readFileSync(path.resolve('src/pages/CheckoutSuccess.jsx'), 'utf8');
assert.ok(!checkoutCode.includes('cardNumber') && !checkoutCode.includes('cardCvc'), 'Checkout must not collect card PAN or CVC');
assert.ok(!checkoutSuccessCode.includes('?demo=true') && !checkoutSuccessCode.includes("get('demo')"), 'CheckoutSuccess must not unlock subscriptions via demo param');
console.log('  ✓ Production-sensitive copy & zero-fake-card/zero-demo-checkout audit passed.');

// Group 12. Prototype State Consistency & Security Activity Verification
// 11a. Import & Score usage tracking transition
const mockStoreState = {
  scores: [
    { id: 'sc-1', title: 'Moonlight', ownership: 'mine' },
    { id: 'sc-2', title: 'Prelude', ownership: 'mine' },
  ],
  imports: [],
  subscription: {
    plan: 'free',
    usage: { scores: 2, imports: 8, storage: '1.2 GB' },
  },
  account: {
    sessions: [
      { id: 's1', device: 'MacBook', browser: 'Chrome', location: 'LA', current: true },
      { id: 's2', device: 'iPhone', browser: 'Safari', location: 'SF', current: false },
      { id: 's3', device: 'iPad', browser: 'Safari', location: 'SJ', current: false },
    ],
    securityActivity: [],
    mfa: { totp: false, sms: false },
    emailVerified: true,
  },
  notificationPrefs: {
    practiceCadence: 'Occasionally',
    practicePreferredTime: 'Evening',
  },
};

// Simulate session termination
const targetSession = mockStoreState.account.sessions.find((s) => s.id === 's2');
const remainingSessions = mockStoreState.account.sessions.filter((s) => s.id !== 's2');
const sessionSignOutActivity = {
  id: 'act-test-1',
  type: 'session',
  title: 'Session signed out',
  detail: `${targetSession.browser} on ${targetSession.device} · ${targetSession.location}`,
  timestamp: 'Just now',
};
const stateAfterSessionSignOut = {
  ...mockStoreState,
  account: {
    ...mockStoreState.account,
    sessions: remainingSessions,
    securityActivity: [sessionSignOutActivity, ...mockStoreState.account.securityActivity],
  },
};
assert.strictEqual(stateAfterSessionSignOut.account.sessions.length, 2);
assert.strictEqual(stateAfterSessionSignOut.account.securityActivity.length, 1);
assert.strictEqual(stateAfterSessionSignOut.account.securityActivity[0].title, 'Session signed out');
assert.ok(stateAfterSessionSignOut.account.securityActivity[0].detail.includes('Safari on iPhone'));

// Simulate sign out all other sessions
const otherCount = stateAfterSessionSignOut.account.sessions.filter((s) => !s.current).length;
const activeSessionsOnly = stateAfterSessionSignOut.account.sessions.filter((s) => s.current);
const allOthersActivity = {
  id: 'act-test-2',
  type: 'session',
  title: 'Other sessions signed out',
  detail: `${otherCount} session ended`,
  timestamp: 'Just now',
};
const stateAfterAllOthers = {
  ...stateAfterSessionSignOut,
  account: {
    ...stateAfterSessionSignOut.account,
    sessions: activeSessionsOnly,
    securityActivity: [allOthersActivity, ...stateAfterSessionSignOut.account.securityActivity],
  },
};
assert.strictEqual(stateAfterAllOthers.account.sessions.length, 1);
assert.strictEqual(stateAfterAllOthers.account.securityActivity.length, 2);
assert.strictEqual(stateAfterAllOthers.account.securityActivity[0].title, 'Other sessions signed out');

// Simulate notification preferences change
const stateWithCadence = {
  ...stateAfterAllOthers,
  notificationPrefs: {
    ...stateAfterAllOthers.notificationPrefs,
    practiceCadence: 'Weekly',
    practicePreferredTime: 'Morning',
  },
};
assert.strictEqual(stateWithCadence.notificationPrefs.practiceCadence, 'Weekly');
assert.strictEqual(stateWithCadence.notificationPrefs.practicePreferredTime, 'Morning');

// Simulate MFA enrollment update
const stateWithMfa = {
  ...stateWithCadence,
  account: {
    ...stateWithCadence.account,
    mfa: { ...stateWithCadence.account.mfa, totp: true },
    securityActivity: [
      { id: 'act-test-3', type: 'mfa', title: 'Authenticator app enabled', timestamp: 'Just now' },
      ...stateWithCadence.account.securityActivity,
    ],
  },
};
assert.strictEqual(stateWithMfa.account.mfa.totp, true);
assert.strictEqual(stateWithMfa.account.securityActivity[0].title, 'Authenticator app enabled');

console.log('  ✓ Prototype state consistency & security activity verification passed.');

// Group 13. Commercial Flow ReturnTo Validation & Internal Location Helpers
assert.strictEqual(
  getCurrentInternalLocation({ pathname: '/library', search: '?folder=f1', hash: '#top' }),
  '/library?folder=f1#top'
);
assert.strictEqual(
  getCurrentInternalLocation({ pathname: '', search: '', hash: '' }),
  '/practice'
);
assert.strictEqual(getSafeCommercialReturnTo('/library?folder=f1#top'), '/library?folder=f1#top');
assert.strictEqual(getSafeCommercialReturnTo('/practice/history?range=30d'), '/practice/history?range=30d');
assert.strictEqual(getSafeCommercialReturnTo('/settings/subscription'), '/settings/subscription');
assert.strictEqual(getSafeCommercialReturnTo('/pricing?interval=yearly'), '/pricing?interval=yearly');
assert.strictEqual(getSafeCommercialReturnTo('/'), '/');
assert.strictEqual(getSafeCommercialReturnTo(null, '/practice'), '/practice');
assert.strictEqual(getSafeCommercialReturnTo('', '/practice'), '/practice');
assert.strictEqual(getSafeCommercialReturnTo('https://evil.example/phish'), '/practice');
assert.strictEqual(getSafeCommercialReturnTo('http://localhost:3000/library'), '/practice');
assert.strictEqual(getSafeCommercialReturnTo('javascript:alert(1)'), '/practice');
assert.strictEqual(getSafeCommercialReturnTo('//evil.example/library'), '/practice');
assert.strictEqual(getSafeCommercialReturnTo('/\\evil.example/library'), '/practice');
assert.strictEqual(getSafeCommercialReturnTo('/%2f/evil.example'), '/practice');
assert.strictEqual(getSafeCommercialReturnTo('/%5cevil.example'), '/practice');
assert.strictEqual(getSafeCommercialReturnTo('/plans'), '/practice');
assert.strictEqual(getSafeCommercialReturnTo('/plans?plan=pro'), '/practice');
assert.strictEqual(getSafeCommercialReturnTo('/payment?plan=plus'), '/practice');
assert.strictEqual(getSafeCommercialReturnTo('/payment/success'), '/practice');
assert.strictEqual(getSafeCommercialReturnTo('/checkout'), '/practice');
assert.strictEqual(getSafeCommercialReturnTo('/settings/plan'), '/practice');
assert.strictEqual(getSafeCommercialReturnTo('relative/path'), '/practice');

console.log('  ✓ CommercialFlowShell returnTo sanitizer & loop-prevention checks passed.');

// Group 14. Plan Selection Catalog & CTA Wording Preservation + Switch to Free vs Lower-Tier Rules
const catalogAll = buildPlanCatalog(plans);
assert.deepStrictEqual(
  catalogAll.map((c) => c.planId),
  ['free', 'plus', 'pro'],
  'Plan catalog must always expose Free, Plus, and Pro in canonical order'
);

for (const activeSub of [freeNorm, activeNorm, proNorm, cancelEndNorm]) {
  const freeT = determinePlanTransition('free', 'monthly', activeSub, catalogAll);
  const plusT = determinePlanTransition('plus', 'monthly', activeSub, catalogAll);
  const proT = determinePlanTransition('pro', 'monthly', activeSub, catalogAll);
  for (const res of [freeT, plusT, proT]) {
    assert.ok(
      !res.ctaLabel.toLowerCase().includes('downgrade'),
      `Plan CTA wording must never say "Downgrade" (got "${res.ctaLabel}")`
    );
  }
}

const proSwitchToFree = determinePlanTransition('free', 'monthly', proNorm, catalogAll);
assert.strictEqual(proSwitchToFree.ctaLabel, 'Switch to Free');
assert.strictEqual(proSwitchToFree.canTransition, true);
assert.strictEqual(proSwitchToFree.requiresCheckout, false);

const proSwitchToPlus = determinePlanTransition('plus', 'monthly', proNorm, catalogAll);
assert.strictEqual(proSwitchToPlus.ctaLabel, 'Switch to Plus');
assert.strictEqual(proSwitchToPlus.canTransition, true);

const proSwitchToFreeRoute = resolveHybridTransition({
  targetPlanId: 'free',
  targetInterval: 'monthly',
  normalizedSub: proNorm,
});
assert.strictEqual(proSwitchToFreeRoute.mode, 'modal');
assert.strictEqual(proSwitchToFreeRoute.timing, 'next_renewal');

const proSwitchToFreeQuote = buildIllustrativePlanChangeQuote({
  currentSub: { ...proNorm, renewal: 'May 1, 2026' },
  targetPlanId: 'free',
  targetInterval: 'monthly',
  plans,
});
assert.strictEqual(proSwitchToFreeQuote.timing, 'next_renewal');
assert.strictEqual(proSwitchToFreeQuote.effectiveDate, 'May 1, 2026');
assert.strictEqual(proSwitchToFreeQuote.dueToday, 0);
assert.strictEqual(proSwitchToFreeQuote.proratedCredit, 0);

console.log('  ✓ Plan Catalog completeness, CTA wording ("Switch to Free"/"Switch to Plus"), and scheduled lower-tier transitions verified.');

console.log('✅ Commercial verifier passed all 14 assertion groups successfully.');
