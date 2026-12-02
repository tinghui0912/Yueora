import { getPermissions } from './permissions.js';

/**
 * Practice statistics, counted by calendar day.
 *
 * The last seven days means the seven dates ending today — not the seven most
 * recent sessions. Practice and Progress read the same numbers from here.
 */

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/**
 * Returns user-owned completed activities sorted strictly descending by completedAt.
 */
export function getSortedCompletedPracticeActivities(activities) {
  return (activities || [])
    .map((a) => {
      if (!a || a.ownerId !== 'you' || typeof a.completedAt !== 'string' || !a.completedAt.trim()) {
        return null;
      }
      const ts = new Date(a.completedAt).getTime();
      if (Number.isNaN(ts)) return null;
      return { activity: a, ts };
    })
    .filter(Boolean)
    .sort((a, b) => b.ts - a.ts)
    .map((entry) => entry.activity);
}

/**
 * Resolves the most recently practiced live score with practice permission for Continue practicing.
 */
export function getContinuePracticingEntry({ activities = [], scores = [] } = {}) {
  const scoreMap = new Map((scores || []).filter(Boolean).map((s) => [s.id, s]));
  const sorted = getSortedCompletedPracticeActivities(activities);
  for (const act of sorted) {
    const score = scoreMap.get(act.scoreId);
    if (!score || score.ownership === 'trash') continue;
    const perms = getPermissions(score);
    if (!perms.canPractice) continue;
    return {
      score,
      activity: act,
      completedAt: act.completedAt,
    };
  }
  return null;
}

/**
 * Builds deduplicated Recently Practiced items from completed user activities,
 * ordered by latest completedAt descending and annotated with live permission/deletion state.
 */
export function getRecentlyPracticed({ activities = [], scores = [], excludeScoreId = null, limit = 4 } = {}) {
  const scoreMap = new Map((scores || []).filter(Boolean).map((s) => [s.id, s]));
  const sorted = getSortedCompletedPracticeActivities(activities);
  const seenScoreIds = new Set();
  const deduped = [];

  for (const act of sorted) {
    if (!act.scoreId || seenScoreIds.has(act.scoreId)) continue;
    seenScoreIds.add(act.scoreId);
    deduped.push(act);
  }

  const items = deduped
    .filter((act) => !excludeScoreId || act.scoreId !== excludeScoreId)
    .slice(0, limit)
    .map((act) => {
      const score = scoreMap.get(act.scoreId) || null;
      const isLive = Boolean(score && score.ownership !== 'trash');
      const perms = isLive ? getPermissions(score) : {};
      return {
        activityId: act.id,
        scoreId: act.scoreId,
        title: (isLive && score.title) || act.scoreTitleSnapshot || 'Untitled score',
        composer: isLive ? score.composer || '' : '',
        completedAt: act.completedAt,
        durationSeconds: act.durationSeconds || 0,
        mode: act.mode,
        rangeSummary: act.rangeSummary || '',
        scoreExists: isLive,
        canView: Boolean(isLive && perms.canView),
        canPractice: Boolean(isLive && perms.canPractice),
      };
    });

  return {
    hasHistory: deduped.length > 0,
    totalUniquePracticed: deduped.length,
    items,
  };
}

/**
 * Selects playable Repertoire scores for users with no practice history, sorted deterministically by created descending.
 */
export function getFromRepertoire({ scores = [], limit = 4 } = {}) {
  return (scores || [])
    .filter((s) => s && s.ownership !== 'trash' && getPermissions(s).canPractice === true)
    .map((s) => {
      const parsed = s.created ? new Date(s.created).getTime() : 0;
      return { score: s, createdTs: Number.isNaN(parsed) ? 0 : parsed };
    })
    .sort((a, b) => (b.createdTs - a.createdTs) || String(a.score.id || '').localeCompare(String(b.score.id || '')))
    .slice(0, limit)
    .map((entry) => entry.score);
}

export function practiceWeek(activities, days = 7) {
  const mine = (activities || []).filter((a) => a.ownerId === 'you' && a.completedAt);

  const buckets = Array.from({ length: days }).map((_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (days - 1 - i));
    return {
      key: startOfDay(date),
      date,
      label: DAY_LABELS[date.getDay()],
      seconds: 0,
      sessions: 0,
      scoreIds: [],
    };
  });

  mine.forEach((a) => {
    const parsed = new Date(a.completedAt);
    if (Number.isNaN(parsed.getTime())) return;
    const bucket = buckets.find((b) => b.key === startOfDay(parsed));
    if (!bucket) return;
    bucket.seconds += a.durationSeconds || 0;
    bucket.sessions += 1;
    if (!bucket.scoreIds.includes(a.scoreId)) bucket.scoreIds.push(a.scoreId);
  });

  const totalSeconds = buckets.reduce((sum, b) => sum + b.seconds, 0);
  const pieces = new Set();
  buckets.forEach((b) => b.scoreIds.forEach((id) => pieces.add(id)));

  return {
    days: buckets.map((b) => ({ ...b, minutes: Math.round(b.seconds / 60) })),
    totalMinutes: Math.round(totalSeconds / 60),
    totalSeconds,
    sessions: buckets.reduce((sum, b) => sum + b.sessions, 0),
    pieces: pieces.size,
    activeDays: buckets.filter((b) => b.sessions > 0).length,
  };
}