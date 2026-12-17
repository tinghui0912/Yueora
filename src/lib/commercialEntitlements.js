import { plans as canonicalPlans } from './mockData.js';

/**
 * Commercial entitlements and quota helpers.
 *
 * Single source of truth: all capabilities and quotas derive directly from the
 * canonical plan definitions. No entitlement values are duplicated here.
 */

export function normalizePlanId(planOrId) {
  if (!planOrId) return 'free';
  if (typeof planOrId === 'string') return planOrId.toLowerCase();
  return planOrId.id?.toLowerCase() || 'free';
}

export function resolvePlan(planOrId, customPlans = canonicalPlans) {
  if (planOrId && typeof planOrId === 'object' && planOrId.scores !== undefined) {
    return planOrId;
  }
  const id = normalizePlanId(planOrId);
  return customPlans?.[id] || canonicalPlans?.[id] || canonicalPlans?.free;
}

export function canUsePracticeInsights(planOrId, customPlans = canonicalPlans) {
  const plan = resolvePlan(planOrId, customPlans);
  return Boolean(plan?.analytics);
}

export function canInviteEditors(planOrId, customPlans = canonicalPlans) {
  const plan = resolvePlan(planOrId, customPlans);
  return plan?.sharing === 'View & edit';
}

export function canDownloadRecording(planOrId, customPlans = canonicalPlans) {
  const plan = resolvePlan(planOrId, customPlans);
  return Boolean(plan?.export);
}

export function getScoreQuota(planOrId, customPlans = canonicalPlans) {
  const plan = resolvePlan(planOrId, customPlans);
  const raw = plan?.scores || '5 scores';
  if (/unlimited/i.test(raw)) {
    return { limit: Infinity, label: 'Unlimited', isUnlimited: true };
  }
  const match = raw.match(/\d+/);
  const limit = match ? parseInt(match[0], 10) : 5;
  return { limit, label: raw, isUnlimited: false };
}

export function getImportQuota(planOrId, customPlans = canonicalPlans) {
  const plan = resolvePlan(planOrId, customPlans);
  const raw = plan?.imports || '10 imports / month';
  if (/unlimited/i.test(raw)) {
    return { limit: Infinity, label: 'Unlimited', isUnlimited: true };
  }
  const match = raw.match(/\d+/);
  const limit = match ? parseInt(match[0], 10) : 10;
  return { limit, label: raw, isUnlimited: false };
}

export function getStorageQuota(planOrId, customPlans = canonicalPlans) {
  const plan = resolvePlan(planOrId, customPlans);
  const raw = plan?.storage || '500 MB';
  const match = raw.match(/([\d.]+)\s*(GB|MB)/i);
  let bytes = 0;
  if (match) {
    const val = parseFloat(match[1]);
    const unit = match[2].toUpperCase();
    bytes = unit === 'GB' ? val * 1024 * 1024 * 1024 : val * 1024 * 1024;
  }
  return { limit: raw, bytes, label: raw };
}

/**
 * Normalizes a storage string (e.g. '500 MB', '1.2 GB', '10 GB') to integer bytes.
 */
export function parseStorageToBytes(storageStr) {
  if (typeof storageStr === 'number') return storageStr;
  if (!storageStr || typeof storageStr !== 'string') return 0;
  const match = storageStr.match(/([\d.]+)\s*(GB|MB|KB|B)/i);
  if (!match) return 0;
  const val = parseFloat(match[1]);
  const unit = match[2].toUpperCase();
  if (unit === 'GB') return Math.round(val * 1024 * 1024 * 1024);
  if (unit === 'MB') return Math.round(val * 1024 * 1024);
  if (unit === 'KB') return Math.round(val * 1024);
  return Math.round(val);
}

/**
 * Canonical storage usage state derivation.
 * Compares normalized bytes, computing exact ratios and threshold states.
 */
export function getStorageUsageState(usageStrOrBytes, planOrId, customPlans = canonicalPlans) {
  const quota = getStorageQuota(planOrId, customPlans);
  const usedBytes = parseStorageToBytes(usageStrOrBytes);
  const totalBytes = quota.bytes;
  const ratio = totalBytes > 0 ? usedBytes / totalBytes : 0;
  const percentage = Math.round(ratio * 100);
  const isAtLimit = ratio >= 1.0;
  const isNearLimit = !isAtLimit && ratio >= 0.8;
  return {
    usedBytes,
    totalBytes,
    ratio,
    percentage,
    isNearLimit,
    isAtLimit,
    status: isAtLimit ? 'at_limit' : isNearLimit ? 'near_limit' : 'normal',
  };
}

/**
 * Live repertoire scores: all active scores not in Trash.
 */
export function getLiveScores(scores = []) {
  if (!Array.isArray(scores)) return [];
  return scores.filter((s) => s && s.ownership !== 'trash');
}

/**
 * Checks whether an import currently reserves a future repertoire slot.
 * Pending imports in 'processing' or 'needs_review' reserve capacity unless
 * their score already exists in live scores.
 */
export function isImportReservingScore(imp, liveScores = []) {
  if (!imp) return false;
  if (imp.status !== 'processing' && imp.status !== 'needs_review') return false;
  if (imp.scoreId && liveScores.some((s) => s.id === imp.scoreId && s.ownership !== 'trash')) {
    return false;
  }
  return true;
}

/**
 * Returns the count of pending score-producing imports reserving capacity.
 */
export function getReservedScoreCount(imports = [], liveScores = []) {
  if (!Array.isArray(imports)) return 0;
  return imports.filter((i) => isImportReservingScore(i, liveScores)).length;
}

/**
 * Single source of truth for effective repertoire usage:
 * live repertoire scores + pending score-producing imports.
 * @param {any} [stateOrScores]
 * @param {any[]} [maybeImports]
 */
export function getEffectiveScoreUsage(stateOrScores, maybeImports = []) {
  let scoresList = [];
  let importsList = [];

  if (Array.isArray(stateOrScores)) {
    scoresList = stateOrScores;
    importsList = maybeImports;
  } else if (stateOrScores && typeof stateOrScores === 'object') {
    const stateObj = /** @type {Record<string, any>} */ (stateOrScores);
    scoresList = stateObj.scores || [];
    importsList = stateObj.imports || [];
  }

  const live = getLiveScores(scoresList);
  const liveCount = live.length;
  const reservedCount = getReservedScoreCount(importsList, live);
  return {
    liveCount,
    reservedCount,
    effectiveCount: liveCount + reservedCount,
  };
}

/**
 * Quota invariant guards for creation, duplication, and restoration.
 */
export function canCreateOrImportScore(scores = [], imports = [], planOrId, customPlans = canonicalPlans) {
  const quota = getScoreQuota(planOrId, customPlans);
  if (quota.isUnlimited) return true;
  const { effectiveCount } = getEffectiveScoreUsage(scores, imports);
  return effectiveCount < quota.limit;
}

export function canDuplicateScore(scores = [], imports = [], planOrId, customPlans = canonicalPlans) {
  return canCreateOrImportScore(scores, imports, planOrId, customPlans);
}

export function canRestoreScore(scores = [], imports = [], planOrId, customPlans = canonicalPlans) {
  return canCreateOrImportScore(scores, imports, planOrId, customPlans);
}

/**
 * Canonical normalized internal subscription states prepared for Stripe Webhook & Portal parity.
 */
export const SUBSCRIPTION_STATUSES = /** @type {const} */ ([
  'free',
  'trialing',
  'active',
  'cancel_at_period_end',
  'past_due',
  'unpaid',
  'canceled',
  'incomplete',
  'incomplete_expired',
  'paused',
  'loading',
  'unavailable',
]);

/**
 * Normalizes raw store or Stripe-synced subscription data into one unified Yueora subscription model.
 * Never defaults missing/unknown state to 'active' or 'free'.
 *
 * @param {Record<string, any> | null | undefined} rawSubscription
 * @param {Record<string, any>} [customPlans]
 * @param {{ isLoading?: boolean }} [options]
 * @returns {{
 *   status: 'free' | 'trialing' | 'active' | 'cancel_at_period_end' | 'past_due' | 'unpaid' | 'canceled' | 'incomplete' | 'incomplete_expired' | 'paused' | 'loading' | 'unavailable',
 *   planId: string | null,
 *   planName: string | null,
 *   planLabel: string,
 *   badgeLabel: string | null,
 *   billingInterval: 'monthly' | 'yearly' | null,
 *   renewal: string | null,
 *   cancelAt: string | null,
 *   trialEndsAt: string | null,
 *   pendingPlan: string | null,
 *   pendingBillingInterval: 'monthly' | 'yearly' | null,
 *   pendingEffectiveAt: string | null,
 *   hasPaidAccess: boolean,
 *   isFree: boolean,
 *   isLoading: boolean,
 *   isAvailable: boolean,
 *   usage: { scores: number, imports: number, storage: string },
 * }}
 */
export function normalizeSubscription(
  rawSubscription,
  customPlans = canonicalPlans,
  options = {}
) {
  const safeUsage = {
    scores: Number(rawSubscription?.usage?.scores ?? 0),
    imports: Number(rawSubscription?.usage?.imports ?? 0),
    storage: typeof rawSubscription?.usage?.storage === 'string' ? rawSubscription.usage.storage : '0 MB',
  };

  if (options?.isLoading || rawSubscription?.status === 'loading') {
    return {
      status: 'loading',
      planId: null,
      planName: null,
      planLabel: 'Checking plan',
      badgeLabel: null,
      billingInterval: null,
      renewal: null,
      cancelAt: null,
      trialEndsAt: null,
      pendingPlan: null,
      pendingBillingInterval: null,
      pendingEffectiveAt: null,
      hasPaidAccess: false,
      isFree: false,
      isLoading: true,
      isAvailable: false,
      usage: safeUsage,
    };
  }

  if (
    !rawSubscription ||
    typeof rawSubscription !== 'object' ||
    typeof rawSubscription.plan !== 'string' ||
    !rawSubscription.plan.trim()
  ) {
    return {
      status: 'unavailable',
      planId: null,
      planName: null,
      planLabel: 'Plan unavailable',
      badgeLabel: null,
      billingInterval: null,
      renewal: null,
      cancelAt: null,
      trialEndsAt: null,
      pendingPlan: null,
      pendingBillingInterval: null,
      pendingEffectiveAt: null,
      hasPaidAccess: false,
      isFree: false,
      isLoading: false,
      isAvailable: false,
      usage: safeUsage,
    };
  }

  const normalizedId = normalizePlanId(rawSubscription.plan);
  const resolvedPlan = customPlans?.[normalizedId] || canonicalPlans?.[normalizedId] || null;
  if (!resolvedPlan) {
    return {
      status: 'unavailable',
      planId: null,
      planName: null,
      planLabel: 'Plan unavailable',
      badgeLabel: null,
      billingInterval: null,
      renewal: null,
      cancelAt: null,
      trialEndsAt: null,
      pendingPlan: null,
      pendingBillingInterval: null,
      pendingEffectiveAt: null,
      hasPaidAccess: false,
      isFree: false,
      isLoading: false,
      isAvailable: false,
      usage: safeUsage,
    };
  }

  const rawStatus = typeof rawSubscription.status === 'string'
    ? rawSubscription.status.trim().toLowerCase()
    : '';
  const planName = resolvedPlan.name || 'Free';
  const planLabel = `${planName} plan`;
  const billingInterval =
    rawSubscription.billingInterval === 'yearly'
      ? 'yearly'
      : rawSubscription.billingInterval === 'monthly'
        ? 'monthly'
        : null;
  const renewal = typeof rawSubscription.renewal === 'string' ? rawSubscription.renewal : null;
  const cancelAt = typeof rawSubscription.cancelAt === 'string' ? rawSubscription.cancelAt : null;
  const trialEndsAt = typeof rawSubscription.trialEndsAt === 'string'
    ? rawSubscription.trialEndsAt
    : (rawStatus === 'trialing' || rawStatus === 'trial' ? renewal : null);
  const pendingPlan =
    typeof rawSubscription.pendingPlan === 'string' && rawSubscription.pendingPlan.trim()
      ? normalizePlanId(rawSubscription.pendingPlan)
      : null;
  const pendingBillingInterval =
    rawSubscription.pendingBillingInterval === 'yearly'
      ? 'yearly'
      : rawSubscription.pendingBillingInterval === 'monthly'
        ? 'monthly'
        : null;
  const pendingEffectiveAt =
    typeof rawSubscription.pendingEffectiveAt === 'string'
      ? rawSubscription.pendingEffectiveAt
      : null;

  let status = /** @type {any} */ ('unavailable');
  if (rawStatus === 'unavailable' || rawStatus === 'error') {
    return {
      status: 'unavailable',
      planId: null,
      planName: null,
      planLabel: 'Plan unavailable',
      badgeLabel: null,
      billingInterval: null,
      renewal: null,
      cancelAt: null,
      trialEndsAt: null,
      pendingPlan: null,
      pendingBillingInterval: null,
      pendingEffectiveAt: null,
      hasPaidAccess: false,
      isFree: false,
      isLoading: false,
      isAvailable: false,
      usage: safeUsage,
    };
  } else if (rawStatus === 'past_due') {
    status = 'past_due';
  } else if (rawStatus === 'unpaid') {
    status = 'unpaid';
  } else if (rawStatus === 'incomplete_expired') {
    status = 'incomplete_expired';
  } else if (rawStatus === 'incomplete') {
    status = 'incomplete';
  } else if (rawStatus === 'paused') {
    status = 'paused';
  } else if (rawStatus === 'expired' || rawStatus === 'canceled' || rawStatus === 'cancelled') {
    status = 'canceled';
  } else if (
    rawStatus === 'cancelling' ||
    rawStatus === 'cancel_at_period_end' ||
    rawSubscription.cancelAtPeriodEnd === true ||
    rawSubscription.cancel_at_period_end === true ||
    (Boolean(cancelAt) && normalizedId !== 'free')
  ) {
    status = 'cancel_at_period_end';
  } else if (rawStatus === 'trialing' || rawStatus === 'trial') {
    status = 'trialing';
  } else if (normalizedId === 'free' && (!rawStatus || rawStatus === 'free' || rawStatus === 'active')) {
    status = 'free';
  } else if (rawStatus === 'active' || (normalizedId !== 'free' && !rawStatus)) {
    // Explicit active status (or explicit plan without conflicting status string)
    status = rawStatus === 'active' ? 'active' : 'unavailable';
  } else if (SUBSCRIPTION_STATUSES.includes(/** @type {any} */ (rawStatus))) {
    status = rawStatus;
  }

  if (status === 'unavailable') {
    return {
      status: 'unavailable',
      planId: null,
      planName: null,
      planLabel: 'Plan unavailable',
      badgeLabel: null,
      billingInterval: null,
      renewal: null,
      cancelAt: null,
      trialEndsAt: null,
      pendingPlan: null,
      pendingBillingInterval: null,
      pendingEffectiveAt: null,
      hasPaidAccess: false,
      isFree: false,
      isLoading: false,
      isAvailable: false,
      usage: safeUsage,
    };
  }

  const badgeByStatus = {
    free: null,
    active: null,
    trialing: 'Trial',
    cancel_at_period_end: 'Ending',
    past_due: 'Payment due',
    unpaid: 'Unpaid',
    canceled: rawStatus === 'expired' ? 'Expired' : 'Canceled',
    incomplete: 'Pending',
    incomplete_expired: 'Expired',
    paused: 'Paused',
  };

  const isFree = status === 'free';
  const hasPaidAccess =
    normalizedId !== 'free' &&
    (status === 'active' || status === 'trialing' || status === 'cancel_at_period_end' || status === 'past_due');

  return {
    status,
    planId: normalizedId,
    planName,
    planLabel,
    badgeLabel: badgeByStatus[status] || null,
    billingInterval,
    renewal,
    cancelAt: cancelAt || renewal,
    trialEndsAt,
    pendingPlan,
    pendingBillingInterval,
    pendingEffectiveAt,
    hasPaidAccess,
    isFree,
    isLoading: false,
    isAvailable: true,
    usage: safeUsage,
  };
}

/**
 * Computes the single authoritative primary Subscription action across UserAccountMenu and Sidebar.
 * Enforces Section 2.2.C & Section 4 routing and CTA conventions.
 *
 * @param {ReturnType<typeof normalizeSubscription>} normalized
 * @param {'menu' | 'sidebar'} [surface='menu']
 * @returns {{ label: string | null, to: string | null }}
 */
export function getSubscriptionAction(normalized, surface = 'menu') {
  if (!normalized || normalized.status === 'loading' || normalized.status === 'unavailable') {
    return { label: null, to: null };
  }
  if (normalized.status === 'free') {
    return {
      label: surface === 'sidebar' ? 'Explore plans' : 'Upgrade plan',
      to: '/plans',
    };
  }
  if (normalized.status === 'canceled' || normalized.status === 'incomplete_expired') {
    return {
      label: 'Choose a plan',
      to: '/plans',
    };
  }
  if (surface === 'sidebar') {
    return {
      label: 'View plan',
      to: '/plans',
    };
  }
  return {
    label: normalized.planId === 'pro' ? null : 'Upgrade plan',
    to: normalized.planId === 'pro' ? null : '/plans',
  };
}

/**
 * Derives calm, factual Sidebar and Account Menu subscription display metadata.
 * Handles all lifecycle states without inventing or assuming a plan tier on missing data.
 *
 * @param {Record<string, any> | null | undefined} subscription
 * @param {Record<string, any>} [customPlans]
 * @param {{ isLoading?: boolean }} [options]
 * @returns {{
 *   state: string,
 *   normalizedStatus: ReturnType<typeof normalizeSubscription>['status'],
 *   planId: string | null,
 *   planLabel: string,
 *   badgeLabel: string | null,
 *   description: string | null,
 *   promptTitle: string,
 *   promptSubtitle: string,
 *   actionLabel: string | null,
 *   actionTo: string | null,
 *   showUpgradePitch: boolean,
 * }}
 */
export function getSidebarSubscriptionSummary(
  subscription,
  customPlans = canonicalPlans,
  options = {}
) {
  const norm = normalizeSubscription(subscription, customPlans, options);
  const action = getSubscriptionAction(norm, 'sidebar');

  if (norm.status === 'loading') {
    return {
      state: 'loading',
      normalizedStatus: 'loading',
      planId: null,
      planLabel: norm.planLabel,
      badgeLabel: null,
      description: 'Loading subscription status…',
      promptTitle: norm.planLabel,
      promptSubtitle: 'Loading subscription status…',
      actionLabel: action.label,
      actionTo: action.to,
      showUpgradePitch: false,
    };
  }

  if (norm.status === 'unavailable') {
    return {
      state: 'unavailable',
      normalizedStatus: 'unavailable',
      planId: null,
      planLabel: norm.planLabel,
      badgeLabel: null,
      description: 'Subscription details are currently unavailable.',
      promptTitle: norm.planLabel,
      promptSubtitle: 'Subscription details unavailable',
      actionLabel: action.label,
      actionTo: action.to,
      showUpgradePitch: false,
    };
  }

  if (norm.status === 'canceled' || norm.status === 'incomplete_expired') {
    return {
      state: 'expired',
      normalizedStatus: norm.status,
      planId: norm.planId,
      planLabel: norm.planLabel,
      badgeLabel: norm.badgeLabel,
      description: 'Paid period ended. Choose a plan to continue.',
      promptTitle: 'Upgrade your plan',
      promptSubtitle: 'Choose a plan to continue',
      actionLabel: action.label,
      actionTo: action.to,
      showUpgradePitch: false,
    };
  }

  if (norm.status === 'past_due' || norm.status === 'unpaid') {
    return {
      state: 'past_due',
      normalizedStatus: norm.status,
      planId: norm.planId,
      planLabel: norm.planLabel,
      badgeLabel: norm.badgeLabel,
      description: 'Payment failed. Update your billing method.',
      promptTitle: norm.planLabel,
      promptSubtitle: 'Update your billing method',
      actionLabel: action.label,
      actionTo: action.to,
      showUpgradePitch: false,
    };
  }

  if (norm.status === 'cancel_at_period_end') {
    const cancelCopy = norm.cancelAt ? `Active until ${norm.cancelAt}` : 'Ends at period end';
    return {
      state: 'cancelling',
      normalizedStatus: norm.status,
      planId: norm.planId,
      planLabel: norm.planLabel,
      badgeLabel: norm.badgeLabel,
      description: cancelCopy,
      promptTitle: norm.planLabel,
      promptSubtitle: cancelCopy,
      actionLabel: action.label,
      actionTo: action.to,
      showUpgradePitch: false,
    };
  }

  if (norm.status === 'trialing') {
    const trialCopy = norm.trialEndsAt ? `Trial until ${norm.trialEndsAt}` : 'Trial active';
    return {
      state: 'trial',
      normalizedStatus: 'trialing',
      planId: norm.planId,
      planLabel: norm.planLabel,
      badgeLabel: norm.badgeLabel,
      description: trialCopy,
      promptTitle: norm.planLabel,
      promptSubtitle: trialCopy,
      actionLabel: action.label,
      actionTo: action.to,
      showUpgradePitch: false,
    };
  }

  if (norm.status === 'free') {
    return {
      state: 'free',
      normalizedStatus: norm.status,
      planId: 'free',
      planLabel: norm.planLabel,
      badgeLabel: null,
      description: 'Unlock more scores and practice insights.',
      promptTitle: 'Upgrade your plan',
      promptSubtitle: 'More scores & takes',
      actionLabel: action.label,
      actionTo: action.to,
      showUpgradePitch: true,
    };
  }

  const paidSubtitle = norm.status === 'paused'
    ? 'Subscription paused'
    : norm.status === 'incomplete'
      ? 'Awaiting confirmation'
      : norm.planId === 'pro'
        ? 'All scores & takes'
        : 'Unlimited library';

  return {
    state: 'paid',
    normalizedStatus: norm.status,
    planId: norm.planId,
    planLabel: norm.planLabel,
    badgeLabel: norm.badgeLabel,
    description: norm.status === 'paused'
      ? 'Subscription paused'
      : norm.status === 'incomplete'
        ? 'Awaiting confirmation'
        : null,
    promptTitle: norm.planId === 'plus' ? 'Upgrade to Pro' : norm.planLabel,
    promptSubtitle: paidSubtitle,
    actionLabel: action.label,
    actionTo: action.to,
    showUpgradePitch: false,
  };
}
