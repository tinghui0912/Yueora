import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  scores as seedScores,
  folders as seedFolders,
  imports as seedImports,
  practiceActivities as seedPracticeActivities,
  savedPerformances as seedSavedPerformances,
  teamMembers as seedTeamMembers,
  notifications as seedNotifications,
  plans as seedPlans,
  billingHistory as seedBillingHistory,
} from '@/lib/mockData';
import { migratePrototypeState } from '@/lib/commercial';
import { SCORE_FILE_NAME_MAX_LENGTH } from '@/lib/scoreFileName';
import {
  getScoreQuota,
  getImportQuota,
  getEffectiveScoreUsage,
  getLiveScores,
  isImportReservingScore,
} from '@/lib/commercialEntitlements';

/**
 * @typedef {Object} DifficultSection
 * @property {number} from
 * @property {number} to
 * @property {string} label
 * @property {string} note
 */

/**
 * @typedef {Object} Score
 * @property {string} id
 * @property {string} title
 * @property {string} composer
 * @property {string} instrument
 * @property {string[]} tags
 * @property {'mine' | 'shared' | 'saved' | 'trash'} ownership
 * @property {boolean} favorite
 * @property {string[]} folderIds
 * @property {string | null} [lastPlayed]
 * @property {number} lastMeasure
 * @property {number} tempo
 * @property {number} pages
 * @property {number} measures
 * @property {DifficultSection[]} difficultSections
 * @property {string} created
 * @property {string} source
 * @property {string} [sharedBy]
 * @property {'Can view' | 'Can edit'} [permission]
 * @property {{ practice: boolean; download: boolean }} [permissions]
 * @property {{ canPractice: boolean; canDownload: boolean }} [savedPermission]
 * @property {string} [deletedAt]
 * @property {string} [currentVersion]
 * @property {string | null} [versionRestoredAt]
 */

/**
 * @typedef {Object} Folder
 * @property {string} id
 * @property {string} name
 */

/**
 * @typedef {Object} RecognitionIssue
 * @property {string} id
 * @property {number} page
 * @property {number} measure
 * @property {string} type
 * @property {string} detail
 * @property {'low' | 'medium' | 'high'} confidence
 * @property {'unreviewed' | 'confirmed' | 'corrected' | 'skipped'} status
 * @property {boolean} resolved
 */

/**
 * @typedef {Object} Import
 * @property {string} id
 * @property {string} scoreId
 * @property {string} title
 * @property {'processing' | 'needs_review' | 'completed' | 'failed'} status
 * @property {number} progress
 * @property {string} started
 * @property {number} pages
 * @property {string} source
 * @property {number} issues
 * @property {string} [failure]
 * @property {Partial<Score>} [pendingScore]
 */

/**
 * @typedef {Object} PracticeActivity
 * @property {string} id
 * @property {string} ownerId
 * @property {string} scoreId
 * @property {string} scoreTitleSnapshot
 * @property {'follow' | 'performance' | 'free'} mode
 * @property {string} startedAt
 * @property {string} completedAt
 * @property {number} durationSeconds
 * @property {number | null} tempoBpm
 * @property {string} rangeSummary
 */

/**
 * @typedef {Object} TimelinePoint
 * @property {number} t - Time in seconds from start of performance
 * @property {number} measure - 1-based measure index reached
 */

/**
 * @typedef {Object} SavedPerformance
 * @property {string} id
 * @property {string} [ownerId]
 * @property {string} [scoreId]
 * @property {string} [scoreTitleSnapshot]
 * @property {string} [audioBlobUrl]
 * @property {number} [duration]
 * @property {string} [createdAt]
 * @property {'private' | 'shared' | 'public'} [visibility]
 * @property {string[]} [sharedWith]
 * @property {string[]} [sharedCommenters]
 * @property {boolean} [allowComments]
 * @property {TimelinePoint[] | null} [positionTimeline]
 */

/**
 * @typedef {Object} SharePerson
 * @property {string} id
 * @property {string} name
 * @property {string} email
 * @property {string} role
 */

/**
 * @typedef {Object} ShareLink
 * @property {string} access
 * @property {boolean} download
 * @property {boolean} practice
 * @property {string} expiration
 * @property {boolean} enabled
 * @property {string | null} [token]
 * @property {string | null} [createdAt]
 * @property {string | null} [expiresAt]
 */

/**
 * @typedef {Object} SharePermission
 * @property {string | null} scoreId
 * @property {string} title
 * @property {SharePerson[]} people
 * @property {ShareLink} link
 */

/**
 * @typedef {Object} Notification
 * @property {string} id
 * @property {'imports' | 'sharing' | 'security' | 'billing' | 'practice' | 'performances'} category
 * @property {string} title
 * @property {string} body
 * @property {string} time
 * @property {boolean} unread
 * @property {string} href
 * @property {string} [recipientId]
 */

const clone = (obj) => JSON.parse(JSON.stringify(obj));

// ---- Recognition issues seed (per import) ----
const recognitionIssuesSeed = {
  'imp-prelude': [
    { id: 'i1', page: 1, measure: 7, type: 'Missing accidental', detail: 'A sharp not detected on the second beat.', confidence: 'low', status: 'unreviewed', resolved: false },
    { id: 'i2', page: 2, measure: 14, type: 'Wrong rhythm', detail: 'Recognized as a quarter note, looks like an eighth.', confidence: 'medium', status: 'unreviewed', resolved: false },
    { id: 'i3', page: 2, measure: 22, type: 'Extra note', detail: 'An extra note detected between the chord.', confidence: 'low', status: 'unreviewed', resolved: false },
  ],
};

// ---- Sharing seed (per score) ----
function defaultSharing(score) {
  const people = [{ id: 'you', name: 'You', email: 'you@example.com', role: 'Owner' }];
  if (score && score.ownership !== 'shared') {
    people.push({ id: 'alice', name: 'Alice', email: 'alice@example.com', role: 'Can edit' });
    people.push({ id: 'bob', name: 'Bob', email: 'bob@example.com', role: 'Can view' });
  }
  return {
    scoreId: score ? score.id : null,
    title: score ? score.title : 'Score',
    people,
    link: { access: 'Off', download: false, practice: false, expiration: 'Never', enabled: false, token: null, createdAt: null, expiresAt: null },
  };
}

// ---- Account / security seed ----
const accountSeed = {
  avatar: null,
  displayName: 'Alex Morgan',
  email: 'you@example.com',
  billingEmail: 'you@example.com',
  billingName: 'Alex Morgan',
  billingAddress: {
    line1: '350 Fifth Avenue',
    cityStatePostal: 'New York, NY 10118',
    country: 'United States',
  },
  provider: 'email',
  emailVerified: true,
  pendingEmail: null,
  sessions: [
    { id: 's1', device: 'MacBook Pro', browser: 'Chrome', location: 'Los Angeles, CA', current: true, lastActive: 'Active now' },
    { id: 's2', device: 'iPhone 15', browser: 'Safari', location: 'San Francisco, CA', current: false, lastActive: '2 days ago' },
    { id: 's3', device: 'iPad Air', browser: 'Safari', location: 'San Jose, CA', current: false, lastActive: '5 days ago' },
  ],
  securityActivity: [
    { id: 'act-1', type: 'signin', title: 'New sign-in', detail: 'Chrome on macOS · Los Angeles, CA', timestamp: 'Today · 10:24 AM' },
    { id: 'act-2', type: 'password', title: 'Password updated', detail: 'Primary account password', timestamp: 'Yesterday' },
    { id: 'act-3', type: 'mfa', title: 'MFA enrolled', detail: 'Authenticator app enrolled', timestamp: 'Nov 8, 2026' },
  ],
  mfa: {
    totp: false,
    sms: false,
    phone: null,
  },
};

const subscriptionSeed = {
  plan: 'pro',
  status: 'active',
  billingInterval: 'monthly',
  renewal: 'Nov 15, 2026',
  cancelAt: null,
  pendingPlan: null,
  pendingBillingInterval: null,
  pendingEffectiveAt: null,
  payment: null,
  usage: { scores: 8, imports: 14, storage: '1.2 GB' },
};

const paymentMethodsSeed = [
  {
    id: 'pm-sample-mastercard',
    brand: 'Mastercard',
    last4: '7555',
    expMonth: '08',
    expYear: '2028',
    isDefault: true,
    isPrototype: true,
  },
];

const SAMPLE_ADDITIONAL_PAYMENT_METHODS = [
  { brand: 'Visa', last4: '1881', expMonth: '09', expYear: '2029' },
  { brand: 'American Express', last4: '0005', expMonth: '11', expYear: '2029' },
  { brand: 'Mastercard', last4: '8210', expMonth: '04', expYear: '2030' },
  { brand: 'Discover', last4: '9424', expMonth: '07', expYear: '2030' },
];

// The result of the last completed demo checkout. Empty means nothing has been
// purchased in this prototype yet — the success page validates against it.
const checkoutSeed = {
  status: 'idle', // idle | complete
  isPrototype: false,
  planId: null,
  interval: null,
  amount: null,
  completedAt: null,
  sessionKey: null,
};

const preferencesSeed = {
  practiceMode: 'follow',
  inputSource: 'microphone',
  performanceRecording: 'off',
  appearance: 'system',
  language: 'English',
};

const notificationPrefsSeed = {
  imports: { inApp: true, email: true },
  sharing: { inApp: true, email: true },
  performances: { inApp: true, email: true },
  comments: { inApp: true, email: true },
  security: { inApp: true, email: true },
  billing: { inApp: true, email: false },
  practice: { inApp: true, email: false },
  updates: { inApp: false, email: false },
  practiceCadence: 'Occasionally',
  practicePreferredTime: 'Evening',
};

import { getPermissions } from '@/lib/permissions';
export { getPermissions };

// ---- Token generator ----
function genToken() {
  return `tok-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

// ---- Expiration calculator ----
function computeExpiresAt(expiration) {
  if (expiration === 'Never' || !expiration) return null;
  const now = new Date();
  if (expiration === '24 hours') return new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
  if (expiration === '7 days') return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
  if (expiration === '30 days') return new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
  return null;
}

// ---- Generate mock recognition issues for a new import ----
function generateRecognitionIssues(importId, pages = 1) {
  const safePages = Math.max(1, Number(pages) || 1);
  const templates = [
    { page: 1, measure: 7, type: 'Missing accidental', detail: 'A sharp not detected on the second beat.', confidence: 'low' },
    { page: Math.min(safePages, 2), measure: 14, type: 'Wrong rhythm', detail: 'Recognized as a quarter note, looks like an eighth.', confidence: 'medium' },
    { page: safePages, measure: 22, type: 'Extra note', detail: 'An extra note detected between the chord.', confidence: 'low' },
  ];
  return templates.map((t, i) => ({
    id: `iss-${importId}-${i}`,
    ...t,
    status: 'unreviewed',
    resolved: false,
  }));
}

function getIssueStatus(issue) {
  if (!issue) return 'unreviewed';
  if (issue.status) return issue.status;
  return issue.resolved ? 'confirmed' : 'unreviewed';
}

function appendUniqueNotification(existing, notif) {
  if (!notif) return existing;
  if (notif.transitionKey && existing.some((n) => n.transitionKey === notif.transitionKey)) {
    return existing;
  }
  return [notif, ...existing];
}

// ---- Store ----
export const usePrototypeStore = create(
  persist(
    (set, get) => ({
      // ---- State ----
      scores: clone(seedScores),
      folders: clone(seedFolders),
      imports: clone(seedImports),
      recognitionIssues: clone(recognitionIssuesSeed),
      scoreNotes: {},
      scoreNotesMeta: {},
      editorDocuments: {},
      editorDocumentsMeta: {},
      practiceActivities: clone(seedPracticeActivities),
      savedPerformances: clone(seedSavedPerformances),
      performanceComments: [],
      teamMembers: clone(seedTeamMembers),
      // Remembered technical readiness — what Setup has already prepared.
      preflight: { modelReady: false, micGranted: false, midiConnected: false, cameraGranted: false },
      sharing: {},
      invitations: [],
      revokedShareTokens: [],
      notifications: clone(seedNotifications),
      subscription: clone(subscriptionSeed),
      paymentMethods: clone(paymentMethodsSeed),
      billingHistory: clone(seedBillingHistory),
      checkout: clone(checkoutSeed),
      account: clone(accountSeed),
      preferences: clone(preferencesSeed),
      notificationPrefs: clone(notificationPrefsSeed),
      plans: seedPlans,

      // ---- Selectors ----
      getScore: (id) => get().scores.find((s) => s.id === id),
      getImport: (id) => get().imports.find((i) => i.id === id),
      getSharing: (scoreId) => {
        const st = get();
        const score = st.scores.find((s) => s.id === scoreId);
        if (!score) return null;
        return st.sharing[scoreId] || defaultSharing(score);
      },
      getRecognitionIssues: (importId) => get().recognitionIssues[importId] || [],
      getUnresolvedIssueCount: (importId) => {
        const issues = get().recognitionIssues[importId] || [];
        return issues.filter((i) => getIssueStatus(i) === 'unreviewed').length;
      },
      getScoreNotes: (scoreId) => get().scoreNotes?.[scoreId] ?? null,
      getEditorDocument: (scoreId) => get().editorDocuments?.[scoreId] ?? null,
      liveScores: () => get().scores.filter((s) => s.ownership !== 'trash'),
      getShareByToken: (token) => {
        const st = get();
        if (!token) return null;
        if ((st.revokedShareTokens || []).includes(token)) {
          return { revoked: true, score: null, sharing: null };
        }
        for (const [scoreId, sharing] of Object.entries(st.sharing)) {
          if (sharing.link && sharing.link.token === token) {
            const score = st.scores.find((s) => s.id === scoreId);
            return { score, sharing };
          }
        }
        return null;
      },
      getInvitation: (token) => get().invitations.find((i) => i.token === token),
      getScoreOrDraft: (id) => {
        const st = get();
        const score = st.scores.find((s) => s.id === id);
        if (score) return score;
        const imp = st.imports.find((i) => i.scoreId === id);
        if (imp && imp.pendingScore) {
          const ps = imp.pendingScore;
          return {
            id: imp.scoreId,
            title: ps.title || imp.title || 'Untitled',
            composer: ps.composer || 'Unknown',
            instrument: ps.instrument || 'Piano',
            tags: ps.tags || [],
            ownership: 'mine',
            favorite: false,
            folderIds: ps.folderIds || [],
            lastPlayed: 'never',
            lastMeasure: 1,
            tempo: 80,
            pages: ps.pages || imp.pages || 1,
            measures: 32,
            difficultSections: [],
            created: new Date().toISOString().slice(0, 10),
            source: ps.source || imp.source || 'PDF',
            importId: imp.id,
            sourceFiles: Array.isArray(imp.sourceFiles) ? clone(imp.sourceFiles) : null,
            currentVersion: 'Current version',
            versionRestoredAt: null,
            _pending: true,
          };
        }
        return null;
      },

      // ---- Score actions ----
      toggleScoreFavorite: (id) =>
        set((st) => ({ scores: st.scores.map((s) => (s.id === id ? { ...s, favorite: !s.favorite } : s)) })),

      moveOwnedScoreToTrash: (id) =>
        set((st) => {
          const nextScores = st.scores.map((s) =>
            s.id === id && s.ownership === 'mine'
              ? { ...s, ownership: 'trash', deletedAt: new Date().toISOString().slice(0, 10) }
              : s
          );
          const liveCount = getLiveScores(nextScores).length;
          return {
            scores: nextScores,
            subscription: {
              ...st.subscription,
              usage: {
                ...st.subscription?.usage,
                scores: liveCount,
              },
            },
          };
        }),

      restoreScore: (id) =>
        set((st) => {
          const score = st.scores.find((s) => s.id === id);
          if (!score || score.ownership !== 'trash') return {};
          const scoreQuota = getScoreQuota(st.subscription?.plan);
          const { effectiveCount } = getEffectiveScoreUsage(st.scores, st.imports);
          if (!scoreQuota.isUnlimited && effectiveCount >= scoreQuota.limit) {
            return {};
          }
          const nextScores = st.scores.map((s) =>
            s.id === id ? { ...s, ownership: 'mine', deletedAt: undefined } : s
          );
          const liveCount = getLiveScores(nextScores).length;
          return {
            scores: nextScores,
            subscription: {
              ...st.subscription,
              usage: {
                ...st.subscription?.usage,
                scores: liveCount,
              },
            },
          };
        }),

      deleteScoreForever: (id) =>
        set((st) => {
          const remainingScores = st.scores.filter((s) => s.id !== id);
          const liveCount = getLiveScores(remainingScores).length;
          return {
            scores: remainingScores,
            subscription: {
              ...st.subscription,
              usage: {
                ...st.subscription?.usage,
                scores: liveCount,
              },
            },
          };
        }),

      emptyTrash: () =>
        set((st) => {
          const remainingScores = st.scores.filter((s) => s.ownership !== 'trash');
          const liveCount = getLiveScores(remainingScores).length;
          return {
            scores: remainingScores,
            subscription: {
              ...st.subscription,
              usage: {
                ...st.subscription?.usage,
                scores: liveCount,
              },
            },
          };
        }),

      leaveSharedScore: (id) =>
        set((st) => {
          const remainingScores = st.scores.filter((s) => s.id !== id);
          const liveCount = getLiveScores(remainingScores).length;
          return {
            scores: remainingScores,
            subscription: {
              ...st.subscription,
              usage: {
                ...st.subscription?.usage,
                scores: liveCount,
              },
            },
          };
        }),

      removeSavedScore: (id) =>
        set((st) => {
          const remainingScores = st.scores.filter((s) => s.id !== id);
          const liveCount = getLiveScores(remainingScores).length;
          return {
            scores: remainingScores,
            subscription: {
              ...st.subscription,
              usage: {
                ...st.subscription?.usage,
                scores: liveCount,
              },
            },
          };
        }),

      duplicateScore: (id) =>
        set((st) => {
          const score = st.scores.find((s) => s.id === id);
          if (!score) return {};
          const scoreQuota = getScoreQuota(st.subscription?.plan);
          const { effectiveCount } = getEffectiveScoreUsage(st.scores, st.imports);
          if (!scoreQuota.isUnlimited && effectiveCount >= scoreQuota.limit) {
            return {};
          }
          const copy = {
            ...clone(score),
            id: `${score.id}-copy-${Date.now()}`,
            title: `${score.title} (copy)`,
            ownership: 'mine',
            favorite: false,
            created: new Date().toISOString().slice(0, 10),
            lastPlayed: 'never',
            lastMeasure: 1,
            folderIds: [],
          };
          const nextScores = [copy, ...st.scores];
          const liveCount = getLiveScores(nextScores).length;
          return {
            scores: nextScores,
            subscription: {
              ...st.subscription,
              usage: {
                ...st.subscription?.usage,
                scores: liveCount,
              },
            },
          };
        }),

      moveScoreToFolder: (scoreId, folderId) =>
        set((st) => ({
          scores: st.scores.map((s) =>
            s.id === scoreId ? { ...s, folderIds: [...new Set([...s.folderIds, folderId])] } : s
          ),
        })),

      moveScoresToFolder: (scoreIds, folderId) =>
        set((st) => ({
          scores: st.scores.map((s) =>
            scoreIds.includes(s.id) ? { ...s, folderIds: [...new Set([...s.folderIds, folderId])] } : s
          ),
        })),

      favoriteScores: (scoreIds) =>
        set((st) => ({
          scores: st.scores.map((s) => (scoreIds.includes(s.id) ? { ...s, favorite: true } : s)),
        })),

      unfavoriteScores: (scoreIds) =>
        set((st) => ({
          scores: st.scores.map((s) => (scoreIds.includes(s.id) ? { ...s, favorite: false } : s)),
        })),

      bulkTrashOwned: (scoreIds) =>
        set((st) => ({
          scores: st.scores.map((s) =>
            scoreIds.includes(s.id) && s.ownership === 'mine'
              ? { ...s, ownership: 'trash', deletedAt: new Date().toISOString().slice(0, 10) }
              : s
          ),
        })),

      bulkLeaveShared: (scoreIds) =>
        set((st) => ({ scores: st.scores.filter((s) => !scoreIds.includes(s.id) || s.ownership !== 'shared') })),

      bulkRemoveSaved: (scoreIds) =>
        set((st) => ({ scores: st.scores.filter((s) => !scoreIds.includes(s.id) || s.ownership !== 'saved') })),

      saveSharedScoreToLibrary: (scoreId, permissions = {}) =>
        set((st) => {
          const score = st.scores.find((s) => s.id === scoreId);
          if (!score) return {};
          // Don't change ownership if already mine
          if (score.ownership === 'mine') return {};
          // If already saved, no-op
          if (score.ownership === 'saved') return {};
          return {
            scores: st.scores.map((s) =>
              s.id === scoreId ? {
                ...s,
                ownership: 'saved',
                favorite: false,
                folderIds: [],
                created: new Date().toISOString().slice(0, 10),
                // Inherit exactly what the link granted — never more.
                savedPermission: {
                  canPractice: permissions.canPractice === true,
                  canDownload: permissions.canDownload === true,
                },
                sourceShareToken: permissions.shareToken || null,
              } : s
            ),
          };
        }),

      updateScoreLastPlayed: (scoreId, measure) =>
        set((st) => ({
          scores: st.scores.map((s) => (s.id === scoreId ? { ...s, lastPlayed: 'today', lastMeasure: measure || s.lastMeasure } : s)),
        })),

      // ---- Version restore ----
      restoreVersion: (scoreId, versionLabel) =>
        set((st) => ({
          scores: st.scores.map((s) =>
            s.id === scoreId ? { ...s, currentVersion: versionLabel, versionRestoredAt: new Date().toISOString().slice(0, 10) } : s
          ),
        })),

      // ---- Folder actions ----
      createFolder: (name) =>
        set((st) => {
          const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `folder-${Date.now()}`;
          if (st.folders.some((f) => f.id === id)) return {};
          return { folders: [...st.folders, { id, name }] };
        }),

      renameFolder: (id, name) =>
        set((st) => ({ folders: st.folders.map((f) => (f.id === id ? { ...f, name } : f)) })),

      deleteFolder: (id) =>
        set((st) => ({
          folders: st.folders.filter((f) => f.id !== id),
          scores: st.scores.map((s) => ({ ...s, folderIds: s.folderIds.filter((fid) => fid !== id) })),
        })),

      // ---- Import actions ----
      // Creates an import with pendingScore — does NOT create a score yet.
      // Reserves a repertoire score capacity slot for finite plans while in progress.
      createImport: ({ title, composer, instrument, pages, measures, source, folder, sourceFiles = null }) =>
        set((st) => {
          const importQuota = getImportQuota(st.subscription?.plan);
          const currentImports = st.subscription?.usage?.imports ?? 8;
          if (!importQuota.isUnlimited && currentImports >= importQuota.limit) {
            return {};
          }
          const scoreQuota = getScoreQuota(st.subscription?.plan);
          const { effectiveCount } = getEffectiveScoreUsage(st.scores, st.imports);
          if (!scoreQuota.isUnlimited && effectiveCount >= scoreQuota.limit) {
            return {};
          }
          const importId = `imp-${Date.now()}`;
          const scoreId = `score-${Date.now()}`;
          const folderIds = folder ? [folder] : [];
          const normalizedFiles = Array.isArray(sourceFiles) && sourceFiles.length > 0
            ? sourceFiles.map((f, idx) => ({
                id: f.id || `${importId}-f-${idx + 1}`,
                assetId: f.assetId || null,
                name: f.name,
                size: f.size ?? null,
                type: f.type || '',
                mimeType: f.mimeType || f.type || '',
                url: f.url || f.dataUrl || f.fileUrl || f.src || null,
                rotated: Boolean(f.rotated),
              }))
            : null;
          const pendingScore = {
            title: title || 'Untitled',
            composer: composer || 'Unknown',
            instrument: instrument || 'Piano',
            tags: [],
            folderIds,
            pages: pages || (normalizedFiles ? normalizedFiles.length : 1),
            measures: measures || 32,
            source: source || 'PDF',
          };
          const newImport = {
            id: importId,
            scoreId, // stable from creation — used by Editor and completeImport
            pendingScore,
            title: title || 'Untitled',
            status: 'processing',
            progress: 0,
            started: 'just now',
            pages: pendingScore.pages,
            measures: measures || 32,
            source: source || 'PDF',
            sourceFiles: normalizedFiles,
            attempt: 1,
          };
          const nextImportsCount = currentImports + 1;
          return {
            imports: [newImport, ...st.imports],
            subscription: {
              ...st.subscription,
              usage: {
                ...st.subscription?.usage,
                imports: nextImportsCount,
              },
            },
          };
        }),

      // Creates an interactive score directly (e.g. from MusicXML digital import).
      // Consumes 1 monthly import allowance and 1 repertoire score slot.
      addInteractiveScore: ({ title, composer, instrument, pages, measures, folder, source }) =>
        set((st) => {
          const importQuota = getImportQuota(st.subscription?.plan);
          const currentImports = st.subscription?.usage?.imports ?? 8;
          if (!importQuota.isUnlimited && currentImports >= importQuota.limit) {
            return {};
          }
          const scoreQuota = getScoreQuota(st.subscription?.plan);
          const { effectiveCount } = getEffectiveScoreUsage(st.scores, st.imports);
          if (!scoreQuota.isUnlimited && effectiveCount >= scoreQuota.limit) {
            return {};
          }
          const scoreId = `score-${Date.now()}`;
          const folderIds = folder ? [folder] : [];
          const newScore = {
            id: scoreId,
            title: title || 'Untitled score',
            composer: composer || 'Unknown composer',
            instrument: instrument || 'Piano',
            tags: ['Digital score', 'MusicXML'],
            ownership: 'mine',
            favorite: false,
            folderIds,
            lastPlayed: 'never',
            lastMeasure: 1,
            tempo: 80,
            pages: pages || 1,
            measures: measures || 72,
            difficultSections: [],
            created: new Date().toISOString().slice(0, 10),
            source: source || 'MusicXML',
            currentVersion: 'Current version',
            versionRestoredAt: null,
          };
          const nextScores = [newScore, ...st.scores];
          const liveCount = getLiveScores(nextScores).length;
          const nextImportsCount = currentImports + 1;
          return {
            scores: nextScores,
            sharing: { ...st.sharing, [scoreId]: defaultSharing(newScore) },
            subscription: {
              ...st.subscription,
              usage: {
                ...st.subscription?.usage,
                scores: liveCount,
                imports: nextImportsCount,
              },
            },
            notifications: [
              {
                id: `n-${Date.now()}`,
                category: 'imports',
                title: 'Score added',
                body: `${newScore.title} added directly to your Repertoire.`,
                time: 'just now',
                unread: true,
                href: `/score/${scoreId}`,
              },
              ...st.notifications,
            ],
          };
        }),

      // Advances processing imports; handles real state transitions and emits deduplicated notifications.
      advanceImportProgress: () =>
        set((st) => {
          let newRecognitionIssues = { ...st.recognitionIssues };
          let nextNotifications = st.notifications || [];
          const allowImportNotif = st.notificationPrefs?.imports?.inApp !== false;
          let changed = false;

          const imports = st.imports.map((i) => {
            if (i.status !== 'processing') return i;
            changed = true;
            const next = Math.min(100, i.progress + Math.floor(8 + Math.random() * 10));
            const attempt = i.attempt || 1;
            if (next >= 100) {
              if (i.simulateFailure) {
                const failure = i.failure || 'Could not detect staff lines cleanly. Try replacing or retrying with a higher-contrast scan.';
                if (allowImportNotif) {
                  nextNotifications = appendUniqueNotification(nextNotifications, {
                    id: `n-imp-fail-${i.id}-${attempt}`,
                    transitionKey: `${i.id}:${attempt}:failed`,
                    category: 'imports',
                    title: 'Import failed',
                    body: `${i.title} — ${failure}`,
                    time: 'just now',
                    unread: true,
                    href: `/imports/${i.id}`,
                  });
                }
                return { ...i, progress: 0, status: 'failed', failure, simulateFailure: false };
              }

              const isMusicXML = i.source === 'Import MusicXML' || i.source === 'MusicXML';
              const issues = isMusicXML ? [] : generateRecognitionIssues(i.id, i.pages);
              if (issues.length > 0) newRecognitionIssues[i.id] = issues;
              if (allowImportNotif) {
                nextNotifications = appendUniqueNotification(nextNotifications, {
                  id: `n-imp-rev-${i.id}-${attempt}`,
                  transitionKey: `${i.id}:${attempt}:needs_review`,
                  category: 'imports',
                  title: 'Score needs review',
                  body: `${i.title} — ${issues.length} ${issues.length === 1 ? 'spot' : 'spots'} to review before saving to Repertoire.`,
                  time: 'just now',
                  unread: true,
                  href: `/review/${i.id}`,
                });
              }
              return { ...i, progress: 100, status: 'needs_review', issues: issues.length };
            }
            return { ...i, progress: next };
          });

          if (!changed) return {};
          return { imports, recognitionIssues: newRecognitionIssues, notifications: nextNotifications };
        }),

      failImport: (id, failure = 'Recognition could not complete for this file. Please try again or replace the source.') =>
        set((st) => {
          const imp = st.imports.find((i) => i.id === id);
          if (!imp || imp.status === 'failed') return {};
          const attempt = imp.attempt || 1;
          const allowImportNotif = st.notificationPrefs?.imports?.inApp !== false;
          const nextNotifications = allowImportNotif
            ? appendUniqueNotification(st.notifications || [], {
                id: `n-imp-fail-${id}-${attempt}`,
                transitionKey: `${id}:${attempt}:failed`,
                category: 'imports',
                title: 'Import failed',
                body: `${imp.title} — ${failure}`,
                time: 'just now',
                unread: true,
                href: `/imports/${id}`,
              })
            : st.notifications;
          return {
            imports: st.imports.map((i) => (i.id === id ? { ...i, status: 'failed', progress: 0, failure } : i)),
            notifications: nextNotifications,
          };
        }),

      retryImport: (id) =>
        set((st) => ({
          imports: st.imports.map((i) =>
            i.id === id
              ? { ...i, status: 'processing', progress: 0, failure: undefined, attempt: (i.attempt || 1) + 1 }
              : i
          ),
        })),

      replaceImportSource: (id, payload = {}) =>
        set((st) => {
          const nextRecognitionIssues = { ...st.recognitionIssues };
          delete nextRecognitionIssues[id];
          const imports = st.imports.map((i) => {
            if (i.id !== id) return i;
            const currentFiles = Array.isArray(i.sourceFiles) && i.sourceFiles.length === (i.pages || 1)
              ? [...i.sourceFiles]
              : Array.from({ length: i.pages || 1 }, (_, idx) => ({
                  id: `${i.id}-page-${idx + 1}`,
                  name: `Page ${idx + 1}.pdf`,
                  size: null,
                  type: i.source || 'PDF',
                }));

            let updatedFiles = currentFiles;
            let updatedPages = i.pages || 1;
            let updatedSource = i.source;
            if (payload.scope === 'page' && Number.isInteger(payload.pageNumber)) {
              const targetIdx = payload.pageNumber - 1;
              if (targetIdx >= 0 && targetIdx < updatedFiles.length) {
                updatedFiles[targetIdx] = {
                  ...updatedFiles[targetIdx],
                  assetId: payload.assetId || updatedFiles[targetIdx].assetId || null,
                  name: payload.fileName || updatedFiles[targetIdx].name,
                  size: payload.fileSize ?? updatedFiles[targetIdx].size,
                  type: payload.fileType || updatedFiles[targetIdx].type,
                  mimeType: payload.fileType || updatedFiles[targetIdx].mimeType || '',
                };
              }
            } else if (payload.scope === 'all' && Array.isArray(payload.files) && payload.files.length > 0) {
              updatedFiles = payload.files.map((f, idx) => ({
                id: f.id || `${i.id}-replaced-${Date.now()}-${idx}`,
                assetId: f.assetId || null,
                name: f.name,
                size: f.size ?? null,
                type: f.type || '',
                mimeType: f.mimeType || f.type || '',
                url: f.url || f.dataUrl || f.fileUrl || f.src || null,
              }));
              updatedPages = payload.pages || updatedFiles.length;
              updatedSource = payload.source || i.source;
            }

            return {
              ...i,
              status: 'processing',
              progress: 0,
              failure: undefined,
              issues: 0,
              pages: updatedPages,
              source: updatedSource,
              sourceFiles: updatedFiles,
              pendingScore: i.pendingScore ? { ...i.pendingScore, pages: updatedPages, source: updatedSource } : i.pendingScore,
              attempt: (i.attempt || 1) + 1,
            };
          });
          return { imports, recognitionIssues: nextRecognitionIssues };
        }),

      cancelImport: (id) =>
        set((st) => {
          const imp = st.imports.find((i) => i.id === id);
          if (!imp || imp.status !== 'processing') return {};
          const nextRecognitionIssues = { ...st.recognitionIssues };
          delete nextRecognitionIssues[id];
          return {
            imports: st.imports.filter((i) => i.id !== id),
            recognitionIssues: nextRecognitionIssues,
          };
        }),

      removeImport: (id) =>
        set((st) => ({
          imports: st.imports.filter((i) => i.id !== id),
          recognitionIssues: Object.fromEntries(Object.entries(st.recognitionIssues).filter(([k]) => k !== id)),
        })),

      // Completes the import cleanly without silently marking unreviewed issues as resolved.
      completeImport: (id) =>
        set((st) => {
          const imp = st.imports.find((i) => i.id === id);
          if (!imp) return {};
          if (imp.status === 'completed' && st.scores.some((s) => s.id === imp.scoreId)) return {};

          const liveScores = getLiveScores(st.scores);
          const isAlreadyReserving = isImportReservingScore(imp, liveScores);
          const scoreQuota = getScoreQuota(st.subscription?.plan);
          const { effectiveCount } = getEffectiveScoreUsage(st.scores, st.imports);
          if (!isAlreadyReserving && !scoreQuota.isUnlimited && effectiveCount >= scoreQuota.limit) {
            return {};
          }

          const ps = imp.pendingScore || {};
          const scoreId = imp.scoreId;
          const existingScore = st.scores.find((s) => s.id === scoreId);
          const persistedNotes = st.scoreNotes?.[scoreId];
          const newScore = existingScore || {
            id: scoreId,
            title: st.editorDocuments?.[scoreId]?.fileName || ps.title || imp.title || 'Untitled',
            composer: ps.composer || 'Unknown',
            instrument: ps.instrument || 'Piano',
            tags: ps.tags || [],
            ownership: 'mine',
            favorite: false,
            folderIds: ps.folderIds || [],
            lastPlayed: 'never',
            lastMeasure: 1,
            tempo: 80,
            pages: ps.pages || imp.pages || 1,
            measures: ps.measures || imp.measures || 32,
            difficultSections: [],
            created: new Date().toISOString().slice(0, 10),
            source: ps.source || imp.source || 'PDF',
            importId: imp.id,
            sourceFiles: Array.isArray(imp.sourceFiles) ? clone(imp.sourceFiles) : null,
            currentVersion: 'Current version',
            versionRestoredAt: null,
            notes: persistedNotes || undefined,
          };

          const nextScores = existingScore ? st.scores : [newScore, ...st.scores];
          const liveCount = getLiveScores(nextScores).length;
          const attempt = imp.attempt || 1;
          const allowImportNotif = st.notificationPrefs?.imports?.inApp !== false;
          const nextNotifications = allowImportNotif
            ? appendUniqueNotification(st.notifications || [], {
                id: `n-imp-done-${id}-${attempt}`,
                transitionKey: `${id}:${attempt}:completed`,
                category: 'imports',
                title: 'Import complete',
                body: `${newScore.title} is ready in your Repertoire.`,
                time: 'just now',
                unread: true,
                href: `/score/${scoreId}`,
              })
            : st.notifications;

          return {
            scores: nextScores,
            imports: st.imports.map((i) => (i.id === id ? { ...i, status: 'completed', progress: 100, scoreId } : i)),
            sharing: { ...st.sharing, [scoreId]: st.sharing[scoreId] || defaultSharing(newScore) },
            subscription: {
              ...st.subscription,
              usage: {
                ...st.subscription?.usage,
                scores: liveCount,
              },
            },
            notifications: nextNotifications,
          };
        }),

      // ---- Recognition issue actions ----
      setRecognitionIssueStatus: (importId, issueId, status) =>
        set((st) => {
          const issues = st.recognitionIssues[importId];
          if (!issues) return {};
          const normalized = ['unreviewed', 'confirmed', 'corrected', 'skipped'].includes(status)
            ? status
            : 'unreviewed';
          return {
            recognitionIssues: {
              ...st.recognitionIssues,
              [importId]: issues.map((i) =>
                i.id === issueId
                  ? { ...i, status: normalized, resolved: normalized !== 'unreviewed' }
                  : i
              ),
            },
          };
        }),

      markRemainingIssuesSkipped: (importId) =>
        set((st) => {
          const issues = st.recognitionIssues[importId];
          if (!issues) return {};
          return {
            recognitionIssues: {
              ...st.recognitionIssues,
              [importId]: issues.map((i) =>
                getIssueStatus(i) === 'unreviewed'
                  ? { ...i, status: 'skipped', resolved: true }
                  : i
              ),
            },
          };
        }),

      resolveRecognitionIssue: (importId, issueId) =>
        set((st) => {
          const issues = st.recognitionIssues[importId];
          if (!issues) return {};
          return {
            recognitionIssues: {
              ...st.recognitionIssues,
              [importId]: issues.map((i) => {
                if (i.id !== issueId) return i;
                const cur = getIssueStatus(i);
                const nextStatus = cur === 'unreviewed' ? 'confirmed' : 'unreviewed';
                return { ...i, status: nextStatus, resolved: nextStatus !== 'unreviewed' };
              }),
            },
          };
        }),

      // ---- Local score editor persistence (full document + legacy notes compat) ----
      saveEditorDocument: (scoreId, documentData, options = {}) => {
        if (
          !scoreId ||
          !documentData ||
          !documentData.metadata ||
          !documentData.piano ||
          !Array.isArray(documentData.measures) ||
          !Array.isArray(documentData.notes)
        ) {
          return { ok: false, error: 'Missing score identifier or invalid editor document payload.' };
        }
        if (options?.simulateFail) {
          return { ok: false, error: 'Unable to persist score document right now.' };
        }
        // File Name (document identity) is independent from metadata.title (printed score title).
        const rawFileName = typeof documentData.fileName === 'string' ? documentData.fileName.trim() : '';
        const fileName = rawFileName ? rawFileName.slice(0, SCORE_FILE_NAME_MAX_LENGTH) : null;
        const savedAt = new Date().toISOString();
        const persistedDoc = {
          ...(fileName ? { fileName } : {}),
          metadata: clone(documentData.metadata),
          piano: clone(documentData.piano),
          measures: clone(documentData.measures),
          notes: clone(documentData.notes),
        };
        try {
          set((st) => ({
            editorDocuments: { ...st.editorDocuments, [scoreId]: persistedDoc },
            editorDocumentsMeta: {
              ...st.editorDocumentsMeta,
              [scoreId]: {
                savedAt,
                revision: (st.editorDocumentsMeta?.[scoreId]?.revision || 0) + 1,
              },
            },
            scoreNotes: { ...st.scoreNotes, [scoreId]: persistedDoc.notes },
            scoreNotesMeta: {
              ...st.scoreNotesMeta,
              [scoreId]: {
                savedAt,
                revision: (st.scoreNotesMeta?.[scoreId]?.revision || 0) + 1,
              },
            },
            scores: st.scores.map((s) =>
              s.id === scoreId
                ? {
                    ...s,
                    title: fileName || s.title,
                    composer: persistedDoc.metadata.composer || s.composer,
                    tempo: persistedDoc.metadata.initialTempo || s.tempo,
                    key: persistedDoc.metadata.initialKey || s.key,
                    measures: persistedDoc.measures.length,
                    notes: persistedDoc.notes,
                  }
                : s
            ),
            imports: st.imports.map((imp) =>
              imp.scoreId === scoreId
                ? {
                    ...imp,
                    title: fileName || imp.title,
                    measures: persistedDoc.measures.length,
                    pendingScore: imp.pendingScore
                      ? {
                          ...imp.pendingScore,
                          title: fileName || imp.pendingScore.title,
                          composer: persistedDoc.metadata.composer || imp.pendingScore.composer,
                          measures: persistedDoc.measures.length,
                        }
                      : imp.pendingScore,
                  }
                : imp
            ),
          }));
          return { ok: true, savedAt, document: persistedDoc };
        } catch (err) {
          return { ok: false, error: err?.message || 'Failed to save editor document locally.' };
        }
      },

      saveScoreNotes: (scoreId, notes, options = {}) => {
        if (!scoreId || !Array.isArray(notes)) {
          return { ok: false, error: 'Missing score identifier or invalid notation payload.' };
        }
        if (options?.simulateFail) {
          return { ok: false, error: 'Unable to persist changes cleanly right now.' };
        }
        const savedAt = new Date().toISOString();
        try {
          set((st) => ({
            scoreNotes: { ...st.scoreNotes, [scoreId]: notes },
            scoreNotesMeta: {
              ...st.scoreNotesMeta,
              [scoreId]: {
                savedAt,
                revision: (st.scoreNotesMeta?.[scoreId]?.revision || 0) + 1,
              },
            },
            scores: st.scores.map((s) => (s.id === scoreId ? { ...s, notes } : s)),
          }));
          return { ok: true, savedAt };
        } catch (err) {
          return { ok: false, error: err?.message || 'Failed to save changes locally.' };
        }
      },

      // ---- Practice Activity (lightweight, permanent) ----
      // Only what happened: which piece, when, how long, in which mode.
      // No scores, no note data, no media, no report.
      addPracticeActivity: (activity) =>
        set((st) => {
          const record = {
            id: activity.id || `act-${Date.now()}`,
            scoreId: activity.scoreId,
            scoreTitleSnapshot: activity.scoreTitleSnapshot || 'Score',
            mode: activity.mode || 'follow',
            startedAt: activity.startedAt,
            completedAt: activity.completedAt || new Date().toISOString(),
            durationSeconds: activity.durationSeconds || 0,
            tempoBpm: activity.tempoBpm ?? null,
            rangeSummary: activity.rangeSummary || 'Full score',
            ownerId: 'you',
          };
          return { practiceActivities: [record, ...st.practiceActivities] };
        }),

      deletePracticeActivity: (id) =>
        set((st) => ({ practiceActivities: st.practiceActivities.filter((a) => a.id !== id) })),

      // ---- Performances (explicitly kept media) ----
      // Saving is an explicit act: a session can exist with a recording and still
      // never appear in Performances until the user keeps it.
      savePerformance: (performance) =>
        set((st) => {
          const record = {
            ownerId: 'you',
            visibility: 'private',
            sharedWith: [],
            sharedCommenters: [],
            allowComments: true,
            positionTimeline: null,
            ...performance,
            id: performance.id || `perf-${Date.now()}`,
          };
          return {
            savedPerformances: [record, ...st.savedPerformances],
          };
        }),

      deletePerformance: (id) =>
        set((st) => ({
          savedPerformances: st.savedPerformances.filter((p) => p.id !== id),
          performanceComments: (st.performanceComments || []).filter((c) => c.performanceId !== id),
        })),

      // Sharing a performance grants viewing only. Commenting is a separate,
      // per-person grant, and the owner can turn comments off entirely.
      updatePerformanceSharing: (id, patch) =>
        set((st) => {
          const performance = st.savedPerformances.find((p) => p.id === id);
          if (!performance) return {};
          const next = { ...performance, ...patch };
          const sharedWith = next.sharedWith || [];
          return {
            savedPerformances: st.savedPerformances.map((p) => (p.id === id ? {
              ...next,
              sharedWith,
              sharedCommenters: (next.sharedCommenters || []).filter((personId) => sharedWith.includes(personId)),
            } : p)),
            notifications: [
              ...sharedWith
                .filter((personId) => !(performance.sharedWith || []).includes(personId) && personId !== 'you')
                .map((personId) => ({
                  id: `n-perf-${id}-${personId}`,
                  category: 'performances',
                  recipientId: personId,
                  title: 'A performance was shared with you',
                  body: `${next.scoreTitleSnapshot} — you can watch it, and your access to the score is unchanged.`,
                  time: 'just now',
                  unread: true,
                  href: `/performances/${id}`,
                })),
              ...st.notifications,
            ],
          };
        }),

      // ---- Performance comments (belong to the performance, never the score) ----
      addPerformanceComment: ({ performanceId, body, parentId = null }) =>
        set((st) => {
          const text = (body || '').trim();
          const performance = st.savedPerformances.find((p) => p.id === performanceId);
          if (!text || !performance) return {};
          const comment = {
            id: `c-${Date.now()}-${Math.round(Math.random() * 999)}`,
            performanceId,
            parentId,
            authorId: 'you',
            authorName: 'You',
            body: text,
            createdAt: new Date().toISOString(),
          };
          const notifications = [];

          if (performance.ownerId !== 'you') {
            notifications.push({
              id: `n-comment-${comment.id}`,
              category: 'comments',
              recipientId: performance.ownerId,
              title: 'New comment on your performance',
              body: `${comment.authorName} — ${performance.scoreTitleSnapshot}`,
              time: 'just now',
              unread: true,
              href: `/performances/${performanceId}`,
            });
          }

          if (parentId) {
            const parent = (st.performanceComments || []).find((c) => c.id === parentId);
            if (parent && parent.authorId !== 'you') {
              notifications.push({
                id: `n-reply-${comment.id}`,
                category: 'comments',
                recipientId: parent.authorId,
                title: 'A reply to your comment',
                body: `${comment.authorName} — ${performance.scoreTitleSnapshot}`,
                time: 'just now',
                unread: true,
                href: `/performances/${performanceId}`,
              });
            }
          }

          return {
            performanceComments: [...(st.performanceComments || []), comment],
            notifications: [...notifications, ...st.notifications],
          };
        }),

      updatePerformanceComment: (id, body) =>
        set((st) => {
          const text = (body || '').trim();
          if (!text) return {};
          return {
            performanceComments: (st.performanceComments || []).map((c) => (c.id === id ? { ...c, body: text, editedAt: new Date().toISOString() } : c)),
          };
        }),

      deletePerformanceComment: (id) =>
        set((st) => {
          const removed = new Set([id]);
          (st.performanceComments || []).forEach((c) => { if (c.parentId === id) removed.add(c.id); });
          return { performanceComments: (st.performanceComments || []).filter((c) => !removed.has(c.id)) };
        }),

      setPerformanceCommentsEnabled: (id, allowComments) =>
        set((st) => ({
          savedPerformances: st.savedPerformances.map((p) => (p.id === id ? { ...p, allowComments } : p)),
        })),

      setPreflight: (partial) =>
        set((st) => ({ preflight: { ...st.preflight, ...partial } })),

      // ---- Sharing actions ----
      invitePerson: (scoreId, email, role) =>
        set((st) => {
          const score = st.scores.find((s) => s.id === scoreId);
          const sharing = st.sharing[scoreId] || (score ? defaultSharing(score) : null);
          if (!sharing) return {};
          const personId = `pending-${Date.now()}`;
          const person = { id: personId, name: email, email, role: 'Invitation pending', pendingRole: role || 'Can view' };
          // Also create an invitation record
          const invitation = {
            token: `inv-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
            scoreId,
            invitedBy: 'You',
            invitedEmail: email,
            permission: role || 'Can view',
            status: 'pending',
            personId,
            createdAt: new Date().toISOString().slice(0, 10),
          };
          return {
            sharing: { ...st.sharing, [scoreId]: { ...sharing, people: [...sharing.people, person] } },
            invitations: [...st.invitations, invitation],
            notifications: [
              { id: `n-${Date.now()}`, category: 'sharing', title: 'Invitation sent', body: `${email} has been invited to ${score?.title || 'this score'}.`, time: 'just now', unread: true, href: `/score/${scoreId}` },
              ...st.notifications,
            ],
          };
        }),

      changeMemberRole: (scoreId, personId, role) =>
        set((st) => {
          const sharing = st.sharing[scoreId];
          if (!sharing) return {};
          return {
            sharing: {
              ...st.sharing,
              [scoreId]: {
                ...sharing,
                people: sharing.people.map((p) => (p.id === personId ? { ...p, role: p.role === 'Invitation pending' ? 'Invitation pending' : role, pendingRole: p.role === 'Invitation pending' ? role : p.pendingRole } : p)),
              },
            },
          };
        }),

      removeMember: (scoreId, personId) =>
        set((st) => {
          const sharing = st.sharing[scoreId];
          if (!sharing) return {};
          return {
            sharing: { ...st.sharing, [scoreId]: { ...sharing, people: sharing.people.filter((p) => p.id !== personId) } },
          };
        }),

      resendInvitation: (scoreId, personId) =>
        set((st) => {
          const sharing = st.sharing[scoreId];
          if (!sharing) return {};
          return {
            sharing: {
              ...st.sharing,
              [scoreId]: { ...sharing, people: sharing.people.map((p) => (p.id === personId ? { ...p, resentAt: Date.now() } : p)) },
            },
          };
        }),

      revokeInvitation: (scoreId, personId) =>
        set((st) => {
          const sharing = st.sharing[scoreId];
          if (!sharing) return {};
          // Also update invitation status
          const person = sharing.people.find((p) => p.id === personId);
          const invitations = person
            ? st.invitations.map((inv) => (inv.scoreId === scoreId && inv.invitedEmail === person.email ? { ...inv, status: 'revoked' } : inv))
            : st.invitations;
          return {
            sharing: { ...st.sharing, [scoreId]: { ...sharing, people: sharing.people.filter((p) => p.id !== personId) } },
            invitations,
          };
        }),

      setLinkAccess: (scoreId, access) =>
        set((st) => {
          const score = st.scores.find((s) => s.id === scoreId);
          const sharing = st.sharing[scoreId] || (score ? defaultSharing(score) : null);
          if (!sharing) return {};
          const enabled = access !== 'Off';
          const now = new Date().toISOString();
          // Generate token when enabling for the first time
          const token = enabled && !sharing.link.token ? genToken() : sharing.link.token;
          return {
            sharing: {
              ...st.sharing,
              [scoreId]: {
                ...sharing,
                link: {
                  ...sharing.link,
                  access,
                  enabled,
                  edit: access === 'Can edit',
                  token: enabled ? token : sharing.link.token,
                  createdAt: enabled && !sharing.link.createdAt ? now : sharing.link.createdAt,
                },
              },
            },
          };
        }),

      setLinkDownload: (scoreId, val) =>
        set((st) => {
          const sharing = st.sharing[scoreId];
          if (!sharing) return {};
          return { sharing: { ...st.sharing, [scoreId]: { ...sharing, link: { ...sharing.link, download: val } } } };
        }),

      setLinkPractice: (scoreId, val) =>
        set((st) => {
          const sharing = st.sharing[scoreId];
          if (!sharing) return {};
          return { sharing: { ...st.sharing, [scoreId]: { ...sharing, link: { ...sharing.link, practice: val } } } };
        }),

      setLinkExpiration: (scoreId, expiration) =>
        set((st) => {
          const sharing = st.sharing[scoreId];
          if (!sharing) return {};
          return { sharing: { ...st.sharing, [scoreId]: { ...sharing, link: { ...sharing.link, expiration, expiresAt: computeExpiresAt(expiration) } } } };
        }),

      disableLink: (scoreId) =>
        set((st) => {
          const sharing = st.sharing[scoreId];
          if (!sharing) return {};
          const oldToken = sharing.link.token;
          return {
            revokedShareTokens: oldToken ? [...(st.revokedShareTokens || []), oldToken] : (st.revokedShareTokens || []),
            sharing: { ...st.sharing, [scoreId]: { ...sharing, link: { ...sharing.link, access: 'Off', enabled: false, token: null } } },
          };
        }),

      regenerateLink: (scoreId) =>
        set((st) => {
          const sharing = st.sharing[scoreId];
          if (!sharing) return {};
          const oldToken = sharing.link.token;
          return {
            revokedShareTokens: oldToken ? [...(st.revokedShareTokens || []), oldToken] : (st.revokedShareTokens || []),
            sharing: {
              ...st.sharing,
              [scoreId]: { ...sharing, link: { ...sharing.link, token: genToken(), createdAt: new Date().toISOString() } },
            },
          };
        }),

      // ---- Invitation actions ----
      acceptInvitation: (token) =>
        set((st) => {
          const invitation = st.invitations.find((i) => i.token === token);
          if (!invitation || invitation.status !== 'pending') return {};
          const score = st.scores.find((s) => s.id === invitation.scoreId);
          let scores = st.scores;
          let sharing = st.sharing;
          let sharedScoreId = invitation.scoreId;
          if (score) {
            // Create a separate shared copy — don't modify the owner's original
            sharedScoreId = `${score.id}-shared-${invitation.personId}`;
            if (!st.scores.some((s) => s.id === sharedScoreId)) {
              const sharedScore = {
                ...clone(score),
                id: sharedScoreId,
                sourceScoreId: score.id,
                ownership: 'shared',
                sharedBy: invitation.invitedBy,
                permission: invitation.permission,
                favorite: false,
                folderIds: [],
                created: new Date().toISOString().slice(0, 10),
              };
              scores = [sharedScore, ...st.scores];
            }
            // Convert pending person to actual member in sharing
            const scoreSharing = st.sharing[invitation.scoreId];
            if (scoreSharing) {
              sharing = {
                ...st.sharing,
                [invitation.scoreId]: {
                  ...scoreSharing,
                  people: scoreSharing.people.map((p) =>
                    p.id === invitation.personId
                      ? { ...p, role: invitation.permission, pendingRole: undefined }
                      : p
                  ),
                },
              };
            }
          }
          return {
            scores,
            sharing,
            invitations: st.invitations.map((i) => (i.token === token ? { ...i, status: 'accepted', sharedScoreId } : i)),
            notifications: [
              { id: `n-${Date.now()}`, category: 'sharing', title: 'Invitation accepted', body: `${score?.title || 'Score'} — ${invitation.permission}`, time: 'just now', unread: true, href: `/score/${sharedScoreId}` },
              ...st.notifications,
            ],
          };
        }),

      declineInvitation: (token) =>
        set((st) => ({
          invitations: st.invitations.map((i) => (i.token === token ? { ...i, status: 'declined' } : i)),
        })),

      // ---- Notification actions ----
      markNotificationRead: (id) =>
        set((st) => ({ notifications: st.notifications.map((n) => (n.id === id ? { ...n, unread: false } : n)) })),

      markAllNotificationsRead: () =>
        set((st) => ({ notifications: st.notifications.map((n) => ({ ...n, unread: false })) })),

      // ---- Subscription actions ----
      applyPrototypePurchase: (/** @type {Record<string, any>} */ opts = {}) => {
        const { planId, interval, sessionKey, baselineSubscription } = opts;
        if (planId !== 'plus' && planId !== 'pro') {
          return { ok: false, error: 'Only Plus or Pro plans can be activated via demo checkout.' };
        }
        const safeInterval = interval === 'yearly' ? 'yearly' : 'monthly';
        const st = get();
        const planDef = st.plans?.[planId];
        if (!planDef) {
          return { ok: false, error: 'Selected plan could not be found.' };
        }
        const amount = safeInterval === 'yearly' ? planDef.priceYearly : planDef.priceMonthly;
        const base = baselineSubscription || st.subscription;
        const renewal = base?.renewal || 'Nov 15, 2026';
        const completedAt = new Date().toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        });

        set({
          subscription: {
            ...base,
            plan: planId,
            status: 'active',
            billingInterval: safeInterval,
            renewal,
            cancelAt: null,
            pendingPlan: null,
            pendingBillingInterval: null,
            pendingEffectiveAt: null,
            payment: null,
          },
          checkout: {
            status: 'complete',
            isPrototype: true,
            planId,
            interval: safeInterval,
            amount,
            completedAt,
            sessionKey: sessionKey || null,
          },
        });
        return { ok: true, planId, interval: safeInterval, amount, completedAt };
      },

      applyPrototypePlanUpgrade: (/** @type {Record<string, any>} */ opts = {}) => {
        const { planId, interval, baselineSubscription } = opts;
        if (planId !== 'plus' && planId !== 'pro') {
          return { ok: false, error: 'Invalid target upgrade plan.' };
        }
        const safeInterval = interval === 'yearly' ? 'yearly' : 'monthly';
        const st = get();
        const base = baselineSubscription || st.subscription;
        set({
          subscription: {
            ...base,
            plan: planId,
            status: 'active',
            billingInterval: safeInterval,
            renewal: base?.renewal || 'Nov 15, 2026',
            cancelAt: null,
            pendingPlan: null,
            pendingBillingInterval: null,
            pendingEffectiveAt: null,
            payment: null,
          },
        });
        return { ok: true, planId, interval: safeInterval };
      },

      schedulePrototypePlanChange: (/** @type {Record<string, any>} */ opts = {}) => {
        const { planId, interval, effectiveAt, baselineSubscription } = opts;
        if (!['free', 'plus', 'pro'].includes(planId)) {
          return { ok: false, error: 'Invalid target plan for scheduled change.' };
        }
        const st = get();
        const base = baselineSubscription || st.subscription;
        const nextInterval = planId === 'free' ? 'monthly' : (interval === 'yearly' ? 'yearly' : 'monthly');
        const effective = effectiveAt || base?.renewal || 'Nov 15, 2026';

        set({
          subscription: {
            ...base,
            status: base?.status === 'trialing' ? 'trialing' : 'active',
            cancelAt: null,
            pendingPlan: planId,
            pendingBillingInterval: nextInterval,
            pendingEffectiveAt: effective,
            payment: null,
          },
        });
        return { ok: true, pendingPlan: planId, pendingBillingInterval: nextInterval, pendingEffectiveAt: effective };
      },

      cancelPrototypePendingChange: (/** @type {Record<string, any>} */ opts = {}) => {
        const { baselineSubscription } = opts;
        const st = get();
        const base = baselineSubscription || st.subscription;
        const wasCancelling = base?.status === 'cancelling' || base?.status === 'cancel_at_period_end';
        set({
          subscription: {
            ...base,
            status: wasCancelling ? 'active' : (base?.status || 'active'),
            cancelAt: null,
            pendingPlan: null,
            pendingBillingInterval: null,
            pendingEffectiveAt: null,
            payment: null,
          },
        });
        return { ok: true };
      },

      cancelSubscription: (/** @type {Record<string, any>} */ opts = {}) => {
        const { baselineSubscription } = opts;
        const st = get();
        const base = baselineSubscription || st.subscription;
        const effective = base?.renewal || 'Nov 15, 2026';
        set({
          subscription: {
            ...base,
            status: 'cancel_at_period_end',
            cancelAt: effective,
            pendingPlan: null,
            pendingBillingInterval: null,
            pendingEffectiveAt: null,
          },
        });
        return { ok: true, cancelAt: effective };
      },

      resumeSubscription: (/** @type {Record<string, any>} */ opts = {}) => {
        const { baselineSubscription } = opts;
        const st = get();
        const base = baselineSubscription || st.subscription;
        set({
          subscription: {
            ...base,
            status: 'active',
            cancelAt: null,
            pendingPlan: null,
            pendingBillingInterval: null,
            pendingEffectiveAt: null,
          },
        });
        return { ok: true };
      },

      downgradeToFree: () =>
        set((st) => ({
          subscription: {
            ...st.subscription,
            status: 'cancelling',
            cancelAt: st.subscription.renewal,
            pendingPlan: 'free',
            pendingBillingInterval: 'monthly',
            pendingEffectiveAt: st.subscription.renewal,
          },
        })),

      // ---- Account actions ----
      setAvatar: (avatar) => set((st) => ({ account: { ...st.account, avatar } })),
      setDisplayName: (displayName) => set((st) => ({ account: { ...st.account, displayName } })),
      updateBillingProfile: ({ billingEmail, billingName, billingAddress }) =>
        set((st) => ({
          account: {
            ...st.account,
            billingEmail:
              typeof billingEmail === 'string' ? billingEmail.trim() : st.account.billingEmail,
            billingName:
              typeof billingName === 'string' ? billingName.trim() : st.account.billingName,
            billingAddress: billingAddress
              ? {
                  line1: String(billingAddress.line1 ?? '').trim(),
                  cityStatePostal: String(billingAddress.cityStatePostal ?? '').trim(),
                  country: String(billingAddress.country ?? '').trim(),
                }
              : st.account.billingAddress,
          },
        })),
      addPrototypePaymentMethod: () => {
        const st = get();
        const current = Array.isArray(st.paymentMethods)
          ? st.paymentMethods
          : clone(paymentMethodsSeed);
        const nextSample =
          SAMPLE_ADDITIONAL_PAYMENT_METHODS.find(
            (candidate) =>
              !current.some(
                (pm) => pm.brand === candidate.brand && pm.last4 === candidate.last4
              )
          ) || {
            brand: 'Visa',
            last4: String(1000 + ((current.length * 137 + 881) % 9000)).slice(-4),
            expMonth: '09',
            expYear: '2029',
          };
        const newMethod = {
          id: `pm-sample-${Date.now()}-${current.length + 1}`,
          ...nextSample,
          isDefault: current.length === 0,
          isPrototype: true,
        };
        set({ paymentMethods: [...current, newMethod] });
        return { ok: true, paymentMethod: newMethod };
      },
      setDefaultPrototypePaymentMethod: (id) =>
        set((st) => {
          const current = Array.isArray(st.paymentMethods)
            ? st.paymentMethods
            : clone(paymentMethodsSeed);
          return {
            paymentMethods: current.map((pm) => ({
              ...pm,
              isDefault: pm.id === id,
            })),
          };
        }),
      removePrototypePaymentMethod: (id) =>
        set((st) => {
          const current = Array.isArray(st.paymentMethods)
            ? st.paymentMethods
            : clone(paymentMethodsSeed);
          const remaining = current.filter((pm) => pm.id !== id);
          if (remaining.length > 0 && !remaining.some((pm) => pm.isDefault)) {
            remaining[0] = { ...remaining[0], isDefault: true };
          }
          return { paymentMethods: remaining };
        }),
      updateEmail: (email) => set((st) => ({ account: { ...st.account, email } })),
      setPendingEmail: (pendingEmail) => set((st) => ({ account: { ...st.account, pendingEmail } })),
      confirmPendingEmail: () =>
        set((st) => ({
          account: {
            ...st.account,
            email: st.account.pendingEmail || st.account.email,
            pendingEmail: null,
            emailVerified: true,
          },
        })),
      cancelPendingEmail: () => set((st) => ({ account: { ...st.account, pendingEmail: null } })),
      resendEmailVerification: () =>
        set((st) => ({
          notifications: [
            {
              id: `n-${Date.now()}`,
              category: 'security',
              title: 'Verification email sent',
              body: `A new confirmation link was sent to ${st.account.pendingEmail || st.account.email}.`,
              time: 'just now',
              unread: true,
              href: '/settings/account',
            },
            ...st.notifications,
          ],
        })),
      setEmailVerified: (verified) =>
        set((st) => ({
          account: {
            ...st.account,
            emailVerified: Boolean(verified),
          },
        })),
      signOutSession: (id) =>
        set((st) => {
          const target = (st.account.sessions || []).find((s) => s.id === id);
          const sessions = (st.account.sessions || []).filter((s) => s.id !== id);
          const activity = target
            ? [
                {
                  id: `act-${Date.now()}`,
                  type: 'session',
                  title: 'Session signed out',
                  detail: `${target.browser} on ${target.device} · ${target.location}`,
                  timestamp: 'Just now',
                },
              ]
            : [];
          return {
            account: {
              ...st.account,
              sessions,
              securityActivity: [...activity, ...(st.account.securityActivity || [])],
            },
          };
        }),
      signOutAllOtherSessions: () =>
        set((st) => {
          const otherCount = (st.account.sessions || []).filter((s) => !s.current).length;
          const sessions = (st.account.sessions || []).filter((s) => s.current);
          const activity = otherCount > 0
            ? [
                {
                  id: `act-${Date.now()}`,
                  type: 'session',
                  title: 'Other sessions signed out',
                  detail: `${otherCount} session${otherCount > 1 ? 's' : ''} ended`,
                  timestamp: 'Just now',
                },
              ]
            : [];
          return {
            account: {
              ...st.account,
              sessions,
              securityActivity: [...activity, ...(st.account.securityActivity || [])],
            },
          };
        }),
      setNotificationSetting: (key, value) =>
        set((st) => ({
          notificationPrefs: {
            ...st.notificationPrefs,
            [key]: value,
          },
        })),
      addSecurityActivity: (activity) =>
        set((st) => ({
          account: {
            ...st.account,
            securityActivity: [
              { id: `act-${Date.now()}`, timestamp: 'Just now', ...activity },
              ...(st.account.securityActivity || []),
            ],
          },
        })),
      setMfaMethod: (method, enabled, extra = {}) =>
        set((st) => ({
          account: {
            ...st.account,
            mfa: { ...st.account.mfa, [method]: enabled, ...extra },
          },
        })),

      // ---- Preferences & notifications ----
      updatePreferences: (partial) =>
        set((st) => ({ preferences: { ...st.preferences, ...partial } })),
      toggleNotificationPref: (cat, channel) =>
        set((st) => ({
          notificationPrefs: {
            ...st.notificationPrefs,
            [cat]: { ...st.notificationPrefs[cat], [channel]: !st.notificationPrefs[cat][channel] },
          },
        })),

      // ---- Reset ----
      resetPrototype: () =>
        set(() => ({
          scores: clone(seedScores),
          folders: clone(seedFolders),
          imports: clone(seedImports),
          recognitionIssues: clone(recognitionIssuesSeed),
          scoreNotes: {},
          scoreNotesMeta: {},
          editorDocuments: {},
          editorDocumentsMeta: {},
          practiceActivities: clone(seedPracticeActivities),
          savedPerformances: clone(seedSavedPerformances),
          performanceComments: [],
          teamMembers: clone(seedTeamMembers),
          preflight: { modelReady: false, micGranted: false, midiConnected: false, cameraGranted: false },
          sharing: {},
          invitations: [],
          revokedShareTokens: [],
          notifications: clone(seedNotifications),
          subscription: clone(subscriptionSeed),
          paymentMethods: clone(paymentMethodsSeed),
          billingHistory: clone(seedBillingHistory),
      checkout: clone(checkoutSeed),
          account: clone(accountSeed),
          preferences: clone(preferencesSeed),
          notificationPrefs: clone(notificationPrefsSeed),
          plans: seedPlans,
        })),
    }),
    {
      name: 'yueora-prototype',
      version: 9,
      migrate: (persistedState, version) => migratePrototypeState(persistedState, version),
    }
  )
);