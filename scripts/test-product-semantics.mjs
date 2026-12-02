import fs from 'node:fs';
import path from 'node:path';
import {
  isRecentNotificationTime,
  filterNotificationsForRecipient,
  filterNotificationsByTab,
} from '../src/lib/notificationSemantics.js';
import { getActiveWorkspace } from '../src/lib/navigation.js';
import {
  MAX_SCORE_FILE_BYTES,
  validateSelectedFiles,
  formatFileSize,
  stripFileExtension,
} from '../src/lib/scoreFiles.js';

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
assert(practiceHubCode.includes('Continue practicing'), 'PracticeHub owns "Continue practicing" resume module');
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
assert(helpCode.includes('<FilterTabs') && !helpCode.includes('SegmentedControl'), 'Help retains FilterTabs independently');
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

assert(appShellCode.includes('desktop-add-score') && appShellCode.includes('to="/add-score"'), 'Desktop global toolbar exposes single Add score action navigating to /add-score');
assert((mobileNavCode.match(/to="\/add-score"/g) || []).length === 1 && mobileNavCode.includes('aria-label="Add score"'), 'Mobile bottom navigation exposes single central Add score Plus trigger navigating to /add-score');
assert(
  sidebarCode.includes('to="/practice"') &&
  sidebarCode.includes('to="/library"') &&
  sidebarCode.includes('to="/performances"') &&
  !sidebarCode.includes('/add-score') &&
  !sidebarCode.includes('/imports'),
  'Sidebar contains strictly three primary Workspaces (Practice, Repertoire, Preserved Takes)'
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
const practiceEmptyBlock = (practiceHubCode.match(/activeScores\.length === 0 \? \([\s\S]*?<\/Surface>\s*\) :/) || [''])[0];
assert(
  practiceEmptyBlock.includes('Add your first score') &&
  practiceEmptyBlock.includes('to="/add-score"') &&
  !practiceEmptyBlock.includes('Browse Repertoire') &&
  !practiceEmptyBlock.includes('to="/library"'),
  'Practice zero-score EmptyState retains Add your first score CTA and removes redundant Browse Repertoire CTA'
);
assert(
  practiceHubCode.includes('Recent Repertoire') &&
  practiceHubCode.includes('to="/library"') &&
  practiceHubCode.includes('View all ({activeScores.length})'),
  'Practice Recent Repertoire retains contextual View all link to /library'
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
