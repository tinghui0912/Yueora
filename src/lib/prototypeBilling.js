import { plans as canonicalPlans } from './mockData.js';
import {
  buildPlanCatalog,
  determinePlanTransition,
  formatPrice,
  intervalLabel,
  intervalNoun,
  planPrice,
} from './commercial.js';

export const PROTOTYPE_PAYMENT_METHOD = Object.freeze({
  brand: 'Mastercard',
  last4: '4242',
  label: 'Mastercard •••• 4242',
  badge: 'Sample payment method · Prototype only',
});

/**
 * Deterministic mock billing-cycle fixture so illustrative proration quotes remain
 * repeatable in preview and automated tests without fabricating live Stripe periods.
 */
export const PROTOTYPE_BILLING_CYCLE_FIXTURE = Object.freeze({
  cycleDays: 30,
  daysRemaining: 18,
  unusedRatio: 0.6,
  defaultRenewalDate: 'Nov 15, 2026',
});

function roundCents(val) {
  return Math.round(Number(val || 0) * 100) / 100;
}

function addOneYearToDisplayDate(dateStr) {
  if (typeof dateStr !== 'string') return dateStr;
  const match = dateStr.match(/\b(20\d{2})\b/);
  if (!match) return dateStr;
  return dateStr.replace(match[1], String(Number(match[1]) + 1));
}

export function formatCurrencyAmount(amount) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return '$0.00';
  return `$${num.toFixed(2)}`;
}

/**
 * Resolves development-only subscription preview presets (?state=... and ?pm=none).
 * Strictly gated behind `import.meta.env.DEV` so production sessions never accept URL overrides.
 *
 * @param {Record<string, any> | null | undefined} rawSubscription
 * @param {string} [searchOverride]
 */
export function resolveDevSubscriptionPreview(rawSubscription, searchOverride) {
  const isDev = Boolean(import.meta.env && import.meta.env.DEV);
  if (!isDev || (typeof window === 'undefined' && typeof searchOverride !== 'string')) {
    return {
      subscription: rawSubscription,
      isLoading: false,
      isPreview: false,
      previewStateParam: null,
      previewPmNone: false,
    };
  }

  const search = typeof searchOverride === 'string' ? searchOverride : window.location.search;
  const params = new URLSearchParams(search || '');
  const stateParam = params.get('state');
  const pmParam = params.get('pm');
  const fixtureParam = params.get('fixture');
  const previewPmNone = pmParam === 'none' || fixtureParam === 'no-payment-method';

  if (!stateParam) {
    return {
      subscription: rawSubscription,
      isLoading: false,
      isPreview: previewPmNone,
      previewStateParam: null,
      previewPmNone,
    };
  }

  const baseUsage = rawSubscription?.usage || { imports: 1, storage: '42 MB' };
  const presets = {
    loading: { subscription: null, isLoading: true },
    unavailable: { subscription: { status: 'unavailable' }, isLoading: false },
    free: {
      subscription: {
        plan: 'free',
        status: 'free',
        billingInterval: null,
        renewal: null,
        cancelAt: null,
        pendingPlan: null,
        pendingBillingInterval: null,
        pendingEffectiveAt: null,
        usage: baseUsage,
      },
      isLoading: false,
    },
    plus: {
      subscription: {
        plan: 'plus',
        status: 'active',
        billingInterval: 'monthly',
        renewal: 'May 1, 2026',
        cancelAt: null,
        pendingPlan: null,
        pendingBillingInterval: null,
        pendingEffectiveAt: null,
        usage: baseUsage,
      },
      isLoading: false,
    },
    active: {
      subscription: {
        plan: 'plus',
        status: 'active',
        billingInterval: 'monthly',
        renewal: 'May 1, 2026',
        cancelAt: null,
        pendingPlan: null,
        pendingBillingInterval: null,
        pendingEffectiveAt: null,
        usage: baseUsage,
      },
      isLoading: false,
    },
    pro: {
      subscription: {
        plan: 'pro',
        status: 'active',
        billingInterval: 'monthly',
        renewal: 'May 1, 2026',
        cancelAt: null,
        pendingPlan: null,
        pendingBillingInterval: null,
        pendingEffectiveAt: null,
        usage: baseUsage,
      },
      isLoading: false,
    },
    trialing: {
      subscription: {
        plan: 'plus',
        status: 'trialing',
        billingInterval: 'monthly',
        trialEndsAt: 'May 8, 2026',
        renewal: 'May 8, 2026',
        usage: baseUsage,
      },
      isLoading: false,
    },
    cancel_at_period_end: {
      subscription: {
        plan: 'plus',
        status: 'cancel_at_period_end',
        billingInterval: 'monthly',
        cancelAt: 'May 1, 2026',
        renewal: 'May 1, 2026',
        pendingPlan: 'free',
        pendingBillingInterval: 'monthly',
        pendingEffectiveAt: 'May 1, 2026',
        usage: baseUsage,
      },
      isLoading: false,
    },
    cancelling: {
      subscription: {
        plan: 'plus',
        status: 'cancel_at_period_end',
        billingInterval: 'monthly',
        cancelAt: 'May 1, 2026',
        renewal: 'May 1, 2026',
        pendingPlan: 'free',
        pendingBillingInterval: 'monthly',
        pendingEffectiveAt: 'May 1, 2026',
        usage: baseUsage,
      },
      isLoading: false,
    },
    past_due: {
      subscription: {
        plan: 'plus',
        status: 'past_due',
        billingInterval: 'monthly',
        renewal: 'May 1, 2026',
        usage: baseUsage,
      },
      isLoading: false,
    },
    unpaid: {
      subscription: {
        plan: 'plus',
        status: 'unpaid',
        billingInterval: 'monthly',
        renewal: null,
        usage: baseUsage,
      },
      isLoading: false,
    },
    canceled: {
      subscription: {
        plan: 'plus',
        status: 'canceled',
        billingInterval: 'monthly',
        renewal: null,
        usage: baseUsage,
      },
      isLoading: false,
    },
    incomplete: {
      subscription: {
        plan: 'plus',
        status: 'incomplete',
        billingInterval: 'monthly',
        renewal: null,
        usage: baseUsage,
      },
      isLoading: false,
    },
    incomplete_expired: {
      subscription: {
        plan: 'plus',
        status: 'incomplete_expired',
        billingInterval: 'monthly',
        renewal: null,
        usage: baseUsage,
      },
      isLoading: false,
    },
    paused: {
      subscription: {
        plan: 'plus',
        status: 'paused',
        billingInterval: 'monthly',
        renewal: null,
        usage: baseUsage,
      },
      isLoading: false,
    },
  };

  const preset = presets[stateParam.toLowerCase()];
  if (!preset) {
    return {
      subscription: rawSubscription,
      isLoading: false,
      isPreview: previewPmNone,
      previewStateParam: null,
      previewPmNone,
    };
  }
  return {
    ...preset,
    isPreview: true,
    previewStateParam: stateParam.toLowerCase(),
    previewPmNone,
  };
}

/**
 * Simulates checking whether an existing prototype user has a sample reusable payment method.
 * Never returns real card numbers or billing credentials.
 */
export function hasReusablePrototypePaymentMethod(
  normalizedSub,
  options = {}
) {
  if (!normalizedSub?.hasPaidAccess) {
    return {
      hasMethod: false,
      method: null,
      reason: 'First-time paid subscriptions require Checkout.',
    };
  }

  const search =
    typeof options.search === 'string'
      ? options.search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  const params = new URLSearchParams(search || '');
  const isDev = Boolean(import.meta.env && import.meta.env.DEV);
  const missingByDevFlag =
    isDev &&
    (params.get('pm') === 'none' || params.get('fixture') === 'no-payment-method');

  if (options.forceMissing === true || missingByDevFlag || options.demoHasPaymentMethod === false) {
    return {
      hasMethod: false,
      method: null,
      reason: 'No sample reusable payment method available for immediate upgrade.',
    };
  }

  return {
    hasMethod: true,
    method: PROTOTYPE_PAYMENT_METHOD,
    reason: null,
  };
}

/**
 * Resolves whether a requested transition routes to Flow A (`/payment` Checkout) or
 * Flow B (in-app `PlanChangeConfirmationModal`).
 */
export function resolveHybridTransition({
  targetPlanId,
  targetInterval,
  normalizedSub,
  catalog = buildPlanCatalog(),
  paymentMethodOptions = {},
}) {
  const transition = determinePlanTransition(targetPlanId, targetInterval, normalizedSub, catalog);
  if (!transition.canTransition) {
    return {
      ...transition,
      mode: 'disabled',
      changeKind: null,
      timing: null,
      paymentMethod: null,
    };
  }

  // First-time paid or canceled reactivation -> Checkout (/payment)
  if (transition.requiresCheckout) {
    return {
      ...transition,
      mode: 'checkout',
      changeKind: 'purchase',
      timing: 'after_checkout',
      paymentMethod: null,
    };
  }

  // Same-tier interval change -> Monthly -> Yearly prepays 1 year starting at next renewal; Yearly -> Monthly schedules at renewal
  if (normalizedSub?.planId && targetPlanId === normalizedSub.planId) {
    const currentInt = normalizedSub?.billingInterval || 'monthly';
    if (currentInt === 'monthly' && targetInterval === 'yearly') {
      const pmCheck = hasReusablePrototypePaymentMethod(normalizedSub, paymentMethodOptions);
      if (!pmCheck.hasMethod) {
        return {
          ...transition,
          requiresCheckout: true,
          mode: 'checkout',
          changeKind: 'interval_change',
          timing: 'after_checkout',
          paymentMethod: null,
          fallbackReason: pmCheck.reason,
        };
      }
      return {
        ...transition,
        requiresCheckout: false,
        mode: 'modal',
        changeKind: 'interval_change',
        timing: 'next_renewal',
        paymentMethod: pmCheck.method,
      };
    }
    return {
      ...transition,
      requiresCheckout: false,
      mode: 'modal',
      changeKind: 'interval_change',
      timing: 'next_renewal',
      paymentMethod: null,
    };
  }

  // Tier upgrade from paid tier -> checks reusable sample payment method
  if (transition.actionType === 'upgrade') {
    const pmCheck = hasReusablePrototypePaymentMethod(normalizedSub, paymentMethodOptions);
    if (!pmCheck.hasMethod) {
      return {
        ...transition,
        requiresCheckout: true,
        mode: 'checkout',
        changeKind: 'upgrade',
        timing: 'after_checkout',
        paymentMethod: null,
        fallbackReason: pmCheck.reason,
      };
    }
    return {
      ...transition,
      requiresCheckout: false,
      mode: 'modal',
      changeKind: 'upgrade',
      timing: 'immediate',
      paymentMethod: pmCheck.method,
    };
  }

  // Downgrade (Pro -> Plus, Paid -> Free, Canceled -> Free)
  if (normalizedSub?.status === 'canceled' || normalizedSub?.status === 'incomplete_expired') {
    return {
      ...transition,
      mode: 'checkout',
      changeKind: 'downgrade',
      timing: 'immediate',
      paymentMethod: null,
    };
  }

  const requiresScheduledYearlyPrepurchase =
    (normalizedSub?.billingInterval || 'monthly') === 'monthly' &&
    targetInterval === 'yearly' &&
    targetPlanId !== 'free';

  if (requiresScheduledYearlyPrepurchase) {
    const pmCheck = hasReusablePrototypePaymentMethod(normalizedSub, paymentMethodOptions);
    if (!pmCheck.hasMethod) {
      return {
        ...transition,
        requiresCheckout: true,
        mode: 'checkout',
        changeKind: 'downgrade',
        timing: 'after_checkout',
        paymentMethod: null,
        fallbackReason: pmCheck.reason,
      };
    }
    return {
      ...transition,
      requiresCheckout: false,
      mode: 'modal',
      changeKind: 'downgrade',
      timing: 'next_renewal',
      paymentMethod: pmCheck.method,
    };
  }

  return {
    ...transition,
    requiresCheckout: false,
    mode: 'modal',
    changeKind: 'downgrade',
    timing: 'next_renewal',
    paymentMethod: null,
  };
}

/**
 * Generates an explicit illustrative prototype quote for in-app Plan Change Confirmation.
 * Never claims authoritative Stripe proration or tax calculations.
 */
export function buildIllustrativePlanChangeQuote({
  currentSub,
  targetPlanId,
  targetInterval,
  plans = canonicalPlans,
}) {
  const catalog = buildPlanCatalog(plans);
  const currentId = currentSub?.planId || 'free';
  const currentInterval = currentSub?.billingInterval || 'monthly';
  const safeTargetInterval = targetInterval === 'yearly' ? 'yearly' : 'monthly';

  const currentEntry = catalog.find((c) => c.planId === currentId);
  const targetEntry = catalog.find((c) => c.planId === targetPlanId);
  const currentPlanObj = plans?.[currentId] || canonicalPlans?.[currentId] || canonicalPlans.free;
  const targetPlanObj = plans?.[targetPlanId] || canonicalPlans?.[targetPlanId] || canonicalPlans.plus;

  const currentPrice = planPrice(currentPlanObj, currentInterval);
  const targetPrice = planPrice(targetPlanObj, safeTargetInterval);

  const isSamePlanIntervalChange = currentId === targetPlanId && safeTargetInterval !== currentInterval;
  const currentOrder = currentEntry?.displayOrder ?? 0;
  const targetOrder = targetEntry?.displayOrder ?? 0;
  const changeKind = isSamePlanIntervalChange
    ? 'interval_change'
    : targetOrder > currentOrder
      ? 'upgrade'
      : 'downgrade';

  const isImmediate = changeKind === 'upgrade';
  const timing = isImmediate ? 'immediate' : 'next_renewal';
  const isScheduledYearlyPrepurchase =
    !isImmediate &&
    currentInterval === 'monthly' &&
    safeTargetInterval === 'yearly' &&
    targetPlanId !== 'free';
  const requiresPayment = isImmediate || isScheduledYearlyPrepurchase;

  const currentPeriodEnd = currentSub?.renewal || PROTOTYPE_BILLING_CYCLE_FIXTURE.defaultRenewalDate;
  const nextRenewalDate =
    isScheduledYearlyPrepurchase ? addOneYearToDisplayDate(currentPeriodEnd) : currentPeriodEnd;

  // Upgrades take effect immediately and credit unused days from the current cycle.
  // Downgrades and same-tier monthly->yearly renewals keep current benefits until period end with zero refund/proration.
  const proratedCredit =
    isImmediate && currentPrice > 0
      ? roundCents(currentPrice * PROTOTYPE_BILLING_CYCLE_FIXTURE.unusedRatio)
      : 0;

  const dueToday = isImmediate
    ? Math.max(0, roundCents(targetPrice - proratedCredit))
    : isScheduledYearlyPrepurchase
      ? targetPrice
      : 0;

  const effectiveDate = isImmediate ? 'Immediately upon confirmation' : currentPeriodEnd;
  const nextBillingAmount = targetPrice;

  const confirmButtonLabel =
    requiresPayment
      ? 'Pay now'
      : changeKind === 'downgrade'
        ? 'Confirm'
        : 'Confirm billing change';

  return {
    isPrototype: true,
    quoteType: 'illustrative',
    disclaimer: 'Illustrative estimate — actual billing calculations are not connected in this prototype.',
    taxStatus: 'Tax calculation is not connected in this prototype',
    changeKind,
    timing,
    requiresPayment,
    confirmButtonLabel,
    effectiveDate,
    nextRenewalDate,
    nextBillingAmount,
    formattedNextBillingAmount:
      targetPrice === 0
        ? '$0.00 (Free)'
        : `${formatCurrencyAmount(targetPrice)} / ${intervalNoun(safeTargetInterval)}`,
    targetPrice,
    formattedTargetPrice: `${formatCurrencyAmount(targetPrice)} / ${intervalNoun(safeTargetInterval)}`,
    proratedCredit,
    formattedProratedCredit: formatCurrencyAmount(proratedCredit),
    dueToday,
    formattedDueToday: formatCurrencyAmount(dueToday),
    paymentMethod: requiresPayment ? PROTOTYPE_PAYMENT_METHOD : null,
    cycleFixture: PROTOTYPE_BILLING_CYCLE_FIXTURE,
    currentPlan: {
      planId: currentId,
      name: currentPlanObj.name,
      interval: currentInterval,
      intervalLabel: currentId === 'free' ? 'Monthly' : intervalLabel(currentInterval),
      price: currentPrice,
      formattedPrice: currentPrice === 0 ? '$0' : `${formatPrice(currentPrice)} / ${intervalNoun(currentInterval)}`,
      features: currentEntry?.features || [],
    },
    targetPlan: {
      planId: targetPlanId,
      name: targetPlanObj.name,
      interval: safeTargetInterval,
      intervalLabel: targetPlanId === 'free' ? 'Free' : intervalLabel(safeTargetInterval),
      price: targetPrice,
      formattedPrice: targetPrice === 0 ? '$0' : `${formatPrice(targetPrice)} / ${intervalNoun(safeTargetInterval)}`,
      features: targetEntry?.features || [],
    },
  };
}
