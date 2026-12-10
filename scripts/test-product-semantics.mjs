import fs from 'node:fs';
import path from 'node:path';
import {
  isRecentNotificationTime,
  filterNotificationsForRecipient,
  filterNotificationsByTab,
  formatNotificationBadge,
} from '../src/lib/notificationSemantics.js';
import { getSidebarSubscriptionSummary } from '../src/lib/commercialEntitlements.js';
import { getActiveWorkspace } from '../src/lib/navigation.js';
import {
  MAX_SCORE_FILE_BYTES,
  validateSelectedFiles,
  formatFileSize,
  stripFileExtension,
} from '../src/lib/scoreFiles.js';
import {
  practiceWeek,
  practiceFourWeeks,
  getSortedCompletedPracticeActivities,
  getRecentlyPracticed,
  getFromRepertoire,
} from '../src/lib/practiceStats.js';
import { helpArticles, helpCategories, scores as seedScores, practiceActivities as seedActivities } from '../src/lib/mockData.js';
import {
  HELP_CONTENT_TYPES,
  HELP_TOPIC_DESCRIPTIONS,
  getHelpContentType,
  getHelpArticleGroups,
  getPopulatedHelpCategories,
  getTopicArticles,
  searchHelpArticles,
} from '../src/lib/help.js';
import {
  FEEDBACK_TYPES,
  getFeedbackCapabilities,
  setFeedbackServiceAdapter,
  validateFeedbackPayload,
  createFeedback,
} from '../src/lib/feedbackService.js';
import {
  TICKET_CATEGORIES,
  TICKET_STATUSES,
  SUPPORT_NOTIFICATION_EVENTS,
  getSupportCapabilities,
  setSupportServiceAdapter,
  validateAttachment,
  buildSafeSupportContext,
  createTicket,
  listMyTickets,
  getTicket,
  replyTicket,
  submitGuestAccessRequest,
} from '../src/lib/supportService.js';

console.log('🧪 Running Yueora Product Semantics Regression Tests...\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    console.log(`  ✓ [PASS] ${message}`);
    passedTests++;
  } else {
    console.error(`  ❌ [FAIL] ${message}`);
    failedTests++;
  }
}

// -----------------------------------------------------------------------------
// 1. NOTIFICATIONS PRODUCT SEMANTICS
// -----------------------------------------------------------------------------
console.log('--- Notifications Product Semantics ---');

// 1.1 Recipient Filtering
const sampleNotifications = [
  { id: '1', recipientId: 'you', title: 'Your score was reviewed', read: false, time: '2m', category: 'comment' },
  { id: '2', recipientId: null, title: 'System maintenance', read: true, time: '1h', category: 'system' },
  { id: '3', recipientId: 'other-user', title: 'Private message for other', read: false, time: '5h', category: 'sharing' },
  { id: '4', recipientId: 'you', title: 'Performance uploaded', read: false, time: '1d', category: 'performances' },
  { id: '5', recipientId: 'you', title: 'Import complete', read: true, time: '2d', category: 'imports' },
];

const mine = filterNotificationsForRecipient(sampleNotifications, 'you');
assert(mine.length === 4, 'Recipient scoping excludes other prototype users (4 of 5 kept)');
assert(!mine.some((n) => n.recipientId === 'other-user'), 'No notification addressed to other-user is present');

// 1.2 Category Filters via filterNotificationsByTab
const unreadItems = filterNotificationsByTab(mine, 'unread');
assert(unreadItems.length === 2, 'Unread filter correctly identifies unread items (2 unread)');

const performanceItems = filterNotificationsByTab(mine, 'performances');
assert(performanceItems.length === 1 && performanceItems[0].id === '4', 'Performances filter matches performances category');

const importItems = filterNotificationsByTab(mine, 'imports');
assert(importItems.length === 1 && importItems[0].id === '5', 'Imports filter matches imports category');

const systemItems = filterNotificationsByTab(mine, 'system');
assert(systemItems.length === 1 && systemItems[0].id === '2', 'System filter matches exact system category (pre-regression truth)');

// 1.3 Today vs Earlier Time Grouping Helper
assert(isRecentNotificationTime('just now') === true, 'Time "just now" is grouped under Today');
assert(isRecentNotificationTime('2m') === true, 'Time "2m" is grouped under Today');
assert(isRecentNotificationTime('1h') === true, 'Time "1h" is grouped under Today');
assert(isRecentNotificationTime('5h') === true, 'Time "5h" is grouped under Today');
assert(isRecentNotificationTime('2m ago') === true, 'Time "2m ago" is grouped under Today');
assert(isRecentNotificationTime('1h ago') === true, 'Time "1h ago" is grouped under Today');
assert(isRecentNotificationTime('1d') === false, 'Time "1d" is grouped under Earlier');
assert(isRecentNotificationTime('2d') === false, 'Time "2d" is grouped under Earlier');
assert(isRecentNotificationTime('3d') === false, 'Time "3d" is grouped under Earlier');
assert(isRecentNotificationTime('1w') === false, 'Time "1w" is grouped under Earlier');
assert(isRecentNotificationTime('2024-01-01') === false, 'Date string is grouped under Earlier');

// 1.4 Notifications Source Code Contract
const notifCode = fs.readFileSync('src/pages/Notifications.jsx', 'utf8');
assert(notifCode.includes('filterNotificationsForRecipient'), 'Notifications imports and uses filterNotificationsForRecipient');
assert(notifCode.includes('filterNotificationsByTab'), 'Notifications imports and uses filterNotificationsByTab');
assert(notifCode.includes('size="standard"'), 'Notifications uses AppPage size="standard" (desktop width preserved)');
assert(!notifCode.includes('size="compact"'), 'Notifications does NOT use compact width');
assert(notifCode.includes('unreadCount'), 'Notifications displays dynamic unread count');
assert(notifCode.includes("key: 'sharing', label: 'Scores'"), 'Notifications preserves Scores filter tab');
assert(notifCode.includes("key: 'performances', label: 'Preserved Takes'"), 'Notifications preserves Preserved Takes filter tab');
assert(notifCode.includes("key: 'comments', label: 'Comments'"), 'Notifications preserves Comments filter tab');
assert(notifCode.includes("key: 'imports', label: 'Imports'"), 'Notifications preserves Imports filter tab');
assert(notifCode.includes("key: 'system', label: 'System'"), 'Notifications preserves System filter tab');

// -----------------------------------------------------------------------------
// 2. PERFORMANCES ROUTING CONTRACT
// -----------------------------------------------------------------------------
console.log('--- Performances Routing Contract ---');
const perfCode = fs.readFileSync('src/pages/Performances.jsx', 'utf8');
assert(perfCode.includes('to="/practice"'), 'Performances empty state links to /practice');
assert(!perfCode.includes('to="/library"'), 'Performances empty state does NOT link to /library');

// -----------------------------------------------------------------------------
// 3. PRACTICE & REPERTOIRE PRODUCT STRUCTURE & GLOBAL SEARCH HYGIENE
// -----------------------------------------------------------------------------
console.log('--- Practice & Repertoire Product Structure & Global Search ---');
const practiceHubCode = fs.readFileSync('src/pages/PracticeHub.jsx', 'utf8');
assert(
  !practiceHubCode.includes('Continue practicing') &&
  !practiceHubCode.includes('Ready to continue') &&
  !practiceHubCode.includes('StretchedSurfaceLink') &&
  !practiceHubCode.includes('getContinuePracticingEntry') &&
  !practiceHubCode.includes('lastMeasure'),
  'PracticeHub completely removes Continue practicing card, Ready to continue, StretchedSurfaceLink, and Bar {lastMeasure}'
);
assert(practiceHubCode.includes('Practice Sessions'), 'PracticeHub uses unified "Practice Sessions" metric label');
assert(practiceHubCode.includes('Pieces Practiced'), 'PracticeHub uses unified "Pieces Practiced" metric label');
const libCode = fs.readFileSync('src/pages/Library.jsx', 'utf8');
assert(libCode.includes('<FoldersPopover'), 'Library renders collapsible FoldersPopover for folder management');
assert(!libCode.includes('<LibrarySubRail'), 'Library removes permanent 208px LibrarySubRail column');
assert(!libCode.includes('Pick up where you left off') && !libCode.includes('Resume playing'), 'Library removes duplicate Resume playing hero card');
const appShellCode = fs.readFileSync('src/components/app-shell/AppShell.jsx', 'utf8');
const sidebarCode = fs.readFileSync('src/components/app-shell/Sidebar.jsx', 'utf8');
assert(appShellCode.includes('<SearchPalette'), 'AppShell mounts single Global SearchPalette instance');
assert(!sidebarCode.includes('SearchPalette') && !sidebarCode.includes("addEventListener('keydown'"), 'Sidebar does NOT duplicate SearchPalette or Cmd+K listener');

// -----------------------------------------------------------------------------
// 4. LANDING RESPONSIVE CONTENT ORDER
// -----------------------------------------------------------------------------
console.log('--- Landing Responsive Content Order ---');
const landingCode = fs.readFileSync('src/pages/Landing.jsx', 'utf8');
const journeyIdx = landingCode.indexOf('journeySteps.map');
const stepsColIdx = landingCode.lastIndexOf('lg:col-span-5', journeyIdx);
const visualColIdx = landingCode.indexOf('lg:col-span-7', journeyIdx);
assert(stepsColIdx !== -1 && visualColIdx !== -1 && stepsColIdx < visualColIdx, 'Landing journey steps list (col-span-5) precedes dynamic preview (col-span-7)');

// -----------------------------------------------------------------------------
// 5. PRACTICE SESSION CONTROL TOGGLE SEMANTICS
// -----------------------------------------------------------------------------
console.log('--- Practice Session Control Toggle Semantics ---');
const practiceCode = fs.readFileSync('src/pages/PracticeSession.jsx', 'utf8');
assert(practiceCode.includes('<Toggle') && practiceCode.includes('aria-label="Loop playback"'), 'PracticeSession uses canonical Toggle for stateful controls');
assert(!practiceCode.includes('<Button intent="primary" onClick={() => setLoop'), 'Loop toggle does NOT use dominant Button intent="primary"');
assert(!practiceCode.includes('PracticeControlButton'), 'PracticeSession does NOT use dead PracticeControlButton wrapper');
assert(!fs.existsSync('src/components/practice/PracticeControlButton.jsx'), 'Dead PracticeControlButton.jsx is completely removed');

// -----------------------------------------------------------------------------
// 6. SWITCHER CONSOLIDATION & FILTERTABS INDEPENDENCE SEMANTICS
// -----------------------------------------------------------------------------
console.log('--- Switcher Consolidation & FilterTabs Independence ---');

// 6.1 Performances retains two-level switcher hierarchy
assert(perfCode.includes('<SegmentedControl value={tab} onValueChange={setTab} size="regular"'), 'Performances uses Regular SegmentedControl for top-level view switch');
assert(perfCode.includes("value: 'mine', label: 'My preserved takes'") && perfCode.includes("value: 'shared', label: 'Shared with me'"), 'Performances preserves exact mine/shared options');
assert(perfCode.includes("useState('mine')"), 'Performances preserves default tab="mine"');
assert(perfCode.includes('<FilterTabs') && perfCode.includes('<FilterTab'), 'Performances retains FilterTabs independently for Level 2 filtering');
assert(perfCode.includes("value: 'all', label: 'All takes'") && perfCode.includes("value: 'audio', label: 'Audio'") && perfCode.includes("value: 'video', label: 'Video'"), 'Performances preserves all/audio/video FilterTab values');
assert(perfCode.includes("useState('all')"), 'Performances preserves default kind="all"');
assert(perfCode.includes('size="standard"') || perfCode.includes('<AppPage size="standard">'), 'Performances preserves standard AppPage width');

// 6.2 Library preserves navigation + FilterTabs + Compact SegmentedControl
assert(libCode.includes('size="compact"'), 'Library uses Compact SegmentedControl for local Grid/List toolbar layout toggle');
assert(libCode.includes('value="grid"') && libCode.includes('value="list"'), 'Library preserves grid/list layout values');
assert(libCode.includes("params.get('layout') || 'grid'"), 'Library preserves default layout="grid"');
assert(libCode.includes('<FilterTabs') && libCode.includes('aria-label="Repertoire views"'), 'Library retains FilterTabs for repertoire views');
assert(!libCode.includes('<SegmentedControl value={active}'), 'Library does NOT compress folio navigation into SegmentedControl');

// 6.3 Pricing preserves Regular SegmentedControl + commercial logic
const pricingCode = fs.readFileSync('src/pages/Pricing.jsx', 'utf8');
assert(pricingCode.includes('size="regular"'), 'Pricing uses Regular SegmentedControl for billing cycle switch');
assert(pricingCode.includes('value="monthly"') && pricingCode.includes('value="yearly"'), 'Pricing preserves monthly/yearly billing values');
assert(pricingCode.includes('useState(false)'), 'Pricing preserves default monthly billing state');
assert(pricingCode.includes('yearlySavingPercent') && pricingCode.includes('monthlyEquivalent'), 'Pricing retains annual savings & monthly equivalent commercial helpers');

// 6.4 Editor preserves Regular SegmentedControl + separates tool buttons & inspector
const editorCode = fs.readFileSync('src/pages/Editor.jsx', 'utf8');
assert(editorCode.includes('<SegmentedControl value={view} onValueChange={setView} size="regular"'), 'Editor uses Regular SegmentedControl for primary workspace view mode');
assert(editorCode.includes('value="score"') && editorCode.includes('value="original"') && editorCode.includes('value="split"'), 'Editor preserves score/original/split view values');
assert(editorCode.includes("useState('score')"), 'Editor preserves default view="score"');
assert(editorCode.includes('<EditorToolButton') && editorCode.includes('<EditorInspector'), 'Editor preserves EditorToolButton & EditorInspector independently');

// 6.5 PreferencesSettings preserves Compact SegmentedControl + existing Switch/Slider/NativeSelect
const prefsCode = fs.readFileSync('src/pages/settings/PreferencesSettings.jsx', 'utf8');
assert(prefsCode.includes('size="compact"'), 'PreferencesSettings uses Compact SegmentedControl for Page fit');
assert(prefsCode.includes('value="width"') && prefsCode.includes('value="page"'), 'PreferencesSettings preserves width/page Page fit options');
assert(prefsCode.includes('<Switch') && prefsCode.includes('<Slider') && prefsCode.includes('<NativeSelect'), 'PreferencesSettings preserves Switch, Slider, and NativeSelect controls');

// 6.6 Settings navigation, Imports, Help, Notifications keep own patterns
const settingsCode = fs.readFileSync('src/pages/Settings.jsx', 'utf8');
const importsCode = fs.readFileSync('src/pages/Imports.jsx', 'utf8');
const helpCode = fs.readFileSync('src/pages/Help.jsx', 'utf8');
const reviewCode = fs.readFileSync('src/pages/RecognitionReview.jsx', 'utf8');
assert(settingsCode.includes('<NavLink') && !settingsCode.includes('SegmentedControl'), 'Settings keeps route NavLink navigation outside SegmentedControl');
assert(importsCode.includes('<FilterTabs') && !importsCode.includes('SegmentedControl'), 'Imports retains FilterTabs independently');
assert(
  helpCode.includes('FilterTabs') &&
  !helpCode.includes('getTopicCardsData') &&
  !helpCode.includes('StretchedSurfaceLink') &&
  helpCode.includes('size="full"') &&
  !helpCode.includes('SegmentedControl'),
  'Help Center uses full-bleed band layout and in-place FilterTabs instead of Topic Cards or SegmentedControl'
);
assert(notifCode.includes('<FilterTabs') && !notifCode.includes('SegmentedControl'), 'Notifications retains FilterTabs independently');
assert(reviewCode.includes('<Tabs') && !reviewCode.includes('SegmentedControl'), 'RecognitionReview keeps Radix Tabs mobile view toggle');

// -----------------------------------------------------------------------------
// 7. WORKFLOW REFINEMENT, NAVIGATION, FILE VALIDATION & COPY CONSISTENCY
// -----------------------------------------------------------------------------
console.log('--- Workflow Refinement, Navigation & File Validation ---');

// 7.1 Unified Workspace Navigation Mapping (Desktop Sidebar & Mobile Nav)
assert(getActiveWorkspace('/practice') === 'practice', 'Route /practice activates Practice workspace');
assert(getActiveWorkspace('/practice/history') === 'practice', 'Nested route /practice/history activates Practice workspace');
assert(getActiveWorkspace('/score/moonlight/setup') === 'practice', 'Route /score/:id/setup activates Practice workspace');
assert(getActiveWorkspace('/library') === 'repertoire', 'Route /library activates Repertoire workspace');
assert(getActiveWorkspace('/score/moonlight') === 'repertoire', 'Nested route /score/:id activates Repertoire workspace');
assert(getActiveWorkspace('/performances') === 'performances', 'Route /performances activates Preserved Takes workspace');
assert(getActiveWorkspace('/performances/perf-1') === 'performances', 'Nested route /performances/:id activates Preserved Takes workspace');
assert(getActiveWorkspace('/imports') === null, 'Secondary route /imports does NOT falsely activate primary workspace');
assert(getActiveWorkspace('/add-score') === null, 'Secondary route /add-score does NOT falsely activate primary workspace');

const sidebarNavItemCode = fs.readFileSync('src/components/app-shell/SidebarNavItem.jsx', 'utf8');
const mobileNavCode = fs.readFileSync('src/components/app-shell/MobileNav.jsx', 'utf8');
assert(sidebarCode.includes('getActiveWorkspace') && sidebarNavItemCode.includes('isActive'), 'Desktop Sidebar shares getActiveWorkspace source of truth');
assert(mobileNavCode.includes('getActiveWorkspace'), 'MobileNav shares getActiveWorkspace source of truth');

// 7.2 Real Score File Validation Helper
const validPdf = { name: 'Clair_de_Lune.pdf', size: 2048, type: 'application/pdf' };
const badExt = { name: 'notes.txt', size: 100, type: 'text/plain' };
const emptyFile = { name: 'empty.pdf', size: 0, type: 'application/pdf' };
const hugeFile = { name: 'huge.pdf', size: MAX_SCORE_FILE_BYTES + 1, type: 'application/pdf' };
const res1 = validateSelectedFiles([validPdf, badExt, emptyFile, hugeFile], 'pdf', []);
assert(res1.accepted.length === 1 && res1.accepted[0].name === 'Clair_de_Lune.pdf', 'validateSelectedFiles accepts valid PDF file');
assert(res1.errors.length === 3, 'validateSelectedFiles rejects unsupported format, 0-byte, and >50MB files');
const dupRes = validateSelectedFiles([validPdf], 'pdf', [{ name: 'Clair_de_Lune.pdf', size: 2048 }]);
assert(dupRes.accepted.length === 0 && dupRes.errors.length === 1, 'validateSelectedFiles rejects duplicate file selection');
assert(formatFileSize(1536) === '1.5 KB', 'formatFileSize formats KB accurately');
assert(stripFileExtension('Clair_de_Lune.musicxml') === 'Clair de Lune', 'stripFileExtension formats piece title cleanly');

// 7.3 Workflow Source Contracts
const appCode = fs.readFileSync('src/App.jsx', 'utf8');
const addScoreCode = fs.readFileSync('src/pages/AddScore.jsx', 'utf8');
const importDetailCode = fs.readFileSync('src/pages/ImportDetail.jsx', 'utf8');
const storeCode = fs.readFileSync('src/stores/prototypeStore.js', 'utf8');
assert(appCode.includes('startImportLifecycle'), 'AppShell/AuthenticatedApp mounts background startImportLifecycle');
assert(!importsCode.includes('setInterval'), 'Imports page does NOT rely on page-local setInterval for processing');
assert(importsCode.includes('emptyCopyByTab') && importsCode.includes('View all imports'), 'Imports keeps filter-specific emptyCopyByTab mapping and View all imports action');
assert(libCode.includes("i.status === 'needs_review' || i.status === 'failed'") && libCode.includes('<CountBadge tone="attention">'), 'Library Imports CountBadge counts only needs_review + failed with attention tone');
assert(!libCode.includes("const activeImports = imports.filter((i) => i.status === 'processing' || i.status === 'needs_review')"), 'Library no longer groups processing into Imports attention badge');
assert(addScoreCode.includes('validateSelectedFiles') && addScoreCode.includes('getUserMedia') && addScoreCode.includes('readMusicXmlMetadata'), 'AddScore uses real file picker validation, camera capture, and MusicXML inspection');
assert(importDetailCode.includes('validateSelectedFiles') && importDetailCode.includes('cancelImport') && importDetailCode.includes("replaceTarget?.scope === 'all'"), 'ImportDetail validates replaced source files, supports Cancel import, and distinguishes single-page vs whole-source replace');
assert(reviewCode.includes('unreviewedIssues') && reviewCode.includes('markRemainingIssuesSkipped'), 'RecognitionReview requires explicit confirmation before skipping unreviewed issues');
assert(reviewCode.includes('setScanPage') && reviewCode.includes('totalPages'), 'RecognitionReview supports multi-page original scan navigation synced to active issue');
assert(editorCode.includes('saveScoreNotes') && editorCode.includes('returnTo') && editorCode.includes('Retry'), 'Editor persists score notes locally, preserves review return context, and offers Retry on save failure');
assert(storeCode.includes('transitionKey') && storeCode.includes('setRecognitionIssueStatus') && storeCode.includes('saveScoreNotes'), 'PrototypeStore deduplicates import notifications and persists review/editor state cleanly');

// Global Action Architecture (Add Score is a global action, never a workspace or page-header primary CTA)
const extractPageHeader = (code) => {
  const m = code.match(/^([ \t]*)<PageHeader\b[\s\S]*?\r?\n\1\/>/m);
  return m ? m[0] : '';
};
const practiceHeader = extractPageHeader(practiceHubCode);
const libraryHeader = extractPageHeader(libCode);
const importsHeader = extractPageHeader(importsCode);

assert(sidebarCode.includes('desktop-add-score') && sidebarCode.includes('to="/add-score"'), 'Desktop Sidebar Global Actions exposes single Add score action navigating to /add-score');
assert((mobileNavCode.match(/to="\/add-score"/g) || []).length === 1 && mobileNavCode.includes('aria-label="Add score"'), 'Mobile bottom navigation exposes single central Add score Plus trigger navigating to /add-score');
const primaryNavBlock = sidebarCode.match(/<nav[\s\S]*?<\/nav>/)?.[0] || '';
assert(
  primaryNavBlock.includes('to="/practice"') &&
  primaryNavBlock.includes('to="/library"') &&
  primaryNavBlock.includes('to="/performances"') &&
  !primaryNavBlock.includes('/add-score') &&
  !primaryNavBlock.includes('/imports') &&
  !primaryNavBlock.includes('/settings') &&
  !primaryNavBlock.includes('/help'),
  'Sidebar Primary Navigation (<nav>) contains strictly three primary Workspaces (Practice, Repertoire, Preserved Takes)'
);
assert(
  practiceHeader.includes('title="Practice"') &&
  practiceHeader.includes('description=') &&
  !practiceHeader.includes('primaryAction') &&
  !practiceHeader.includes('secondaryAction') &&
  !practiceHeader.includes('/add-score') &&
  !practiceHeader.includes('/library') &&
  !practiceHeader.includes('Browse Repertoire'),
  'Practice PageHeader preserves title + description and removes both Add score and redundant Browse Repertoire links'
);
assert(
  libraryHeader.includes('title={headerTitle}') &&
  !libraryHeader.includes('primaryAction') &&
  !libraryHeader.includes('repertoire-add-score') &&
  !libraryHeader.includes('/add-score') &&
  libraryHeader.includes('repertoire-imports-link') &&
  libraryHeader.includes('to="/imports"') &&
  libraryHeader.includes('{attentionImports > 0 && <CountBadge tone="attention">{attentionImports}</CountBadge>}'),
  'Repertoire PageHeader removes Add score primaryAction while keeping Imports link and attentionImports CountBadge'
);
assert(
  importsHeader.includes('title="Imports"') &&
  !importsHeader.includes('primaryAction') &&
  !importsHeader.includes('imports-add-score') &&
  !importsHeader.includes('/add-score') &&
  !importsCode.includes('Plus'),
  'Imports PageHeader removes Add score primaryAction and drops unused Plus icon import'
);
const practiceEmptyBlock = (practiceHubCode.match(/!hasPracticeHistory && activeScores\.length === 0 \? \([\s\S]*?<\/Surface>\s*\) :/) || [''])[0];
assert(
  practiceEmptyBlock.includes('Add your first score') &&
  practiceEmptyBlock.includes('to="/add-score"') &&
  !practiceEmptyBlock.includes('Browse Repertoire') &&
  !practiceEmptyBlock.includes('to="/library"'),
  'Practice zero-score EmptyState retains Add your first score CTA and removes redundant Browse Repertoire CTA'
);
const recentHeaderBlock = (practiceHubCode.match(/data-qa="practice-recent-header"[\s\S]*?<Surface/) || [''])[0];
const rhythmHeaderBlock = (practiceHubCode.match(/data-qa="practice-weekly-rhythm-header"[\s\S]*?<Notice/) || [''])[0];
assert(
  practiceHubCode.includes('getRecentlyPracticed') &&
  practiceHubCode.includes('getFromRepertoire') &&
  !practiceHubCode.includes('excludeScoreId') &&
  !practiceHubCode.includes('activeScores.slice(0, 4)') &&
  !practiceHubCode.includes('Recent Repertoire') &&
  !practiceHubCode.includes('PracticeQuickLink') &&
  !practiceHubCode.includes('practice-quick-links') &&
  !practiceHubCode.includes('BarChart2') &&
  practiceHubCode.includes('!hasPracticeHistory && activeScores.length === 0') &&
  practiceHubCode.includes(') : !hasPracticeHistory ? (') &&
  practiceHubCode.includes('Recently Practiced') &&
  practiceHubCode.includes('From your Repertoire') &&
  recentHeaderBlock.includes('to="/practice/history"') &&
  recentHeaderBlock.includes('Practice history') &&
  rhythmHeaderBlock.includes('Weekly Rhythm') &&
  rhythmHeaderBlock.includes('Last 7 days') &&
  rhythmHeaderBlock.includes('to="/practice/progress"') &&
  rhythmHeaderBlock.includes('Progress &amp; insights') &&
  practiceHubCode.includes('to="/library"') &&
  practiceHubCode.includes('View all') &&
  practiceHubCode.includes('No playable scores available yet') &&
  !practiceHubCode.includes('Practice {starterPieces[0].title}') &&
  (practiceHubCode.match(/to="\/practice\/history"/g) || []).length === 1 &&
  (practiceHubCode.match(/to="\/practice\/progress"/g) || []).length === 1 &&
  (practiceHubCode.match(/practice permission/g) || []).length === 1,
  'PracticeHub enforces 3 lifecycle states, places Practice history and Progress & insights cleanly in module headers, and removes bottom QuickLink card'
);

const progressCode = fs.readFileSync('src/pages/PracticeProgress.jsx', 'utf8');
assert(
  progressCode.includes('title="Progress & insights"') &&
  !progressCode.includes('title="Progress"') &&
  progressCode.includes('practiceFourWeeks') &&
  progressCode.includes('Last four weeks') &&
  !progressCode.includes('Last seven days') &&
  progressCode.includes('getPermissions(score).canView') &&
  progressCode.includes('p.canView ? ('),
  'PracticeProgress unifies title to Progress & insights, uses 4-week stats instead of 7-day duplication, and guards Open links for deleted/non-viewable scores'
);

// Help copy stays consistent with Practice IA
const tourArticle = helpArticles.find((a) => a.slug === 'tour-practice');
const tourBody = (tourArticle?.body || []).join(' ');
assert(
  Boolean(tourArticle) &&
  tourBody.includes('Recently Practiced') &&
  tourBody.includes('Repertoire') &&
  !tourBody.includes('Continue practicing') &&
  !tourBody.toLowerCase().includes('recent repertoire'),
  'Help article "A quick tour of Practice" drops Continue practicing and matches Recently Practiced + From your Repertoire semantics'
);

// Preserve existing Practice History, Practice Progress, and Library routes/contracts
assert(
  practiceHubCode.includes('to="/practice/history"') &&
  practiceHubCode.includes('to="/practice/progress"') &&
  fs.existsSync('src/pages/PracticeHistory.jsx') &&
  fs.existsSync('src/pages/PracticeProgress.jsx') &&
  fs.existsSync('src/pages/Library.jsx'),
  'Practice History, Practice Progress, and Library routes/components remain intact'
);

// -----------------------------------------------------------------------------
// 9. PRACTICE ACTIVITY SELECTORS & PERMISSION SEMANTICS (BEHAVIORAL TESTS)
// -----------------------------------------------------------------------------
console.log('--- Practice Dashboard Selectors & Permission Semantics ---');
const testScores = [
  { id: 's-1', title: 'Moonlight Sonata', composer: 'Beethoven', ownership: 'mine', created: '2026-08-12' },
  { id: 's-2', title: 'Interstellar', composer: 'Zimmer', ownership: 'mine', created: '2026-08-30' },
  { id: 's-3', title: 'Prelude in C', composer: 'J. S. Bach', ownership: 'mine', created: '2026-07-30' },
  { id: 's-4', title: 'Nocturne in Eb', composer: 'Chopin', ownership: 'shared', permissions: { practice: true }, created: '2026-08-25' },
  { id: 's-view-only', title: 'View Only Study', composer: 'Czerny', ownership: 'shared', permissions: { practice: false, download: false }, created: '2026-09-02' },
  { id: 's-saved-no-play', title: 'Saved Restricted', composer: 'Ravel', ownership: 'saved', savedPermission: { canPractice: false }, created: '2026-09-01' },
  { id: 's-trashed', title: 'Trashed Piece', composer: 'Unknown', ownership: 'trash', created: '2026-09-03' },
  { id: 's-6', title: 'Arabesque No. 1', composer: 'Debussy', ownership: 'mine', created: '2026-05-02' },
];

const testActivities = [
  // Out-of-order timestamps, duplicate scoreIds, invalid completedAt, other ownerId, deleted & view-only scores
  { id: 'a-old-s2', ownerId: 'you', scoreId: 's-2', scoreTitleSnapshot: 'Interstellar', completedAt: '2026-11-02T10:00:00.000Z', durationSeconds: 200 },
  { id: 'a-other-user', ownerId: 'alice', scoreId: 's-6', scoreTitleSnapshot: 'Arabesque No. 1', completedAt: '2026-12-01T10:00:00.000Z', durationSeconds: 300 },
  { id: 'a-missing-ts', ownerId: 'you', scoreId: 's-6', scoreTitleSnapshot: 'Arabesque No. 1', completedAt: null, durationSeconds: 150 },
  { id: 'a-bad-ts', ownerId: 'you', scoreId: 's-6', scoreTitleSnapshot: 'Arabesque No. 1', completedAt: 'not-a-date', durationSeconds: 150 },
  { id: 'a-new-s2', ownerId: 'you', scoreId: 's-2', scoreTitleSnapshot: 'Interstellar', completedAt: '2026-11-28T10:00:00.000Z', durationSeconds: 420 },
  { id: 'a-s1', ownerId: 'you', scoreId: 's-1', scoreTitleSnapshot: 'Moonlight Sonata', completedAt: '2026-11-30T10:00:00.000Z', durationSeconds: 600 },
  { id: 'a-deleted', ownerId: 'you', scoreId: 's-removed-id', scoreTitleSnapshot: 'Deleted Waltz', completedAt: '2026-11-29T10:00:00.000Z', durationSeconds: 180 },
  { id: 'a-trashed', ownerId: 'you', scoreId: 's-trashed', scoreTitleSnapshot: 'Trashed Piece Snapshot', completedAt: '2026-11-26T10:00:00.000Z', durationSeconds: 210 },
  { id: 'a-viewonly', ownerId: 'you', scoreId: 's-view-only', scoreTitleSnapshot: 'View Only Study', completedAt: '2026-11-27T10:00:00.000Z', durationSeconds: 240 },
  { id: 'a-s3', ownerId: 'you', scoreId: 's-3', scoreTitleSnapshot: 'Prelude in C', completedAt: '2026-11-25T10:00:00.000Z', durationSeconds: 300 },
  { id: 'a-s4', ownerId: 'you', scoreId: 's-4', scoreTitleSnapshot: 'Nocturne in Eb', completedAt: '2026-11-24T10:00:00.000Z', durationSeconds: 310 },
];

const sortedValid = getSortedCompletedPracticeActivities(testActivities);
assert(
  sortedValid.length === 8 &&
  !sortedValid.some((a) => a.ownerId !== 'you') &&
  !sortedValid.some((a) => !a.completedAt || a.completedAt === 'not-a-date') &&
  sortedValid[0].id === 'a-s1' &&
  sortedValid[sortedValid.length - 1].id === 'a-old-s2',
  'getSortedCompletedPracticeActivities filters to ownerId=you + valid completedAt and sorts strictly descending'
);

const recentRes = getRecentlyPracticed({
  activities: testActivities,
  scores: testScores,
  limit: 4,
});
assert(
  recentRes.hasHistory === true &&
  recentRes.items.length === 4 &&
  recentRes.items[0].scoreId === 's-1' &&
  recentRes.items[0].activityId === 'a-s1' &&
  recentRes.items[1].scoreId === 's-removed-id' &&
  recentRes.items[2].scoreId === 's-2' &&
  recentRes.items[2].activityId === 'a-new-s2' &&
  recentRes.items[3].scoreId === 's-view-only' &&
  new Set(recentRes.items.map((i) => i.scoreId)).size === 4,
  'getRecentlyPracticed keeps latest piece first (no exclusion), deduplicates scoreId keeping newest session, caps at 4, and sorts by completedAt desc'
);
assert(
  recentRes.items[1].title === 'Deleted Waltz' &&
  recentRes.items[1].scoreExists === false &&
  recentRes.items[1].canView === false &&
  recentRes.items[1].canPractice === false,
  'getRecentlyPracticed preserves scoreTitleSnapshot and disables Practice CTA for deleted scores'
);
assert(
  recentRes.items[3].scoreExists === true &&
  recentRes.items[3].canView === true &&
  recentRes.items[3].canPractice === false &&
  recentRes.items[0].canPractice === true,
  'getRecentlyPracticed enforces getPermissions(score) and hides Practice CTA for view-only shared scores'
);

const allDeletedHistory = getRecentlyPracticed({
  activities: testActivities,
  scores: [],
  limit: 4,
});
assert(
  allDeletedHistory.hasHistory === true &&
  allDeletedHistory.items.length === 4 &&
  allDeletedHistory.items[0].scoreId === 's-1' &&
  allDeletedHistory.items[0].title === 'Moonlight Sonata' &&
  allDeletedHistory.items.every((i) => i.scoreExists === false && i.canPractice === false && Boolean(i.title)),
  'When all scores are deleted, getRecentlyPracticed preserves historical items with scoreTitleSnapshot and read-only state'
);

const singlePieceRes = getRecentlyPracticed({
  activities: [{ id: 'a-only', ownerId: 'you', scoreId: 's-1', scoreTitleSnapshot: 'Moonlight Sonata', completedAt: '2026-12-01T10:00:00.000Z' }],
  scores: testScores,
});
assert(
  singlePieceRes.hasHistory === true &&
  singlePieceRes.items.length === 1 &&
  singlePieceRes.items[0].scoreId === 's-1',
  'With a single practiced piece, Recently Practiced displays that piece cleanly as item 1'
);

const noHistoryRes = getRecentlyPracticed({
  activities: [
    { id: 'a-other', ownerId: 'bob', scoreId: 's-1', completedAt: '2026-12-01T10:00:00.000Z' },
    { id: 'a-inc', ownerId: 'you', scoreId: 's-1', completedAt: '' },
  ],
  scores: testScores,
});
assert(noHistoryRes.hasHistory === false && noHistoryRes.items.length === 0, 'Without completed user activities, dashboard transitions to From your Repertoire state');

const starterRes = getFromRepertoire({ scores: testScores, limit: 4 });
assert(
  starterRes.length === 4 &&
  starterRes.map((s) => s.id).join(',') === 's-2,s-4,s-1,s-3' &&
  !starterRes.some((s) => s.ownership === 'trash' || s.id === 's-view-only' || s.id === 's-saved-no-play'),
  'getFromRepertoire selects max 4 playable non-trash scores sorted deterministically by created descending'
);

const nonPlayableStarter = getFromRepertoire({
  scores: [
    { id: 's-vo', ownership: 'shared', permissions: { practice: false } },
    { id: 's-sv', ownership: 'saved', savedPermission: { canPractice: false } },
  ],
});
assert(nonPlayableStarter.length === 0, 'When only view-only shared or restricted saved scores exist, getFromRepertoire returns empty list');

const seedRecent = getRecentlyPracticed({
  activities: seedActivities,
  scores: seedScores,
  limit: 4,
});
assert(
  seedRecent.hasHistory === true &&
  seedRecent.items.length === 4 &&
  seedRecent.items.map((i) => i.scoreId).join(',') === 'moonlight,interstellar,prelude-c,etude10-4',
  'Seed data shows latest practiced piece first: [moonlight, interstellar, prelude-c, etude10-4]'
);

// Case G: User returning after a long gap (valid completed session 30 days ago)
const oldDate = new Date();
oldDate.setDate(oldDate.getDate() - 30);
const returningActivities = [
  { id: 'a-old-return', ownerId: 'you', scoreId: 's-1', scoreTitleSnapshot: 'Moonlight Sonata', completedAt: oldDate.toISOString(), durationSeconds: 900 },
];
const returningRecent = getRecentlyPracticed({ activities: returningActivities, scores: testScores, limit: 4 });
const returningWeek = practiceWeek(returningActivities);
assert(
  returningRecent.hasHistory === true &&
  returningRecent.items.length === 1 &&
  returningRecent.items[0].scoreId === 's-1' &&
  returningWeek.totalMinutes === 0 &&
  returningWeek.sessions === 0,
  'Returning user after >7 days without practice retains hasHistory=true + Recently Practiced while 7-day metrics calmly read 0'
);

// practiceFourWeeks (28 days, 4 consecutive 7-day buckets, cross-month & cross-year, invalid/other-owner filtering)
const decRef = new Date(2026, 11, 2, 12, 0, 0); // Dec 2, 2026 -> Nov 5..Dec 2
const fourWeekActivities = [
  { id: 'fw-w1-a', ownerId: 'you', scoreId: 's-1', completedAt: new Date(2026, 10, 5, 9, 0, 0).toISOString(), durationSeconds: 600 }, // 10m (Nov 5 = W1 start)
  { id: 'fw-w1-b', ownerId: 'you', scoreId: 's-2', completedAt: new Date(2026, 10, 11, 18, 0, 0).toISOString(), durationSeconds: 300 }, // 5m (Nov 11 = W1 end)
  { id: 'fw-w3', ownerId: 'you', scoreId: 's-1', completedAt: new Date(2026, 10, 22, 14, 0, 0).toISOString(), durationSeconds: 1200 }, // 20m (W3)
  { id: 'fw-out-old', ownerId: 'you', scoreId: 's-1', completedAt: new Date(2026, 10, 4, 23, 0, 0).toISOString(), durationSeconds: 900 }, // 29d ago -> outside window
  { id: 'fw-other', ownerId: 'other', scoreId: 's-1', completedAt: new Date(2026, 11, 1, 10, 0, 0).toISOString(), durationSeconds: 900 }, // wrong owner
  { id: 'fw-invalid', ownerId: 'you', scoreId: 's-1', completedAt: 'bad-date', durationSeconds: 900 }, // invalid ts
];
const fwDec = practiceFourWeeks(fourWeekActivities, 4, decRef);
assert(
  fwDec.buckets.length === 4 &&
  fwDec.buckets[0].label === 'Nov 5–11' &&
  fwDec.buckets[0].minutes === 15 &&
  fwDec.buckets[0].sessions === 2 &&
  fwDec.buckets[1].label === 'Nov 12–18' &&
  fwDec.buckets[1].minutes === 0 &&
  fwDec.buckets[2].label === 'Nov 19–25' &&
  fwDec.buckets[2].minutes === 20 &&
  fwDec.buckets[3].label === 'Nov 26–Dec 2' &&
  fwDec.buckets[3].minutes === 0 &&
  fwDec.buckets[3].isCurrent === true &&
  fwDec.totalMinutes === 35 &&
  fwDec.sessions === 3 &&
  fwDec.activeWeeks === 2,
  'practiceFourWeeks builds 4 consecutive non-overlapping 7-day buckets, sums multi-session weeks, keeps empty weeks at 0, and filters invalid/out-of-window entries'
);

const janRef = new Date(2027, 0, 3, 12, 0, 0); // Jan 3, 2027 -> Dec 7, 2026..Jan 3, 2027
const fwCrossYear = practiceFourWeeks([
  { id: 'fw-ny', ownerId: 'you', scoreId: 's-1', completedAt: new Date(2026, 11, 31, 20, 0, 0).toISOString(), durationSeconds: 480 },
], 4, janRef);
assert(
  fwCrossYear.buckets[3].label === 'Dec 28–Jan 3' &&
  fwCrossYear.buckets[3].rangeLabel === 'Dec 28, 2026 – Jan 3, 2027' &&
  fwCrossYear.buckets[3].minutes === 8,
  'practiceFourWeeks handles cross-year 7-day boundaries and formats clear labels cleanly'
);

// Case: Active within 28 days while last 7 days are 0 (aligned with practiceWeek)
const day20Ago = new Date();
day20Ago.setDate(day20Ago.getDate() - 20);
const fwLiveCheck = practiceFourWeeks([
  { id: 'fw-20d', ownerId: 'you', scoreId: 's-1', completedAt: day20Ago.toISOString(), durationSeconds: 720 },
]);
const wkLiveCheck = practiceWeek([
  { id: 'fw-20d', ownerId: 'you', scoreId: 's-1', completedAt: day20Ago.toISOString(), durationSeconds: 720 },
]);
assert(
  wkLiveCheck.totalMinutes === 0 &&
  fwLiveCheck.buckets[3].minutes === 0 &&
  fwLiveCheck.totalMinutes === 12 &&
  fwLiveCheck.buckets.some((b, idx) => idx < 3 && b.minutes === 12),
  'practiceFourWeeks aligns current 7-day bucket with practiceWeek while surfacing earlier 28-day activity'
);
const addScoreHeader = extractPageHeader(addScoreCode);
assert(
  addScoreHeader &&
  !addScoreHeader.includes('/imports') &&
  !addScoreHeader.includes('Imports') &&
  /navigate\(createdImportId \? `\/imports\/\$\{createdImportId\}` : '\/imports'\)/.test(addScoreCode) &&
  addScoreCode.includes('View import'),
  'AddScore keeps clean PageHeader without generic Imports link and routes View import directly to createdImportId'
);
assert(libCode.includes('Start with something you love.') && libCode.includes('Trash is empty') && libCode.includes('LibraryEmptyState'), 'Repertoire genuine empty state preserves contextual Add score CTA and Trash distinction');
assert(
  /all:\s*\{[\s\S]*?ctaLabel:\s*'Add score'[\s\S]*?ctaTo:\s*'\/add-score'/.test(importsCode) &&
  /processing:\s*\{[\s\S]*?ctaLabel:\s*'Add score'[\s\S]*?ctaTo:\s*'\/add-score'/.test(importsCode) &&
  /needs_review:\s*\{[\s\S]*?ctaLabel:\s*'Browse Repertoire'[\s\S]*?ctaTo:\s*'\/library'/.test(importsCode) &&
  /failed:\s*\{[\s\S]*?ctaLabel:\s*'Browse Repertoire'[\s\S]*?ctaTo:\s*'\/library'/.test(importsCode) &&
  /completed:\s*\{[\s\S]*?ctaLabel:\s*'Browse Repertoire'[\s\S]*?ctaTo:\s*'\/library'/.test(importsCode),
  'Imports emptyCopyByTab preserves contextual CTA mapping across all 5 filters (all/processing -> Add score; needs_review/failed/completed -> Browse Repertoire)'
);
assert(perfCode.includes('Clear filters') && perfCode.includes('Delete preserved take?'), 'Performances filtered empty state exposes Clear filters and uses preserved take terminology');

const practiceSetupCode = fs.readFileSync('src/pages/PracticeSetup.jsx', 'utf8');
const sharedScoreCode = fs.readFileSync('src/pages/SharedScore.jsx', 'utf8');
const inviteCode = fs.readFileSync('src/pages/InviteAcceptance.jsx', 'utf8');
const perfRowCode = fs.readFileSync('src/components/performances/PerformanceRow.jsx', 'utf8');
assert(practiceSetupCode.includes('Back to Repertoire') && !practiceSetupCode.includes('Back to library'), 'PracticeSetup uses Repertoire terminology');
assert(sharedScoreCode.includes('Save to Repertoire') && !sharedScoreCode.includes('Save to library'), 'SharedScore uses Repertoire terminology');
assert(inviteCode.includes('in your Repertoire') && !inviteCode.includes('in your library'), 'InviteAcceptance uses Repertoire terminology');
assert(perfRowCode.includes('no longer in Repertoire') && !perfRowCode.includes('no longer in library'), 'PerformanceRow uses Repertoire terminology');

// -----------------------------------------------------------------------------
// 8. REPERTOIRE CARD FAVORITE POSITION, PROVENANCE BADGES & SELECTION REFINEMENT
// -----------------------------------------------------------------------------
console.log('--- Repertoire Card Favorite, Provenance Badges & Selection ---');
const scoreCardCode = fs.readFileSync('src/components/library/ScoreCard.jsx', 'utf8');
assert(
  scoreCardCode.includes('selectionMode && onToggleSelect && (') &&
  !scoreCardCode.includes('group-hover:opacity-100') &&
  !scoreCardCode.includes('group-focus-within:opacity-100'),
  'ScoreCard keeps selection checkboxes completely hidden in normal mode (never revealed by hover or keyboard focus) and renders them only in Select mode'
);
assert(
  scoreCardCode.includes('score-card-favorite') &&
  !scoreCardCode.includes('!selectionMode && score.favorite') &&
  !scoreCardCode.includes('selectionMode && score.favorite'),
  'ScoreCard keeps Favorite indicator consistently beside the score title across all modes and never places it in the top-right corner'
);
assert(
  scoreCardCode.includes('ScoreProvenanceBadge') &&
  scoreCardCode.includes('bg-brand-soft') &&
  scoreCardCode.includes('text-brand-soft-foreground') &&
  scoreCardCode.includes('border-brand/20') &&
  scoreCardCode.includes('showSavedBadge') &&
  scoreCardCode.includes('Shared by ${score.sharedBy}') &&
  libCode.includes('ScoreProvenanceBadge') &&
  libCode.includes("showSavedBadge={active !== 'saved'}") &&
  scoreCardCode.includes('<Button intent="secondary" size="xs" asChild data-qa="score-card-play">') &&
  libCode.includes('<Button intent="secondary" size="xs" asChild className="shrink-0">'),
  'ScoreCard and Library share warm brand-tinted neutral provenance badges, hide redundant Saved badges inside Saved view, and use Secondary Button intent for Practice actions'
);
assert(
  libCode.includes('selectionMode') &&
  libCode.includes('library-select-toggle') &&
  libCode.includes('unfavoriteScores') &&
  libCode.includes('visibleIds.has(id)') &&
  !libCode.includes('label="Clear selection"'),
  'Library uses unified Cancel exit button (zero redundant trailing X button), supports Favorite/Remove favorite, and reconciles selection across scope changes'
);

// -----------------------------------------------------------------------------
// 9. HELP CENTER INFORMATION ARCHITECTURE, TAXONOMY & MULTI-FIELD SEARCH
// -----------------------------------------------------------------------------
console.log('--- Help Center Information Architecture & Search Semantics ---');
const expectedTopics = [
  'Getting Started',
  'Repertoire',
  'Imports & Recognition',
  'Practice',
  'Preserved Takes',
  'Account & Billing',
  'Troubleshooting',
];
assert(
  helpCategories.length === 7 &&
  expectedTopics.every((topic, idx) => helpCategories[idx] === topic),
  'Help Center defines exact 7 task-oriented product topics including Troubleshooting'
);

const populatedTopics = getPopulatedHelpCategories(helpCategories, helpArticles);
assert(
  populatedTopics.length === 7 &&
  getPopulatedHelpCategories([...helpCategories, 'Empty Future Topic'], helpArticles).length === 7,
  'getPopulatedHelpCategories keeps all 7 populated topics and automatically hides any empty category'
);

const slugSet = new Set(helpArticles.map((a) => a.slug));
const allTypesValid = helpArticles.every((a) => Boolean(HELP_CONTENT_TYPES[a.type]));
const allRelatedExist = helpArticles.every((a) => (a.related || []).every((rel) => slugSet.has(rel)));
const troubleshootingArticles = helpArticles.filter((a) => a.type === 'troubleshooting');
const allTroubleshootingStructured =
  troubleshootingArticles.length >= 4 &&
  troubleshootingArticles.every(
    (a) => a.category === 'Troubleshooting' && Boolean(a.problem) && Array.isArray(a.causes) && a.causes.length > 0 && Array.isArray(a.fixes) && a.fixes.length > 0
  );
assert(
  allTypesValid && allRelatedExist && allTroubleshootingStructured,
  'All Help articles define explicit Guide/FAQ/Troubleshooting types, valid related slugs, and structured Problem/Causes/Fixes troubleshooting blocks'
);

const guideArticles = helpArticles.filter((a) => a.type === 'guide');
const faqArticles = helpArticles.filter((a) => a.type === 'faq');
assert(
  guideArticles.length > faqArticles.length && faqArticles.length > 0,
  'Help Center follows Guides-first proportion with focused FAQs as supporting content'
);

assert(
  helpArticles.length === 40 &&
  helpCategories.length === 7,
  'Help Center inventory maintains all 40 articles across 7 categories cleanly'
);

const importsSorted = getTopicArticles(helpArticles, 'Imports & Recognition');
const importTypeOrders = importsSorted.map((a) => HELP_CONTENT_TYPES[getHelpContentType(a)].order);
assert(
  importsSorted.length >= 3 &&
  importTypeOrders.every((order, idx) => idx === 0 || order >= importTypeOrders[idx - 1]),
  'Topic listings order Guides first, followed by FAQs and Troubleshooting'
);

const bodyKeywordHits = searchHelpArticles(helpArticles, 'MediaRecorder');
const sizeLimitHits = searchHelpArticles(helpArticles, '50 MB');
const emptySearchHits = searchHelpArticles(helpArticles, 'zzznonexistentterm');
assert(
  bodyKeywordHits.some((a) => a.category === 'Practice' || a.category === 'Troubleshooting') &&
  sizeLimitHits.some((a) => a.slug === 'supported-formats') &&
  sizeLimitHits.some((a) => a.slug === 'import-upload-issues') &&
  emptySearchHits.length === 0,
  'Global Help search matches across categories & content types by body, excerpt, keywords, and troubleshooting details, and returns empty array when unmatched'
);

const helpArticleCode = fs.readFileSync('src/pages/HelpArticle.jsx', 'utf8');
const helpShellCode = fs.readFileSync('src/components/help/HelpCenterShell.jsx', 'utf8');
const helpHeaderCode = fs.readFileSync('src/components/help/HelpCenterHeader.jsx', 'utf8');
const helpFooterCode = fs.readFileSync('src/components/help/HelpCenterFooter.jsx', 'utf8');
const feedbackPageCode = fs.readFileSync('src/pages/Feedback.jsx', 'utf8');
const supportNewCode = fs.readFileSync('src/pages/SupportNew.jsx', 'utf8');
const supportRequestsCode = fs.readFileSync('src/pages/SupportRequests.jsx', 'utf8');
const supportDetailCode = fs.readFileSync('src/pages/SupportRequestDetail.jsx', 'utf8');
const supportAccessCode = fs.readFileSync('src/pages/SupportAccessHelp.jsx', 'utf8');
const plansPageCode = fs.readFileSync('src/pages/Plans.jsx', 'utf8');
const checkoutPageCode = fs.readFileSync('src/pages/Checkout.jsx', 'utf8');
const landingPageCode = fs.readFileSync('src/pages/Landing.jsx', 'utf8');
const pricingPageCode = fs.readFileSync('src/pages/Pricing.jsx', 'utf8');
const settingsPageCode = fs.readFileSync('src/pages/Settings.jsx', 'utf8');
const subscriptionSettingsCode = fs.readFileSync('src/pages/settings/SubscriptionSettings.jsx', 'utf8');
const publicHeaderCode = fs.readFileSync('src/components/public/PublicHeader.jsx', 'utf8');
const publicShellCode = fs.readFileSync('src/components/public/PublicShell.jsx', 'utf8');
const publicMobileMenuCode = fs.readFileSync('src/components/external/PublicMobileMenu.jsx', 'utf8');
const publicFooterCode = fs.readFileSync('src/components/public/PublicFooter.jsx', 'utf8');
const userAccountMenuCode = fs.readFileSync('src/components/app-shell/UserAccountMenu.jsx', 'utf8');
const searchPaletteCode = fs.readFileSync('src/components/app-shell/SearchPalette.jsx', 'utf8');

const articleGroups = getHelpArticleGroups(helpCategories, helpArticles);
const groupedCount = articleGroups.reduce((sum, g) => sum + g.articles.length, 0);
assert(
  articleGroups.length === 7 &&
  articleGroups.every((g) => Boolean(HELP_TOPIC_DESCRIPTIONS[g.category]) && g.articles.length > 0) &&
  groupedCount === helpArticles.length &&
  helpArticles.length === 40,
  'All Help Articles directory groups all 40 articles across 7 internal categories cleanly'
);

assert(
  helpCode.includes('<HelpCenterShell') &&
  !helpCode.includes('PublicShell') &&
  helpArticleCode.includes('<HelpCenterShell') &&
  !helpArticleCode.includes('PublicShell') &&
  helpShellCode.includes('<HelpCenterHeader') &&
  helpShellCode.includes('<HelpCenterFooter') &&
  helpShellCode.includes('<main') &&
  helpHeaderCode.includes('UserAccountMenu') &&
  helpHeaderCode.includes('/help#help-search') &&
  helpHeaderCode.includes('/support/new') &&
  !helpHeaderCode.includes('The Lifecycle') &&
  !helpHeaderCode.includes('Pricing') &&
  helpFooterCode.includes('/feedback') &&
  helpFooterCode.includes('/legal/privacy') &&
  helpFooterCode.includes('/legal/terms') &&
  !helpFooterCode.includes('Bring the music that already matters') &&
  publicShellCode.includes('<PublicHeader') &&
  publicShellCode.includes('<PublicFooter'),
  'Help Center, Feedback, and Support guests use dedicated HelpCenterShell decoupled from PublicShell'
);

assert(
  helpCode.includes('How can we help?') &&
  helpCode.includes('id="help-search"') &&
  helpCode.includes('Search for a question or problem...') &&
  !helpCode.includes('Popular Questions') &&
  !helpCode.includes('HelpQuickAnswers') &&
  helpCode.includes('All Help Articles') &&
  helpCode.includes('All articles') &&
  !helpCode.includes('Browse by Topic') &&
  !helpCode.includes('help-topic-card') &&
  helpCode.includes('No articles found') &&
  helpCode.includes('Try different keywords or clear your search to browse all articles.') &&
  helpCode.includes('Still need help?') &&
  helpCode.includes("Can&apos;t find what you&apos;re looking for? Our support team is here to help.") &&
  helpCode.includes('/support/new') &&
  !helpCode.includes('<ContactSupportDialog') &&
  helpArticleCode.includes('size="form"') &&
  !helpArticleCode.includes('/help?topic=') &&
  helpArticleCode.includes('On this page') &&
  helpArticleCode.includes('Related articles') &&
  helpArticleCode.includes('Was this helpful?') &&
  !helpArticleCode.includes('Found an error in this article?') &&
  !helpArticleCode.includes('/feedback?') &&
  !helpArticleCode.includes('help-article-send-feedback') &&
  !helpArticleCode.includes('Send feedback') &&
  helpArticleCode.includes('Possible causes') &&
  helpArticleCode.includes('How to fix it') &&
  !helpArticleCode.includes('help-ts-escalation') &&
  !helpArticleCode.includes('Report a problem') &&
  !helpArticleCode.includes('<ContactSupportDialog') &&
  !helpArticleCode.includes('help-article-contact') &&
  !helpArticleCode.includes('Contact Support') &&
  helpArticleCode.includes('noted for this session'),
  'Help.jsx (Search-first / Question-first / Answer-first without Topic Cards) and HelpArticle.jsx (direct /help breadcrumb, long-guide ToC, Was this helpful without Send feedback or Contact Support) match Phase 6 IA'
);

const notifPopoverCode = fs.readFileSync('src/components/app-shell/NotificationsPopover.jsx', 'utf8');
const prototypeStoreCode = fs.readFileSync('src/stores/prototypeStore.js', 'utf8');
const checkoutShellCode = fs.readFileSync('src/components/commercial/CheckoutShell.jsx', 'utf8');

const helpFooterMarkup = helpFooterCode.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');

assert(
  publicHeaderCode.includes('!isAuthenticated') &&
  publicHeaderCode.includes('to="/help"') &&
  publicHeaderCode.includes('Help Center') &&
  publicHeaderCode.includes('context="public"') &&
  publicHeaderCode.includes('Open Yueora') &&
  publicMobileMenuCode.includes('!isAuthenticated') &&
  publicMobileMenuCode.includes('to="/help"') &&
  publicMobileMenuCode.includes('Help Center') &&
  publicFooterCode.includes('to="/help"') &&
  publicFooterCode.includes('Help Center') &&
  !publicFooterCode.includes('Help &amp; FAQ') &&
  !helpFooterMarkup.includes('Contact Support') &&
  !helpFooterMarkup.includes('Back to Yueora') &&
  userAccountMenuCode.includes("context !== 'help'") &&
  userAccountMenuCode.includes('Help &amp; Support') &&
  userAccountMenuCode.includes('DropdownMenuSub') &&
  userAccountMenuCode.includes('/support/new') &&
  userAccountMenuCode.includes('/support/requests') &&
  userAccountMenuCode.includes('/feedback') &&
  userAccountMenuCode.includes('/settings/account') &&
  !userAccountMenuCode.includes('/settings/plan') &&
  !userAccountMenuCode.includes('Manage subscription') &&
  !userAccountMenuCode.includes('Plan &amp; Billing') &&
  userAccountMenuCode.includes('account-menu-subscription-link') &&
  checkoutShellCode.includes('to="/plans"') &&
  checkoutShellCode.includes('to="/help"') &&
  checkoutShellCode.includes('to="/support/new"') &&
  !appCode.includes('SupportDialogProvider') &&
  appCode.includes('SubscriptionSettings') &&
  appCode.includes('path="/plans"') &&
  appCode.includes('path="/feedback"') &&
  appCode.includes('path="/support/new"') &&
  appCode.includes('path="/support/access"') &&
  appCode.includes('path="/support/requests"') &&
  appCode.includes('path="subscription" element={<SubscriptionSettings') &&
  appCode.includes('path="plan" element={<Navigate to="/plans"') &&
  settingsPageCode.includes('/settings/subscription') &&
  !settingsPageCode.includes('/settings/plan') &&
  subscriptionSettingsCode.includes('to="/plans"') &&
  !subscriptionSettingsCode.includes('to="/pricing"') &&
  !subscriptionSettingsCode.includes('Manage subscription') &&
  !subscriptionSettingsCode.includes('subscription-manage-button') &&
  !fs.readFileSync('src/pages/settings/BillingSettings.jsx', 'utf8').includes('billing-portal-section') &&
  !fs.readFileSync('src/pages/settings/BillingSettings.jsx', 'utf8').includes('Billing portal') &&
  searchPaletteCode.includes('/plans') &&
  searchPaletteCode.includes('/settings/subscription') &&
  searchPaletteCode.includes('/support/new') &&
  searchPaletteCode.includes('/feedback') &&
  !appShellCode.includes('desktop-toolbar') &&
  !appShellCode.includes('GlobalHelpMenu') &&
  !appShellCode.includes('mobile-help-menu-trigger') &&
  !appShellCode.includes('ContactSupportDialog'),
  'Global Shell menus, Settings Billing separation, CheckoutShell links, Plans/Feedback/Support routes, and ContactSupportDialog retirement are consistent'
);

// -----------------------------------------------------------------------------
// 11. PHASE 4 SIDEBAR-FIRST SHELL, SUBSCRIPTION SUMMARY & NOTIFICATION BADGES
// -----------------------------------------------------------------------------
console.log('--- Sidebar-First Shell, Subscription States & Notification Badges ---');

assert(
  !appShellCode.includes('desktop-toolbar') &&
  sidebarCode.includes('SearchTrigger') &&
  sidebarCode.includes('desktop-add-score') &&
  sidebarCode.includes('sidebar-collapse-toggle') &&
  sidebarCode.includes('sidebar-subscription-area') &&
  sidebarCode.includes('UserAccountMenu') &&
  sidebarCode.includes('NotificationsPopover') &&
  sidebarCode.includes('TooltipProvider') &&
  sidebarNavItemCode.includes('Tooltip') &&
  !sidebarCode.includes('/imports') &&
  !sidebarCode.includes('/settings') &&
  !sidebarCode.includes('/help'),
  'Desktop Sidebar organizes Brand, Global Search, Add score, 3 Workspaces, Subscription Area, and side-by-side Account/Notifications with collapse tooltips'
);

assert(
  appShellCode.includes('mobile-header') &&
  appShellCode.includes('mobile-search-trigger') &&
  appShellCode.includes('mobile-notifications-link') &&
  appShellCode.includes('mobile-account-trigger') &&
  !appShellCode.includes('mobile-help-menu-trigger'),
  'Mobile Header preserves independent Brand, Search, Notifications, and Account Menu without standalone Help button'
);

// Badge formatting contract (0 -> null, 1..9 -> N, >9 -> 9+)
assert(
  formatNotificationBadge(0) === null &&
  formatNotificationBadge(-2) === null &&
  formatNotificationBadge(NaN) === null &&
  formatNotificationBadge(1) === '1' &&
  formatNotificationBadge(9) === '9' &&
  formatNotificationBadge(10) === '9+' &&
  formatNotificationBadge(42) === '9+' &&
  notifPopoverCode.includes('formatNotificationBadge') &&
  notifPopoverCode.includes('<CountBadge'),
  'Notification Bell badge shows null for 0 unread, exact digit for 1-9, and 9+ above 9 via CountBadge'
);

// Processing imports never mint unread notifications in store createImport
const createImportStart = prototypeStoreCode.indexOf('createImport:');
const createImportEnd = prototypeStoreCode.indexOf('addInteractiveScore:');
const createImportSection = createImportStart !== -1 && createImportEnd > createImportStart
  ? prototypeStoreCode.slice(createImportStart, createImportEnd)
  : '';
assert(
  Boolean(createImportSection) &&
  !createImportSection.includes('notifications:') &&
  prototypeStoreCode.includes("title: 'Import failed'") &&
  prototypeStoreCode.includes("title: 'Score needs review'") &&
  prototypeStoreCode.includes("title: 'Import complete'"),
  'Import processing creates zero unread notifications while completed/failed/needs_review transitions emit notifications'
);

// Subscription summary covers all 7 lifecycle states without fake tier guessing or paid upgrade spam
const freeSub = getSidebarSubscriptionSummary({ plan: 'free', status: 'active' });
const plusSub = getSidebarSubscriptionSummary({ plan: 'plus', status: 'active', billingInterval: 'monthly' });
const proSub = getSidebarSubscriptionSummary({ plan: 'pro', status: 'active', billingInterval: 'yearly' });
const trialSub = getSidebarSubscriptionSummary({ plan: 'plus', status: 'trialing', renewal: 'Dec 20, 2026' });
const cancellingSub = getSidebarSubscriptionSummary({ plan: 'pro', status: 'cancelling', cancelAt: 'Nov 15, 2026' });
const expiredSub = getSidebarSubscriptionSummary({ plan: 'pro', status: 'expired' });
const loadingSub = getSidebarSubscriptionSummary(null, undefined, { isLoading: true });
const unavailableSub = getSidebarSubscriptionSummary(null);
const unknownPlanSub = getSidebarSubscriptionSummary({ plan: 'enterprise-ghost', status: 'active' });

assert(
  freeSub.state === 'free' && freeSub.planLabel === 'Free plan' && freeSub.actionLabel === 'Explore plans' && freeSub.actionTo === '/plans' && freeSub.showUpgradePitch === true &&
  plusSub.state === 'paid' && plusSub.planLabel === 'Plus plan' && plusSub.description === null && plusSub.actionLabel === 'View plan' && plusSub.actionTo === '/plans' && plusSub.showUpgradePitch === false &&
  proSub.state === 'paid' && proSub.planLabel === 'Pro plan' && proSub.description === null && proSub.actionLabel === 'View plan' && proSub.actionTo === '/plans' && proSub.showUpgradePitch === false &&
  trialSub.state === 'trial' && trialSub.badgeLabel === 'Trial' && trialSub.description.includes('Dec 20, 2026') &&
  cancellingSub.state === 'cancelling' && cancellingSub.description.includes('Nov 15, 2026') &&
  expiredSub.state === 'expired' && expiredSub.badgeLabel === 'Expired' && expiredSub.actionLabel === 'Choose a plan' && expiredSub.actionTo === '/plans' &&
  loadingSub.state === 'loading' && loadingSub.planLabel === 'Checking plan' && loadingSub.actionLabel === null &&
  unavailableSub.state === 'unavailable' && unavailableSub.planLabel === 'Plan unavailable' &&
  unknownPlanSub.state === 'unavailable',
  'Subscription Area derives real plan metadata across lifecycle states (free, paid, trial, cancelling, expired, loading, unavailable) pointing cleanly to /plans'
);

// -----------------------------------------------------------------------------
// 12. PHASE 6 COMMERCIAL SEPARATION, FEEDBACK & FORMAL SUPPORT TICKET BOUNDARIES
// -----------------------------------------------------------------------------
console.log('--- Phase 6 Commercial Architecture, Feedback & Support Ticket Contracts ---');

assert(
  landingPageCode.includes('Plans for every musician') &&
  landingPageCode.includes('Explore all plans') &&
  landingPageCode.includes('What is Yueora?') &&
  landingPageCode.includes('buildPlanCatalog') &&
  !landingPageCode.includes('PlanComparisonTable') &&
  !landingPageCode.includes('checkoutPath(') &&
  !landingPageCode.includes('paymentPath(') &&
  pricingPageCode.includes('Pricing FAQ') &&
  pricingPageCode.includes('Are refunds available?') &&
  pricingPageCode.includes('PlanComparisonTable') &&
  pricingPageCode.includes('determinePlanTransition') &&
  pricingPageCode.includes('paymentPath(') &&
  !pricingPageCode.includes("to: '/plans'") &&
  !pricingPageCode.includes('Downgrade to Free') &&
  !pricingPageCode.includes('Review change details in Plans.') &&
  !pricingPageCode.includes('View your plan') &&
  plansPageCode.includes('size="wide"') &&
  plansPageCode.includes('Choose your plan') &&
  plansPageCode.includes('paymentPath(') &&
  !plansPageCode.includes('Review plan change') &&
  !plansPageCode.includes('plans-change-summary') &&
  !plansPageCode.includes('getPlanChangeQuote') &&
  !plansPageCode.includes('Downgrade to Free') &&
  !plansPageCode.includes('Compare plans') &&
  !plansPageCode.includes('Select a tier to review changes before continuing.') &&
  !plansPageCode.includes('plans-current-summary') &&
  !plansPageCode.includes('plans-to-billing-link') &&
  checkoutPageCode.includes('Contact information') &&
  checkoutPageCode.includes('Payment method') &&
  checkoutPageCode.includes('Subscribe') &&
  !checkoutPageCode.includes('Stripe unavailable') &&
  !checkoutPageCode.includes('Back to plans'),
  'Landing, Public Pricing (direct Payment CTA when signed in), In-app Plans (direct Payment navigation), and Payment (Contact info, Payment method, single Subscribe button) maintain clean flow'
);

assert(
  feedbackPageCode.includes('HelpCenterShell') &&
  feedbackPageCode.includes('validateFeedbackPayload') === false && feedbackPageCode.includes('createFeedback') &&
  feedbackPageCode.includes('sourceUrl') &&
  !feedbackPageCode.includes('localStorage') &&
  supportNewCode.includes('Sign in to contact support') &&
  supportNewCode.includes('/support/access') &&
  supportNewCode.includes('TICKET_CATEGORIES') &&
  !supportNewCode.includes('localStorage') &&
  supportRequestsCode.includes('My support requests') &&
  supportRequestsCode.includes('FilterTabs') &&
  supportDetailCode.includes('replyTicket') &&
  !supportDetailCode.includes('setStatus') &&
  supportAccessCode.includes('submitGuestAccessRequest'),
  'Feedback (anonymous-safe, zero localStorage), SupportNew (auth gate + guest fallback), SupportRequests, SupportRequestDetail (read-only server status), and SupportAccessHelp follow Phase 6 architecture'
);

// Async boundary verification helper
async function verifyPhase6Services() {
  // Feedback validation & fail-closed behavior
  assert(
    FEEDBACK_TYPES.length === 4 &&
    validateFeedbackPayload({ type: 'doc_correction', description: '   ' }).valid === false &&
    validateFeedbackPayload({ type: 'doc_correction', description: 'Typo on step 2', email: 'not-an-email' }).valid === false &&
    validateFeedbackPayload({ type: 'doc_correction', description: 'Typo on step 2', email: '' }).valid === true,
    'validateFeedbackPayload rejects whitespace descriptions and invalid emails while allowing optional blank email'
  );

  assert(
    getFeedbackCapabilities().configured === false,
    'feedbackService reports configured=false when VITE_FEEDBACK_API_BASE is unset'
  );
  const unconfiguredFb = await createFeedback({ type: 'typo', description: 'Fix heading typo' });
  assert(
    unconfiguredFb.ok === false && unconfiguredFb.status === 'not_configured',
    'createFeedback fails closed (not_configured) without faking submission success'
  );

  let capturedFeedback = null;
  setFeedbackServiceAdapter({
    getCapabilities: () => ({ configured: true, attachmentsSupported: false, apiBase: '/api/feedback' }),
    createFeedback: async (record) => {
      capturedFeedback = record;
      return { ok: true, configured: true, status: 'ok', data: { id: 'fb_101', submittedAt: record.submittedAt } };
    },
  });
  const okFb = await createFeedback({
    type: 'doc_correction',
    description: 'Clarify MIDI setup step',
    sourceUrl: '/help/add-first-score',
    pageTitle: 'Add your first score',
  });
  assert(
    okFb.ok === true &&
    okFb.data.id === 'fb_101' &&
    capturedFeedback.email === null &&
    capturedFeedback.sourceUrl === '/help/add-first-score' &&
    Boolean(capturedFeedback.submittedAt),
    'createFeedback adapter path records anonymous context metadata cleanly without requiring login or email'
  );
  setFeedbackServiceAdapter(null);

  // Support ticket lifecycle, attachments, ownership & fail-closed boundary
  assert(
    TICKET_CATEGORIES.length === 8 &&
    Object.keys(TICKET_STATUSES).length === 5 &&
    SUPPORT_NOTIFICATION_EVENTS.length === 4 &&
    getSupportCapabilities().configured === false,
    'supportService exports exact 8 categories, 5 server statuses, 4 notification events, and fail-closed capabilities'
  );

  assert(
    validateAttachment({ name: 'script.exe', size: 100 }).valid === false &&
    validateAttachment({ name: 'giant.pdf', size: 20 * 1024 * 1024 }).valid === false &&
    validateAttachment({ name: 'score.musicxml', size: 2048 }).valid === true,
    'validateAttachment enforces safe file extensions and <= 10 MB size ceiling'
  );

  const safeCtx = buildSafeSupportContext({
    userId: 'u-1',
    accountEmail: 'alex@example.com',
    currentPlan: 'plus',
    scores: [{ id: 'secret' }],
    notes: 'private notes',
  });
  assert(
    safeCtx.userId === 'u-1' && !('scores' in safeCtx) && !('notes' in safeCtx),
    'buildSafeSupportContext excludes private repertoire and personal notes'
  );

  const unconfiguredTkt = await createTicket({ category: 'product_bugs', subject: 'Bug', description: 'Details' });
  const unconfiguredList = await listMyTickets();
  const unconfiguredReply = await replyTicket('SUP-1', { message: 'Follow up' });
  const unconfiguredAccess = await submitGuestAccessRequest({
    issueType: 'login_issues',
    contactEmail: 'alex@example.com',
    description: 'Locked out',
  });
  assert(
    unconfiguredTkt.ok === false && unconfiguredTkt.status === 'not_configured' &&
    unconfiguredList.ok === false && unconfiguredList.status === 'not_configured' &&
    unconfiguredReply.ok === false && unconfiguredReply.status === 'not_configured' &&
    unconfiguredAccess.ok === false && unconfiguredAccess.status === 'not_configured',
    'supportService createTicket, listMyTickets, replyTicket, and submitGuestAccessRequest fail closed when unconfigured'
  );

  setSupportServiceAdapter({
    getCapabilities: () => ({ configured: true, attachmentsSupported: true, emailNotificationsEnabled: true, guestRecoveryEnabled: true }),
    getTicket: async (ticketId) => ({
      ok: true,
      configured: true,
      status: 'ok',
      data: { id: ticketId, ownerId: 'owner-user', status: 'in_progress' },
    }),
  });
  const forbiddenCheck = await getTicket('SUP-99', { userId: 'other-user' });
  const ownerCheck = await getTicket('SUP-99', { userId: 'owner-user' });
  assert(
    forbiddenCheck.ok === false && forbiddenCheck.status === 'forbidden' &&
    ownerCheck.ok === true && ownerCheck.data.id === 'SUP-99',
    'getTicket strictly enforces ticket ownership and rejects unauthorized cross-user reads'
  );
  setSupportServiceAdapter(null);
}

await verifyPhase6Services();

// -----------------------------------------------------------------------------
// 13. PUBLIC FOOTER 4-COLUMN IA & LEGAL CONSOLIDATION CONTRACTS
// -----------------------------------------------------------------------------
console.log('--- PublicFooter 4-Column IA & Consolidated Legal Architecture ---');

const legalLayoutCode = fs.readFileSync('src/components/legal/LegalLayout.jsx', 'utf8');
const termsCode = fs.readFileSync('src/pages/legal/Terms.jsx', 'utf8');
const acceptableUseCode = fs.readFileSync('src/pages/legal/AcceptableUse.jsx', 'utf8');
const copyrightCode = fs.readFileSync('src/pages/legal/Copyright.jsx', 'utf8');
const privacyCode = fs.readFileSync('src/pages/legal/Privacy.jsx', 'utf8');
const externalFooterCode = fs.readFileSync('src/components/external/ExternalFooter.jsx', 'utf8');

assert(
  publicFooterCode.includes('Product') &&
  publicFooterCode.includes('Company') &&
  publicFooterCode.includes('Support') &&
  publicFooterCode.includes('Legal') &&
  !publicFooterCode.includes('Philosophy') &&
  !publicFooterCode.includes('Care &amp; Legal') &&
  !publicFooterCode.includes('Zero Streak Shaming') &&
  !publicFooterCode.includes('Acoustic Following') &&
  !publicFooterCode.includes('/legal/acceptable-use') &&
  !publicFooterCode.includes('Acceptable Use') &&
  (publicFooterCode.match(/to="\/about"/g) || []).length === 1 &&
  publicFooterCode.includes('to="/help"') &&
  publicFooterCode.includes('to="/support/new"') &&
  publicFooterCode.includes('to="/feedback"') &&
  publicFooterCode.includes('to="/legal/privacy"') &&
  publicFooterCode.includes('to="/legal/terms"') &&
  publicFooterCode.includes('to="/legal/copyright"') &&
  publicFooterCode.includes('Copyright &amp; Takedown') &&
  publicFooterCode.includes('Bring the music that already matters to you') &&
  publicFooterCode.includes('Every piece has a life in Yueora.'),
  'PublicFooter implements 4-column SaaS IA (Product, Company, Support, Legal), drops Philosophy/Acceptable Use/placeholders/duplicate About, and preserves brand manifesto & baseline'
);

assert(
  legalLayoutCode.includes('id={s.id}') &&
  termsCode.includes("id: 'acceptable-use'") &&
  termsCode.includes("heading: 'Acceptable Use'") &&
  termsCode.includes("heading: 'Prohibited Activities'") &&
  termsCode.includes("heading: 'Enforcement & Termination'") &&
  termsCode.includes("heading: 'Reporting Violations'") &&
  termsCode.includes('Report this score') &&
  termsCode.includes('Your Content & Ownership') &&
  !termsCode.includes('See our Acceptable Use Policy') &&
  acceptableUseCode.includes('Navigate to="/legal/terms#acceptable-use"') &&
  !appCode.includes('legal/AcceptableUse') &&
  appCode.includes('/legal/terms#acceptable-use'),
  'Acceptable Use rules are fully integrated into Terms.jsx with stable #acceptable-use anchor and /legal/acceptable-use redirects seamlessly'
);

assert(
  copyrightCode.includes('title="Copyright & Takedown"') &&
  copyrightCode.includes('Your responsibility') &&
  copyrightCode.includes('Reporting infringement') &&
  copyrightCode.includes('What to include') &&
  copyrightCode.includes('Counter-notice') &&
  copyrightCode.includes('Repeat infringers') &&
  !copyrightCode.includes('setSent(true)') &&
  !copyrightCode.includes('Request received') &&
  copyrightCode.includes('copyright-takedown-notice') &&
  copyrightCode.includes('/support/new') &&
  privacyCode.includes('title="Privacy Policy"') &&
  privacyCode.includes('Preserved takes') &&
  externalFooterCode.includes('to="/help"') &&
  externalFooterCode.includes('to="/legal/terms"') &&
  externalFooterCode.includes('to="/legal/privacy"') &&
  !externalFooterCode.includes('Company'),
  'Copyright & Takedown removes fake submission dialog and offers honest Support routes; Privacy stays standalone; ExternalFooter stays minimal'
);

// -----------------------------------------------------------------------------
// SUMMARY
// -----------------------------------------------------------------------------
console.log('\n================ PRODUCT SEMANTICS SUMMARY ================');
console.log(`Total tests:  ${totalTests}`);
console.log(`Passed:       ${passedTests}`);
console.log(`Failed:       ${failedTests}`);
console.log('===========================================================\n');

if (failedTests > 0) {
  process.exit(1);
} else {
  console.log('✅ All product semantics tests passed successfully.\n');
  process.exit(0);
}
