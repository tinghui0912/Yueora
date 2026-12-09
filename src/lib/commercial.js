import {
  plans as canonicalPlans,
  practiceActivities as seedPracticeActivities,
  savedPerformances as seedSavedPerformances,
  teamMembers as seedTeamMembers,
} from './mockData.js';

const clone = (v) => (typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)));

/**
 * Commercial helpers — one place for prices, intervals and checkout URLs.
 *
 * Prices always come from the plans data in the prototype store (seeded from
 * mockData). No component holds its own copy of a price.
 */

export const INTERVALS = ['monthly', 'yearly'];
export const PLAN_ORDER = ['free', 'plus', 'pro'];

export const PLAN_CATALOG_META = {
  free: {
    displayOrder: 0,
    eyebrow: 'Starter',
    badge: null,
    description: 'A personal starter library to begin your musical journey calmly.',
  },
  plus: {
    displayOrder: 1,
    eyebrow: 'Regular Musician',
    badge: 'Most Popular',
    description: 'For active players who build a solid repertoire and value practice insights.',
  },
  pro: {
    displayOrder: 2,
    eyebrow: 'Devoted Repertoire',
    badge: 'Unlimited',
    description: 'For devoted musicians who play regularly, preserve takes, and archive recordings.',
  },
};

/**
 * Builds the canonical shared Plan Catalog from the unified `plans` source of truth.
 * Guarantees `/pricing`, `/plans`, Landing Preview, and `/checkout` never duplicate pricing.
 *
 * @param {Record<string, any>} [customPlans=canonicalPlans]
 */
export function buildPlanCatalog(customPlans = canonicalPlans) {
  const source = customPlans && typeof customPlans === 'object' ? customPlans : canonicalPlans;
  return PLAN_ORDER.map((planId, idx) => {
    const raw = source?.[planId] || canonicalPlans?.[planId] || null;
    const meta = PLAN_CATALOG_META[planId] || { displayOrder: idx, eyebrow: 'Plan', badge: null, description: '' };
    const hasValidPricing =
      raw &&
      typeof raw.priceMonthly === 'number' &&
      Number.isFinite(raw.priceMonthly) &&
      typeof raw.priceYearly === 'number' &&
      Number.isFinite(raw.priceYearly);

    if (!raw || !hasValidPricing) {
      return {
        planId,
        id: planId,
        name: raw?.name || planId,
        description: meta.description,
        eyebrow: meta.eyebrow,
        badge: meta.badge,
        price: { monthly: null, yearly: null },
        currency: 'USD',
        billingIntervals: INTERVALS,
        features: [],
        entitlements: {},
        usageLimits: { scores: null, imports: null, storage: null },
        displayOrder: meta.displayOrder,
        availability: 'unavailable',
        raw: null,
      };
    }

    const features = [
      `${raw.scores} in your library`,
      raw.imports,
      `${raw.storage} storage`,
      `${raw.sharing} sharing`,
      raw.practice ? 'Acoustic score listener & practice stand' : null,
      raw.analytics ? 'Practice insights & progress journal' : null,
      raw.export ? 'Full recording downloads' : null,
    ].filter(Boolean);

    return {
      planId,
      id: raw.id || planId,
      name: raw.name,
      description: meta.description,
      eyebrow: meta.eyebrow,
      badge: meta.badge,
      price: {
        monthly: raw.priceMonthly,
        yearly: raw.priceYearly,
      },
      currency: 'USD',
      billingIntervals: INTERVALS,
      features,
      entitlements: {
        scores: raw.scores,
        imports: raw.imports,
        storage: raw.storage,
        sharing: raw.sharing,
        analytics: Boolean(raw.analytics),
        export: Boolean(raw.export),
        practice: Boolean(raw.practice),
      },
      usageLimits: {
        scores: raw.scores,
        imports: raw.imports,
        storage: raw.storage,
      },
      displayOrder: meta.displayOrder,
      availability: 'available',
      raw,
    };
  });
}

/**
 * Determines purchase eligibility and Upgrade / Switch / Downgrade action from catalog displayOrder
 * and normalized subscription state (never from alphabetical sorting).
 *
 * @param {string} targetPlanId
 * @param {'monthly' | 'yearly'} targetInterval
 * @param {{ status: string, planId: string | null, billingInterval: 'monthly' | 'yearly' | null }} normalizedSub
 * @param {ReturnType<typeof buildPlanCatalog>} [catalog]
 */
export function determinePlanTransition(
  targetPlanId,
  targetInterval,
  normalizedSub,
  catalog = buildPlanCatalog()
) {
  const targetEntry = catalog.find((item) => item.planId === targetPlanId);
  if (!targetEntry || targetEntry.availability !== 'available') {
    return {
      actionType: 'unavailable',
      ctaLabel: 'Unavailable',
      isCurrent: false,
      canTransition: false,
      requiresCheckout: false,
    };
  }

  if (!normalizedSub || normalizedSub.status === 'loading' || normalizedSub.status === 'unavailable') {
    return {
      actionType: 'unavailable',
      ctaLabel: 'Plan unavailable',
      isCurrent: false,
      canTransition: false,
      requiresCheckout: false,
    };
  }

  const normalizedTargetInterval = targetInterval === 'yearly' ? 'yearly' : 'monthly';
  const currentEntry = normalizedSub.planId
    ? catalog.find((item) => item.planId === normalizedSub.planId)
    : null;

  if (normalizedSub.status === 'canceled' || normalizedSub.status === 'incomplete_expired') {
    if (targetPlanId === 'free') {
      return {
        actionType: 'choose',
        ctaLabel: 'Continue with Free',
        isCurrent: false,
        canTransition: true,
        requiresCheckout: false,
      };
    }
    return {
      actionType: 'choose',
      ctaLabel: `Choose ${targetEntry.name}`,
      isCurrent: false,
      canTransition: true,
      requiresCheckout: true,
    };
  }

  if (normalizedSub.status === 'free' || normalizedSub.planId === 'free') {
    if (targetPlanId === 'free') {
      return {
        actionType: 'current',
        ctaLabel: 'Current plan',
        isCurrent: true,
        canTransition: false,
        requiresCheckout: false,
      };
    }
    return {
      actionType: 'upgrade',
      ctaLabel: `Upgrade to ${targetEntry.name}`,
      isCurrent: false,
      canTransition: true,
      requiresCheckout: true,
    };
  }

  const currentOrder = currentEntry?.displayOrder ?? -1;
  const targetOrder = targetEntry.displayOrder;

  if (targetPlanId === normalizedSub.planId) {
    const activeInterval = normalizedSub.billingInterval || 'monthly';
    if (targetPlanId !== 'free' && normalizedTargetInterval !== activeInterval) {
      return {
        actionType: 'switch',
        ctaLabel: `Switch to ${intervalLabel(normalizedTargetInterval)}`,
        isCurrent: false,
        canTransition: true,
        requiresCheckout: false,
      };
    }
    return {
      actionType: 'current',
      ctaLabel: 'Current plan',
      isCurrent: true,
      canTransition: false,
      requiresCheckout: false,
    };
  }

  if (targetOrder > currentOrder) {
    return {
      actionType: 'upgrade',
      ctaLabel: `Upgrade to ${targetEntry.name}`,
      isCurrent: false,
      canTransition: true,
      requiresCheckout: false,
    };
  }

  if (targetPlanId === 'free') {
    return {
      actionType: 'downgrade',
      ctaLabel: 'Downgrade to Free',
      isCurrent: false,
      canTransition: true,
      requiresCheckout: false,
    };
  }

  return {
    actionType: 'switch',
    ctaLabel: `Switch to ${targetEntry.name}`,
    isCurrent: false,
    canTransition: true,
    requiresCheckout: false,
  };
}

export function intervalLabel(interval) {
  return interval === 'yearly' ? 'Yearly' : 'Monthly';
}

export function intervalNoun(interval) {
  return interval === 'yearly' ? 'year' : 'month';
}

/** The amount actually charged for one billing period. */
export function planPrice(plan, interval) {
  if (!plan) return 0;
  return interval === 'yearly' ? plan.priceYearly : plan.priceMonthly;
}

/** Whole dollars, e.g. "$60". */
export function formatPrice(amount) {
  return `$${Number(amount || 0)}`;
}

/** e.g. "$6 / month" */
export function priceLine(plan, interval) {
  return `${formatPrice(planPrice(plan, interval))} / ${intervalNoun(interval)}`;
}

export function monthlyEquivalent(plan, interval) {
  const price = planPrice(plan, interval);
  if (interval !== 'yearly') return price;
  return Math.round((price / 12) * 100) / 100;
}

/** Savings of the yearly price against 12 monthly payments, as a percentage. */
export function yearlySavingPercent(plan) {
  if (!plan || !plan.priceMonthly) return 0;
  const full = plan.priceMonthly * 12;
  return Math.round(((full - plan.priceYearly) / full) * 100);
}

export function checkoutPath(planId, interval) {
  return `/checkout?plan=${encodeURIComponent(planId)}&interval=${encodeURIComponent(interval)}`;
}

/**
 * Validates the checkout query against the real plan definitions.
 * A free plan or an unknown interval is not purchasable.
 */
export function readCheckoutQuery(search, plans) {
  const params = new URLSearchParams(search || '');
  const planId = params.get('plan') || '';
  const interval = params.get('interval') || 'monthly';
  const plan = plans?.[planId];
  if (!plan) return { planId, interval, plan: null, reason: 'That plan could not be found.' };
  if (planId === 'free') return { planId, interval, plan, reason: 'The Free plan does not need a checkout.' };
  if (!INTERVALS.includes(interval)) return { planId, interval, plan, reason: 'That billing interval is not available.' };
  return { planId, interval, plan, reason: null };
}

/**
 * Production Zustand persistence migration logic (v8 -> v9+).
 * Pure state transition function consumed by prototypeStore persist.migrate.
 */
export function migratePrototypeState(persistedState, version) {
  const raw = (persistedState && typeof persistedState === 'object') ? persistedState : {};
  /** @type {Record<string, any>} */
  const merged = { ...raw };

  // Ensure canonical product plans (free, plus, pro) are always synchronized
  merged.plans = {
    ...(merged.plans || {}),
    ...canonicalPlans,
  };

  if (!Array.isArray(merged.performanceComments)) merged.performanceComments = [];
  if (merged.notificationPrefs) {
    if (!merged.notificationPrefs.performances) merged.notificationPrefs.performances = { inApp: true, email: true };
    if (!merged.notificationPrefs.comments) merged.notificationPrefs.comments = { inApp: true, email: true };
  }
  if (Array.isArray(merged.savedPerformances)) {
    merged.savedPerformances = merged.savedPerformances.map((p) => ({
      allowComments: true,
      sharedCommenters: [],
      positionTimeline: null,
      ...p,
    }));
  }
  if (!merged.invitations) merged.invitations = [];
  if (!merged.revokedShareTokens) merged.revokedShareTokens = [];
  if (!merged.sharing) merged.sharing = {};
  if (!Array.isArray(merged.practiceActivities)) merged.practiceActivities = clone(seedPracticeActivities);
  if (!Array.isArray(merged.savedPerformances)) merged.savedPerformances = clone(seedSavedPerformances);
  if (!Array.isArray(merged.teamMembers)) merged.teamMembers = clone(seedTeamMembers);
  delete merged.practiceSessions;
  delete merged.practicePerformances;
  if (Array.isArray(merged.practiceActivities)) {
    merged.practiceActivities = merged.practiceActivities.map((a) => {
      const { visibility, sharedWith, teamId, ...rest } = a;
      return rest;
    });
  }
  if (Array.isArray(merged.savedPerformances)) {
    merged.savedPerformances = merged.savedPerformances
      .filter((p) => !!p.fileUri)
      .map(({ mediaRef, ...rest }) => rest);
  }
  if (!merged.preflight) merged.preflight = { modelReady: false, micGranted: false, midiConnected: false, cameraGranted: false };
  if (merged.subscription && merged.subscription.renewal === 'Sep 15, 2026') {
    merged.subscription.renewal = 'Nov 15, 2026';
  }
  // Remove any legacy local mock card / client-crafted fake invoice records from persisted state
  if (merged.subscription && merged.subscription.payment) {
    merged.subscription.payment = null;
  }
  if (Array.isArray(merged.billingHistory)) {
    merged.billingHistory = merged.billingHistory.filter((item) => !item?.demo && !String(item?.invoice || '').startsWith('YUE-2026-'));
  }
  if (Array.isArray(merged.scores)) {
    merged.scores = merged.scores.map((s) => {
      if (s.id === 'gymnopedie-1' && !s.savedPermission) {
        return { ...s, savedPermission: { canPractice: true, canDownload: true } };
      }
      if (s.ownership === 'shared' && !s.permissions) {
        return { ...s, permissions: { practice: true, download: s.permission === 'Can edit' } };
      }
      return s;
    });
  }
  if (merged.sharing) {
    for (const [sid, sh] of Object.entries(merged.sharing)) {
      if (sh.link && !sh.link.token) {
        sh.link.token = null;
        sh.link.createdAt = null;
        sh.link.expiresAt = null;
      }
    }
  }

  if (merged.account) {
    if (!merged.account.displayName) merged.account.displayName = 'You';
    if (!merged.account.provider) merged.account.provider = 'email';
    if (merged.account.emailVerified === undefined) merged.account.emailVerified = true;
    if (!Array.isArray(merged.account.sessions)) {
      merged.account.sessions = [
        { id: 's1', device: 'MacBook Pro', browser: 'Chrome', location: 'Los Angeles, CA', current: true, lastActive: 'Active now' },
        { id: 's2', device: 'iPhone 15', browser: 'Safari', location: 'San Francisco, CA', current: false, lastActive: '2 days ago' },
        { id: 's3', device: 'iPad Air', browser: 'Safari', location: 'San Jose, CA', current: false, lastActive: '5 days ago' },
      ];
    }
    if (!Array.isArray(merged.account.securityActivity)) {
      merged.account.securityActivity = [
        { id: 'act-1', type: 'signin', title: 'New sign-in', detail: 'Chrome on macOS · Los Angeles, CA', timestamp: 'Today · 10:24 AM' },
        { id: 'act-2', type: 'password', title: 'Password updated', detail: 'Primary account password', timestamp: 'Yesterday' },
        { id: 'act-3', type: 'mfa', title: 'MFA enrolled', detail: 'Authenticator app enrolled', timestamp: 'Nov 8, 2026' },
      ];
    }
    if (!merged.account.mfa) {
      merged.account.mfa = { totp: false, sms: false, phone: null };
    }
  }

  return merged;
}
