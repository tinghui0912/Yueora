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
import { resolveOriginalSource } from '../src/lib/editorOriginalSource.js';
import { sanitizeInternalReturnPath, resolveEditorReturnTarget } from '../src/lib/editorNavigation.js';
import {
  SCORE_FILE_NAME_MAX_LENGTH,
  validateScoreFileName,
  resolveInitialFileName,
} from '../src/lib/scoreFileName.js';
import {
  PLAYBACK_SPEED_DEFAULT,
  clampPlaybackSpeed,
  computeEffectiveTempo,
  computeMeasureDurationMs,
  resolveWrittenTempo,
  resolveTimeSignature,
} from '../src/lib/editorPlayback.js';
import {
  practiceWeek,
  practiceFourWeeks,
  getSortedCompletedPracticeActivities,
  getRecentlyPracticed,
  getFromRepertoire,
} from '../src/lib/practiceStats.js';
import { helpArticles, helpCategories, scores as seedScores, practiceActivities as seedActivities } from '../src/lib/mockData.js';
import { getHelpArticleGroups, searchHelpArticles } from '../src/lib/help.js';
import {
  CONTACT_CATEGORIES,
  resolveLegacyContactCategory,
  getContactCapabilities,
  sanitizeContactContext,
  validateContactPayload,
  submitContactMessage,
} from '../src/lib/contactService.js';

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

// 6.4 Editor preserves Regular SegmentedControl (conditional on original source) + Unified Persistent Toolbar + Independent Tie/Slur Selection
const editorCode = fs.readFileSync('src/pages/Editor.jsx', 'utf8');
const editorConfigCode = fs.readFileSync('src/lib/editorConfig.js', 'utf8');
const editorScoreMockCode = fs.readFileSync('src/lib/editorScoreMock.js', 'utf8');
const editorToolboxCode = fs.readFileSync('src/components/editor/EditorToolbox.jsx', 'utf8');
const editorHeaderCode = fs.readFileSync('src/components/editor/EditorHeader.jsx', 'utf8');
const editorInspectorCode = fs.readFileSync('src/components/editor/EditorInspector.jsx', 'utf8');
const editorInspectorPanelsCode = fs.readFileSync('src/components/editor/InspectorPanels.jsx', 'utf8');
const editorToolbarCode = fs.readFileSync('src/components/editor/NoteInputToolbar.jsx', 'utf8');
const editorTransportCode = fs.readFileSync('src/components/editor/EditorTransportBar.jsx', 'utf8');
const editorCanvasCode = fs.readFileSync('src/components/editor/ProfessionalScoreCanvas.jsx', 'utf8');
const editorContextMenuCode = fs.readFileSync('src/components/editor/EditorContextMenu.jsx', 'utf8');
const editorDialogsCode = fs.readFileSync('src/components/editor/EditorDialogs.jsx', 'utf8');
const originalViewerCode = fs.readFileSync('src/components/editor/OriginalScanViewer.jsx', 'utf8');
const editorReviewCode = fs.readFileSync('src/pages/RecognitionReview.jsx', 'utf8');
assert(editorCode.includes('<SegmentedControl value={effectiveView} onValueChange={setView} size="regular"'), 'Editor uses Regular SegmentedControl conditionally when real original source exists');
assert(editorCode.includes('hasOriginalSource') && editorCode.includes('value="score"') && editorCode.includes('value="original"') && editorCode.includes('value="split"') && editorCode.includes('Compare') && !editorCode.includes('Side by side'), 'Editor Compare Bar is gated by real originalSource and renames Side by side to Compare');
assert(editorCode.includes("useState('score')"), 'Editor preserves default view="score"');
assert(!editorCode.includes('MockScanPage') && editorCode.includes('<OriginalScanViewer') && editorReviewCode.includes('<OriginalScanViewer'), 'Editor removes MockScanPage completely and uses OriginalScanViewer for real PDF/image sources');

// Real Original Source resolution & safe return navigation unit tests
assert(
  resolveOriginalSource({
    score: { id: 'clair-de-lune', source: 'PDF' },
    importRecord: { id: 'imp-clair', scoreId: 'clair-de-lune', source: 'PDF', sourceFiles: [{ id: 'p1', name: 'Page 1 (PDF)' }] },
  }).hasOriginalSource === false,
  'resolveOriginalSource refuses to claim original source from metadata-only stubs without readable assetId/url'
);
assert(
  resolveOriginalSource({
    score: { id: 's-1', source: 'PDF' },
    importRecord: {
      id: 'imp-1',
      scoreId: 's-1',
      source: 'Upload PDF',
      sourceFiles: [{ id: 'f1', assetId: 'asset-123', name: 'sonata.pdf', mimeType: 'application/pdf' }],
    },
  }).hasOriginalSource === true,
  'resolveOriginalSource detects real readable PDF/image asset references cleanly'
);
assert(
  resolveEditorReturnTarget({
    stateReturnTo: '/review/imp-42',
    importId: 'imp-42',
    activeIssueId: 'i2',
    scoreId: 'sc-42',
  }) === '/review/imp-42?issue=i2',
  'resolveEditorReturnTarget preserves issue query param when returning to Review'
);
assert(
  resolveEditorReturnTarget({
    queryReturnTo: 'https://evil.example/phish',
    importId: null,
    scoreId: 'interstellar',
  }) === '/score/interstellar' &&
  sanitizeInternalReturnPath('//evil.com') === null &&
  sanitizeInternalReturnPath('/score/interstellar/edit') === null,
  'resolveEditorReturnTarget rejects external URLs and /edit loops, falling back cleanly to Score Detail'
);
assert(
  validateScoreFileName('  My Sonata  ').value === 'My Sonata' &&
  validateScoreFileName('   ').ok === false &&
  validateScoreFileName('Bad/Name').ok === false &&
  validateScoreFileName('a'.repeat(SCORE_FILE_NAME_MAX_LENGTH + 1)).ok === false &&
  resolveInitialFileName({ storedFileName: 'File A', scoreName: 'Legacy', metadataTitle: 'Title B' }) === 'File A' &&
  resolveInitialFileName({ scoreName: 'Legacy', metadataTitle: 'Title B' }) === 'Legacy' &&
  resolveInitialFileName({ metadataTitle: 'Title B' }) === 'Title B',
  'scoreFileName separates independent document fileName validation and fallback initialization from metadata.title'
);
assert(
  clampPlaybackSpeed(72) === 70 &&
  clampPlaybackSpeed(10) === 25 &&
  clampPlaybackSpeed(250) === 200 &&
  PLAYBACK_SPEED_DEFAULT === 100 &&
  computeEffectiveTempo(56, 70) === 39 &&
  resolveWrittenTempo({
    initialTempo: 56,
    measureNumber: 6,
    measures: [{ number: 1 }, { number: 2, tempoMark: 'rit.' }, { number: 3, tempoMark: '♩ = 80' }],
  }) === 80 &&
  resolveTimeSignature({
    initialTime: '3/4',
    measureNumber: 2,
    measures: [{ timeSignature: '4/4' }, { timeSignature: null }],
  }) === '4/4' &&
  computeMeasureDurationMs({ writtenTempo: 60, speedPercent: 50, timeSignature: '4/4' }) ===
    computeMeasureDurationMs({ writtenTempo: 60, speedPercent: 100, timeSignature: '4/4' }) * 2 &&
  Math.abs(
    computeMeasureDurationMs({ writtenTempo: 60, speedPercent: 150, timeSignature: '4/4' }) -
      Math.round((computeMeasureDurationMs({ writtenTempo: 60, speedPercent: 100, timeSignature: '4/4' }) * 2) / 3)
  ) <= 1,
  'editorPlayback computes written tempo, effective BPM, and playback timer durations accurately without touching document metadata'
);
assert(
  editorCode.includes('<EditorHeader') &&
  editorCode.includes('<NoteInputToolbar') &&
  editorCode.includes('<EditorToolbox') &&
  editorCode.includes('<ProfessionalScoreCanvas') &&
  editorCode.includes('<EditorInspector') &&
  editorCode.includes('<EditorTransportBar') &&
  editorCode.includes('saveEditorDocument') &&
  editorCode.includes('storedEditorDoc') &&
  editorCode.includes('isDirty') &&
  editorCode.includes('saveStatus') &&
  editorCode.includes('editor-save-error-banner') &&
  !editorCode.includes('onResetPrototype') &&
  !editorCode.includes('Reset prototype state') &&
  !editorCode.includes('ExportPrototypeDialog') &&
  !editorCode.includes('SharingDialog') &&
  !editorCode.includes('handleDeleteNote') &&
  !editorCode.includes('onBulkDeleteNotes') &&
  editorCode.includes("useState('select')") &&
  editorCode.includes("useState('note')") &&
  editorCode.includes('pendingOneShotPlacement') &&
  editorCode.includes('moveSelectionToVoice') &&
  editorCode.includes("selection.kind === 'tie'") &&
  editorCode.includes("selection.kind === 'slur'") &&
  editorCode.includes('layoutMode') &&
  editorCode.includes('fileName') &&
  editorCode.includes('handleRenameFile') &&
  editorCode.includes('playbackSpeedPercent') &&
  editorCode.includes('computeMeasureDurationMs') &&
  !editorCode.includes('950') &&
  editorHeaderCode.includes('editor-save-btn') &&
  editorHeaderCode.includes('editor-file-name-input') &&
  editorHeaderCode.includes('editor-header-group-document') &&
  editorHeaderCode.includes('editor-header-group-utilities') &&
  editorHeaderCode.includes('editor-header-group-view') &&
  !editorHeaderCode.includes('onOpenScoreInspector') &&
  !editorHeaderCode.includes('hidden xl:inline') &&
  !editorHeaderCode.includes('editor-mobile-save-item') &&
  editorHeaderCode.includes('Saving...') &&
  editorHeaderCode.includes('Saved') &&
  !editorHeaderCode.includes('<Badge') &&
  !editorHeaderCode.includes('STATUS_BADGES') &&
  !editorHeaderCode.includes('onResetPrototype') &&
  !editorHeaderCode.includes('onCopy') &&
  !editorHeaderCode.includes('onPaste') &&
  !editorHeaderCode.includes('onDelete') &&
  !editorHeaderCode.includes('onOpenExport') &&
  !editorHeaderCode.includes('onOpenShare') &&
  !editorHeaderCode.includes('Show / Hide Page Margins') &&
  !editorHeaderCode.includes('<span>Score Properties</span>') &&
  editorHeaderCode.includes('md:hidden') &&
  editorConfigCode.includes('Thirty-second Note') &&
  editorConfigCode.includes('Double Sharp') &&
  editorConfigCode.includes('7♯') &&
  editorConfigCode.includes('7♭') &&
  editorConfigCode.includes('PIANO_CLEF_TOOLS') &&
  editorConfigCode.includes('PIANO_TECHNIQUE_TOOLS') &&
  !editorConfigCode.includes("id: 'metadata'") &&
  !editorConfigCode.includes("label: 'Delete Measure'") &&
  !editorConfigCode.includes('INSTRUMENT_CATALOG') &&
  !editorConfigCode.includes('Alto Clef') &&
  editorScoreMockCode.includes("id: 'staff-rh'") &&
  editorScoreMockCode.includes("id: 'staff-lh'") &&
  editorToolboxCode.includes('TOOLBOX_CATEGORIES') &&
  !editorToolboxCode.includes('Edit Score Properties') &&
  !editorToolboxCode.includes('toolbox-metadata-summary-card') &&
  !editorToolboxCode.includes('toolbox-initial-tempo-link') &&
  !editorToolboxCode.includes('Add Instrument') &&
  editorToolbarCode.includes('VOICE_OPTIONS') &&
  editorToolbarCode.includes('renderClipboardGroup') &&
  editorToolbarCode.includes('canToggleChord') &&
  !editorToolbarCode.includes('onToggleGraceMode') &&
  !editorToolbarCode.includes('renderInputTypeSegmented') &&
  !editorToolbarCode.includes('REST_DURATIONS') &&
  !editorToolbarCode.includes('Convert to Rest') &&
  editorCanvasCode.includes("selection.kind === kind") &&
  editorCanvasCode.includes('appoggiatura') &&
  !editorCanvasCode.includes('const targetId = n.tieTo || n.slurTo') &&
  editorInspectorPanelsCode.includes('Convert to Rest') &&
  editorInspectorPanelsCode.includes('ConnectionInspectorPanel') &&
  editorInspectorPanelsCode.includes('Acciaccatura') &&
  editorInspectorPanelsCode.includes('Appoggiatura') &&
  !editorInspectorPanelsCode.includes('Delete note') &&
  !editorInspectorPanelsCode.includes('Delete rest') &&
  !editorInspectorPanelsCode.includes('Bulk Delete') &&
  !editorContextMenuCode.includes('delete-measure') &&
  !editorContextMenuCode.includes('delete-note') &&
  !editorTransportCode.includes('VOICE_OPTIONS') &&
  editorTransportCode.includes('Continuous View') &&
  editorTransportCode.includes('transport-layout-popover') &&
  editorTransportCode.includes('transport-playback-speed-popover') &&
  editorTransportCode.includes('playback-speed-slider') &&
  editorTransportCode.includes('playback-speed-reset') &&
  editorTransportCode.includes('Reset to Written Tempo') &&
  !editorTransportCode.includes('onOpenTempoInspector') &&
  !editorTransportCode.includes('onPrevMeasure') &&
  !editorTransportCode.includes('onNextMeasure') &&
  !editorTransportCode.includes('transport-prev-measure') &&
  !editorTransportCode.includes('transport-next-measure') &&
  editorTransportCode.includes('transport-playback-group') &&
  !editorTransportCode.includes('transport-measure-readout') &&
  !editorTransportCode.includes('Measure {playbackMeasure}') &&
  !editorTransportCode.includes('m.{playbackMeasure}') &&
  !editorTransportCode.includes('System View') &&
  !editorTransportCode.includes('Playing (Preview)') &&
  !editorTransportCode.includes('· Ready') &&
  !editorTransportCode.includes('transport-position') &&
  !editorTransportCode.includes('00:00') &&
  !editorTransportCode.includes('Page {currentPage} of') &&
  !editorTransportCode.includes('Clean preview mode') &&
  editorTransportCode.includes('transport-zoom-popover') &&
  originalViewerCode.includes('OriginalScanViewer') &&
  !editorDialogsCode.includes('ExportPrototypeDialog') &&
  !editorDialogsCode.includes('InstrumentPickerDialog') &&
  !editorDialogsCode.includes('ScoreInformationDialog') &&
  editorDialogsCode.includes('CustomKeyDialog') &&
  editorDialogsCode.includes('CustomTimeDialog') &&
  editorDialogsCode.includes('InsertMultipleMeasuresDialog') &&
  editorInspectorCode.includes('MultiSelectionInspectorPanel') &&
  editorInspectorCode.includes('ConnectionInspectorPanel') &&
  editorInspectorCode.includes('MeasureInspectorPanel') &&
  editorInspectorCode.includes('StaffInspectorPanel') &&
  !editorInspectorCode.includes('Open Score Properties') &&
  !editorInspectorPanelsCode.includes('Insert Before') &&
  editorInspectorCode.includes('ScoreInspectorPanel'),
  'Editor delivers Real Original Source, Refined Notation Tools (Double Dotted/Sharp, Chord, Grace Note Styles), Unified Header + Full Save Document Flow, and Compact Transport Bar'
);

// 6.5 PreferencesSettings uses compact Settings Field/NativeSelect controls for Practice Mode, Input source, Performance Recording, and Language (without copying setup OptionGroup or removed Score display)
const prefsCode = fs.readFileSync('src/pages/settings/PreferencesSettings.jsx', 'utf8');
const practiceOptionsCode = fs.readFileSync('src/lib/practiceOptions.js', 'utf8');
assert(!prefsCode.includes('Score display') && !prefsCode.includes('SegmentedControl') && !prefsCode.includes('OptionGroup'), 'PreferencesSettings removes Score display and avoids verbatim PracticeSetup OptionGroup copy');
assert(!prefsCode.includes('Metronome') && !prefsCode.includes('Count-in') && !prefsCode.includes('Auto-scroll') && !prefsCode.includes('Default tempo'), 'PreferencesSettings replaces legacy toggles/tempo with Practice Mode, Input source, and Performance recording defaults');
assert(!practiceOptionsCode.includes('No input') && !practiceOptionsCode.includes("value: 'none'"), 'PracticeSetup and PreferencesSettings omit No input from input source options');
assert(prefsCode.includes('PRACTICE_MODES') && prefsCode.includes('PERFORMANCE_RECORDINGS') && prefsCode.includes('<Field') && prefsCode.includes('<NativeSelect'), 'PreferencesSettings renders Field + NativeSelect controls for Practice defaults and Language');

// 6.6 Settings navigation, Imports, Help, Notifications keep own patterns
const settingsCode = fs.readFileSync('src/pages/Settings.jsx', 'utf8');
const importsCode = fs.readFileSync('src/pages/Imports.jsx', 'utf8');
const helpCode = fs.readFileSync('src/pages/Help.jsx', 'utf8');
const reviewCode = fs.readFileSync('src/pages/RecognitionReview.jsx', 'utf8');
assert(settingsCode.includes('<NavLink') && !settingsCode.includes('SegmentedControl'), 'Settings keeps route NavLink navigation outside SegmentedControl');
assert(importsCode.includes('<FilterTabs') && !importsCode.includes('SegmentedControl'), 'Imports retains FilterTabs independently');
assert(
  !helpCode.includes('FilterTabs') &&
  !helpCode.includes('getTopicCardsData') &&
  !helpCode.includes('StretchedSurfaceLink') &&
  helpCode.includes('size="full"') &&
  !helpCode.includes('SegmentedControl'),
  'Help Center uses full-bleed band layout and flat All Articles directory without Topic Cards, FilterTabs, or SegmentedControl'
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
assert(getActiveWorkspace('/imports') === 'imports', 'Route /imports activates Imports primary workspace');
assert(getActiveWorkspace('/imports/imp-1') === 'imports', 'Nested route /imports/:importId activates Imports primary workspace');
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
assert(
  importsCode.includes('emptyCopyByTab') &&
  !importsCode.includes('ctaLabel') &&
  !importsCode.includes('ctaTo') &&
  !importsCode.includes('Add score') &&
  !importsCode.includes('Browse Repertoire') &&
  !importsCode.includes('View all imports'),
  'Imports keeps filter-specific emptyCopyByTab copy without duplicate EmptyState CTAs'
);
assert(
  !libCode.includes('attentionImports') &&
  !libCode.includes('repertoire-imports-link') &&
  !libCode.includes('CountBadge') &&
  libCode.includes('getEffectiveScoreUsage(scores, imports)'),
  'Library removes attentionImports/Imports button from PageHeader while preserving imports usage calculation for quotas'
);
assert(addScoreCode.includes('validateSelectedFiles') && addScoreCode.includes('getUserMedia') && addScoreCode.includes('readMusicXmlMetadata'), 'AddScore uses real file picker validation, camera capture, and MusicXML inspection');
assert(importDetailCode.includes('validateSelectedFiles') && importDetailCode.includes('cancelImport') && importDetailCode.includes("replaceTarget?.scope === 'all'"), 'ImportDetail validates replaced source files, supports Cancel import, and distinguishes single-page vs whole-source replace');
assert(reviewCode.includes('unreviewedIssues') && reviewCode.includes('markRemainingIssuesSkipped'), 'RecognitionReview requires explicit confirmation before skipping unreviewed issues');
assert(reviewCode.includes('setScanPage') && reviewCode.includes('totalPages'), 'RecognitionReview supports multi-page original scan navigation synced to active issue');
assert(editorCode.includes('returnTo') && editorCode.includes('setIssueStatus') && editorHeaderCode.includes('isSavedClean') && editorCode.includes('saveEditorDocument') && !editorCode.includes('ExportPrototypeDialog'), 'Editor preserves review return context, removes Export dialog from Editor, and persists local prototype document saves cleanly');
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
assert(
  mobileNavCode.includes('grid-cols-5') &&
  mobileNavCode.indexOf('to="/practice"') < mobileNavCode.indexOf('to="/library"') &&
  mobileNavCode.indexOf('to="/library"') < mobileNavCode.indexOf('to="/add-score"') &&
  mobileNavCode.indexOf('to="/add-score"') < mobileNavCode.indexOf('to="/imports"') &&
  mobileNavCode.indexOf('to="/imports"') < mobileNavCode.indexOf('to="/performances"') &&
  mobileNavCode.includes('Inbox') &&
  !mobileNavCode.includes('CountBadge'),
  'MobileNav renders 5 equal slots (Practice, Repertoire, Add score, Imports, Takes) without Imports attention badge'
);
const primaryNavBlock = sidebarCode.match(/<nav[\s\S]*?<\/nav>/)?.[0] || '';
assert(
  primaryNavBlock.includes('to="/practice"') &&
  primaryNavBlock.includes('to="/library"') &&
  primaryNavBlock.includes('to="/imports"') &&
  primaryNavBlock.includes('to="/performances"') &&
  primaryNavBlock.indexOf('to="/practice"') < primaryNavBlock.indexOf('to="/library"') &&
  primaryNavBlock.indexOf('to="/library"') < primaryNavBlock.indexOf('to="/imports"') &&
  primaryNavBlock.indexOf('to="/imports"') < primaryNavBlock.indexOf('to="/performances"') &&
  !primaryNavBlock.includes('/add-score') &&
  !primaryNavBlock.includes('/settings') &&
  !primaryNavBlock.includes('/help') &&
  !primaryNavBlock.includes('CountBadge') &&
  !primaryNavBlock.includes('Badge'),
  'Sidebar Primary Navigation (<nav>) contains strictly four primary Workspaces (Practice, Repertoire, Imports, Preserved Takes) with zero attention badge'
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
  !libraryHeader.includes('secondaryAction') &&
  !libraryHeader.includes('repertoire-add-score') &&
  !libraryHeader.includes('repertoire-imports-link') &&
  !libraryHeader.includes('/add-score') &&
  !libraryHeader.includes('/imports') &&
  !libraryHeader.includes('CountBadge'),
  'Repertoire PageHeader keeps title + score summary and removes both Add score and redundant Imports button/badge'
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
const tourBody = (tourArticle?.sections?.flatMap((s) => s.paragraphs || []) || []).join(' ');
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
  !addScoreCode.includes('label="Back to Repertoire"') &&
  addScoreCode.includes('data-qa="add-score-workflow-back"') &&
  /step >= 2 && step <= 4/.test(addScoreCode) &&
  /Back to Repertoire/.test(addScoreCode) &&
  /navigate\(createdImportId \? `\/imports\/\$\{createdImportId\}` : '\/imports'\)/.test(addScoreCode) &&
  addScoreCode.includes('View import'),
  'AddScore keeps clean PageHeader without top page BackLink, renders workflow Back below Stepper for steps 2-4, preserves completion actions, and routes View import directly to createdImportId'
);
assert(libCode.includes('Start with something you love.') && libCode.includes('Trash is empty') && libCode.includes('LibraryEmptyState'), 'Repertoire genuine empty state preserves contextual Add score CTA and Trash distinction');
assert(
  /all:\s*\{[\s\S]*?title:\s*'No imports yet'/.test(importsCode) &&
  /processing:\s*\{[\s\S]*?title:\s*'No imports currently processing'/.test(importsCode) &&
  /needs_review:\s*\{[\s\S]*?title:\s*'No scores need review'/.test(importsCode) &&
  /failed:\s*\{[\s\S]*?title:\s*'No failed imports'/.test(importsCode) &&
  /completed:\s*\{[\s\S]*?title:\s*'No completed imports'/.test(importsCode) &&
  !importsCode.includes("from '@/components/ui/button'") &&
  !importsCode.includes('ctaLabel') &&
  !importsCode.includes('ctaTo'),
  'Imports emptyCopyByTab retains all 5 explanatory states without redundant EmptyState CTA buttons or unused Button import'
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
// -----------------------------------------------------------------------------
// 9. SIMPLIFIED HELP CENTER ARCHITECTURE & FULL-TEXT SEARCH
// -----------------------------------------------------------------------------
console.log('--- Simplified Help Center Architecture & Search Semantics ---');

const mockDataCode = fs.readFileSync('src/lib/mockData.js', 'utf8');
const helpLibCode = fs.readFileSync('src/lib/help.js', 'utf8');
const slugSet = new Set(helpArticles.map((a) => a.slug));
const categoryGroups = getHelpArticleGroups(helpCategories, helpArticles);
const allCategorizedUnified = helpArticles.every(
  (a) =>
    !('type' in a) &&
    typeof a.category === 'string' &&
    helpCategories.includes(a.category) &&
    Array.isArray(a.sections) &&
    a.sections.length > 0 &&
    (a.related || []).every((rel) => slugSet.has(rel))
);
assert(
  helpArticles.length === 40 &&
  helpCategories.length === 7 &&
  categoryGroups.length === 7 &&
  categoryGroups.reduce((sum, g) => sum + g.articles.length, 0) === 40 &&
  mockDataCode.includes('export const helpCategories') &&
  !helpLibCode.includes('HELP_CONTENT_TYPES') &&
  !helpLibCode.includes('getHelpContentType') &&
  allCategorizedUnified,
  'All 40 Help articles belong to the 7 helpCategories using unified sections schema cleanly without legacy type badges'
);

const bodyKeywordHits = searchHelpArticles(helpArticles, 'MediaRecorder');
const sizeLimitHits = searchHelpArticles(helpArticles, '50 MB');
const sectionHits = searchHelpArticles(helpArticles, 'audio or video file from any saved item');
const summaryHits = searchHelpArticles(helpArticles, 'run optical recognition in Imports');
const emptySearchHits = searchHelpArticles(helpArticles, 'zzznonexistentterm');
const blankQueryAll = searchHelpArticles(helpArticles, '   ');
assert(
  bodyKeywordHits.length >= 1 &&
  sizeLimitHits.some((a) => a.slug === 'supported-formats') &&
  sizeLimitHits.some((a) => a.slug === 'import-upload-issues') &&
  sectionHits.some((a) => a.slug === 'downloading-a-recording') &&
  summaryHits.some((a) => a.slug === 'supported-formats') &&
  emptySearchHits.length === 0 &&
  blankQueryAll.length === 40,
  'Global Help search matches across titles, summaries, excerpts, keywords, and section content, and restores all 40 articles when empty'
);

const helpArticleCode = fs.readFileSync('src/pages/HelpArticle.jsx', 'utf8');
const helpShellCode = fs.readFileSync('src/components/help/HelpCenterShell.jsx', 'utf8');
const helpHeaderCode = fs.readFileSync('src/components/help/HelpCenterHeader.jsx', 'utf8');
const helpFooterCode = fs.readFileSync('src/components/help/HelpCenterFooter.jsx', 'utf8');
const contactUsPageCode = fs.readFileSync('src/pages/ContactUs.jsx', 'utf8');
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

assert(
  helpCode.includes('<HelpCenterShell') &&
  !helpCode.includes('PublicShell') &&
  helpArticleCode.includes('<HelpCenterShell') &&
  !helpArticleCode.includes('PublicShell') &&
  contactUsPageCode.includes('<HelpCenterShell>') &&
  !contactUsPageCode.includes('showContactCta') &&
  !contactUsPageCode.includes('<AppShell') &&
  !contactUsPageCode.includes('PublicShell') &&
  helpShellCode.includes('<HelpCenterHeader') &&
  helpShellCode.includes('<HelpCenterFooter') &&
  helpShellCode.includes('<main') &&
  !helpShellCode.includes('showContactCta') &&
  !helpShellCode.includes('Still need help?') &&
  !helpShellCode.includes('help-contact-us') &&
  helpHeaderCode.includes('UserAccountMenu') &&
  helpHeaderCode.includes('menuScope="help"') &&
  helpHeaderCode.includes('HelpLanguageSwitcher') &&
  !helpHeaderCode.includes('Back to Yueora') &&
  !helpHeaderCode.includes('help-header-open-yueora') &&
  !helpHeaderCode.includes('hideContactUs') &&
  helpHeaderCode.includes('HelpHeaderSearch') &&
  !helpHeaderCode.includes('/help#help-search') &&
  !helpHeaderCode.includes('help-header-contact-link') &&
  !helpHeaderCode.includes('to="/contact"') &&
  !/>Contact Us</.test(helpHeaderCode) &&
  !helpHeaderCode.includes('The Lifecycle') &&
  !helpHeaderCode.includes('Pricing') &&
  !userAccountMenuCode.includes('hideContactUs') &&
  userAccountMenuCode.includes("menuScope !== 'help'") &&
  userAccountMenuCode.includes("menuScope === 'app'") &&
  userAccountMenuCode.includes('account-menu-contact-link') &&
  userAccountMenuCode.includes('to="/contact"') &&
  userAccountMenuCode.includes('Contact Us') &&
  userAccountMenuCode.includes('target="_blank"') &&
  userAccountMenuCode.includes('rel="noopener noreferrer"') &&
  !userAccountMenuCode.includes('account-menu-plan-badge') &&
  !userAccountMenuCode.includes('ExternalLink') &&
  !helpFooterCode.includes('help-footer-contact-link') &&
  !helpFooterCode.includes('to="/contact"') &&
  !/>Contact Us</.test(helpFooterCode) &&
  helpFooterCode.includes('/legal/privacy') &&
  helpFooterCode.includes('/legal/terms') &&
  helpFooterCode.includes('Privacy Policy') &&
  helpFooterCode.includes('Terms of Service') &&
  !helpFooterCode.includes('/feedback') &&
  !helpFooterCode.includes('Send Feedback') &&
  !helpFooterCode.includes('Bring the music that already matters') &&
  publicShellCode.includes('<PublicHeader') &&
  publicShellCode.includes('<PublicFooter'),
  'Help Center, HelpArticle, and Contact Us share clean HelpCenterShell decoupled from PublicShell with HelpLanguageSwitcher and Sign-out-only Help account menu, while AppShell UserAccountMenu exposes new-window Help Center and Contact Us links'
);

assert(
  helpCode.includes('How can we help?') &&
  helpCode.includes('id="help-search"') &&
  helpCode.includes('Search for a question or problem...') &&
  helpCode.includes('getHelpArticleGroups') &&
  helpCode.includes('helpCategories') &&
  helpCode.includes('help-article-group') &&
  !helpCode.includes('help-topic-detail') &&
  !helpCode.includes('Popular Questions') &&
  !helpCode.includes('Browse by Topic') &&
  !helpCode.includes('FilterTabs') &&
  !helpCode.includes('help-topic-card') &&
  !helpCode.includes('getHelpContentTypeMeta') &&
  helpCode.includes('No articles found.') &&
  helpCode.includes('Clear search') &&
  !helpCode.includes('help-empty-contact-link') &&
  helpCode.includes('Still need help?') &&
  helpCode.includes('help-contact-us') &&
  helpCode.includes('to="/contact"') &&
  helpCode.includes('LifeBuoy') &&
  !helpCode.includes('/support/new') &&
  !helpCode.includes('<ContactSupportDialog') &&
  helpArticleCode.includes('<HelpArticleSidebar') &&
  helpArticleCode.includes('lg:grid-cols-12') &&
  !helpArticleCode.includes('getHelpContentType') &&
  !helpArticleCode.includes("contentType === 'faq'") &&
  !helpArticleCode.includes("contentType === 'troubleshooting'") &&
  helpArticleCode.includes('Was this helpful?') &&
  helpArticleCode.includes('noted for this session') &&
  helpArticleCode.includes('ThumbsUp') &&
  helpArticleCode.includes('ThumbsDown') &&
  !helpArticleCode.includes('Need more help?') &&
  !helpArticleCode.includes('help-article-contact') &&
  !helpArticleCode.includes('help-article-cta-band') &&
  !helpArticleCode.includes('MarketingCtaBand') &&
  !helpArticleCode.includes('help-article-escalation') &&
  !helpArticleCode.includes('help-contact-us') &&
  helpHeaderCode.includes('data-qa="help-header-search-center"') &&
  helpArticleCode.includes('On this page') &&
  helpArticleCode.includes('Related Articles'),
  'Help.jsx (Search-first + category directory + single bottom Still need help? Contact Us CTA, none in search empty) and HelpArticle.jsx (unified section renderer, Was this helpful?, centered header search, no CTA band) match self-service-first architecture'
);

const notifPopoverCode = fs.readFileSync('src/components/app-shell/NotificationsPopover.jsx', 'utf8');
const prototypeStoreCode = fs.readFileSync('src/stores/prototypeStore.js', 'utf8');
const commercialFlowShellCode = fs.readFileSync('src/components/commercial/CommercialFlowShell.jsx', 'utf8');
const sidebarCodeForNav = fs.readFileSync('src/components/app-shell/Sidebar.jsx', 'utf8');

const helpFooterMarkup = helpFooterCode.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');

assert(
  publicHeaderCode.includes('!isAuthenticated') &&
  publicHeaderCode.includes('to="/help"') &&
  publicHeaderCode.includes('Help Center') &&
  publicHeaderCode.includes('Back to Yueora') &&
  publicMobileMenuCode.includes('!isAuthenticated') &&
  publicMobileMenuCode.includes('to="/help"') &&
  publicMobileMenuCode.includes('Help Center') &&
  publicFooterCode.includes('to="/help"') &&
  publicFooterCode.includes('to="/contact"') &&
  publicFooterCode.includes('Help Center') &&
  !publicFooterCode.includes('Help &amp; FAQ') &&
  !helpFooterMarkup.includes('Contact Support') &&
  !helpFooterMarkup.includes('Send Feedback') &&
  !helpFooterMarkup.includes('Back to Yueora') &&
  !userAccountMenuCode.includes('DropdownMenuSub') &&
  !userAccountMenuCode.includes('Help &amp; Support') &&
  !userAccountMenuCode.includes('/support/new') &&
  !userAccountMenuCode.includes('/support/requests') &&
  !userAccountMenuCode.includes('/feedback') &&
  userAccountMenuCode.includes('to="/help"') &&
  userAccountMenuCode.includes('to="/contact"') &&
  userAccountMenuCode.includes('Help Center') &&
  userAccountMenuCode.includes('Contact Us') &&
  userAccountMenuCode.includes('target="_blank"') &&
  userAccountMenuCode.includes('/settings/account') &&
  !userAccountMenuCode.includes('/settings/plan') &&
  !userAccountMenuCode.includes('Manage subscription') &&
  !userAccountMenuCode.includes('Plan &amp; Billing') &&
  userAccountMenuCode.includes('account-menu-subscription-link') &&
  !fs.existsSync('src/components/commercial/CheckoutShell.jsx') &&
  fs.existsSync('src/lib/commercialNavigation.js') &&
  commercialFlowShellCode.includes("mode = 'selection'") &&
  commercialFlowShellCode.includes("mode === 'selection'") &&
  commercialFlowShellCode.includes('getSafeCommercialReturnTo') &&
  (commercialFlowShellCode.includes('aria-label="Close plan selection"') || commercialFlowShellCode.includes('label="Close plan selection"')) &&
  commercialFlowShellCode.includes('Back to plans') &&
  commercialFlowShellCode.includes('to="/help"') &&
  commercialFlowShellCode.includes('to="/contact"') &&
  commercialFlowShellCode.includes('Contact Us') &&
  appCode.includes('<CommercialFlowShell mode="selection"') &&
  appCode.includes('<CommercialFlowShell mode="checkout"') &&
  !appCode.includes('CheckoutShell') &&
  !appCode.includes('SupportDialogProvider') &&
  !appCode.includes('SupportRequests') &&
  !appCode.includes('SupportRequestDetail') &&
  !appCode.includes('SupportNew') &&
  !appCode.includes('SupportAccessHelp') &&
  !appCode.includes('Feedback') &&
  appCode.includes('SubscriptionSettings') &&
  appCode.includes('path="/plans"') &&
  appCode.includes('path="/contact"') &&
  appCode.includes('path="/feedback"') &&
  appCode.includes('path="/support/new"') &&
  appCode.includes('path="/support/access"') &&
  appCode.includes('path="/support/requests"') &&
  appCode.includes('path="subscription" element={<SubscriptionSettings') &&
  appCode.includes('path="plan" element={<LegacyPlanRedirect') &&
  appCode.includes('LegacyPaymentRedirect') &&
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
  searchPaletteCode.includes('/contact') &&
  !searchPaletteCode.includes('/support/new') &&
  !searchPaletteCode.includes('/support/requests') &&
  !searchPaletteCode.includes('/feedback') &&
  !appShellCode.includes('desktop-toolbar') &&
  !appShellCode.includes('GlobalHelpMenu') &&
  !appShellCode.includes('mobile-help-menu-trigger') &&
  !appShellCode.includes('ContactSupportDialog'),
  'Global Shell menus, UserAccountMenu flat links, CommercialFlowShell (selection + checkout), Plans/Contact routes, and obsolete Support/Feedback removals are consistent'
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
  sidebarCode.includes('sidebar-brand-mark') &&
  sidebarCode.includes('sidebar-expand-icon') &&
  !sidebarCode.includes('<TooltipContent side="right">Yueora</TooltipContent>') &&
  sidebarCode.includes('<TooltipContent side="right">Expand sidebar</TooltipContent>') &&
  sidebarCode.includes('sidebar-subscription-area') &&
  sidebarCode.includes('UserAccountMenu') &&
  sidebarCode.includes('menuScope="app"') &&
  sidebarCode.includes('NotificationsPopover') &&
  sidebarCode.includes('TooltipProvider') &&
  sidebarNavItemCode.includes('Tooltip') &&
  sidebarCode.includes('to="/imports"') &&
  sidebarCode.includes('Inbox') &&
  !sidebarCode.includes('/settings') &&
  !sidebarCode.includes('/help'),
  'Desktop Sidebar organizes Brand, Global Search, Add score, 4 Workspaces (incl. Imports without badge), Subscription Area, and side-by-side Account/Notifications with collapse tooltips'
);

assert(
  appShellCode.includes('mobile-header') &&
  appShellCode.includes('mobile-search-trigger') &&
  appShellCode.includes('mobile-notifications-link') &&
  appShellCode.includes('mobile-account-trigger') &&
  appShellCode.includes('menuScope="app"') &&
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
  freeSub.state === 'free' && freeSub.planLabel === 'Free plan' && freeSub.promptTitle === 'Upgrade your plan' && freeSub.actionLabel === 'Explore plans' && freeSub.actionTo === '/plans' && freeSub.showUpgradePitch === true &&
  plusSub.state === 'paid' && plusSub.planLabel === 'Plus plan' && plusSub.promptTitle === 'Upgrade to Pro' && plusSub.description === null && plusSub.actionLabel === 'View plan' && plusSub.actionTo === '/plans' && plusSub.showUpgradePitch === false &&
  proSub.state === 'paid' && proSub.planLabel === 'Pro plan' && proSub.promptTitle === 'Pro plan' && proSub.description === null && proSub.actionLabel === 'View plan' && proSub.actionTo === '/plans' && proSub.showUpgradePitch === false &&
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

const plansModalCode = fs.readFileSync('src/components/commercial/PlanChangeConfirmationModal.jsx', 'utf8');
const checkoutSuccessPageCode = fs.readFileSync('src/pages/CheckoutSuccess.jsx', 'utf8');
const checkoutCancelledPageCode = fs.readFileSync('src/pages/CheckoutCancelled.jsx', 'utf8');
const prototypeBillingCode = fs.readFileSync('src/lib/prototypeBilling.js', 'utf8');

assert(
  !landingPageCode.includes('Plans for every musician') &&
  !landingPageCode.includes('Simple &amp; Durable') &&
  !landingPageCode.includes('Clarity &amp; Questions') &&
  !landingPageCode.includes('Frequently asked questions') &&
  !landingPageCode.includes('PlanComparisonTable') &&
  !landingPageCode.includes('checkoutPath(') &&
  !landingPageCode.includes('paymentPath(') &&
  pricingPageCode.includes('Pricing FAQ') &&
  pricingPageCode.includes('Are refunds available?') &&
  pricingPageCode.includes('PlanComparisonTable') &&
  pricingPageCode.includes('determinePlanTransition') &&
  pricingPageCode.includes('/plans?plan=') &&
  !pricingPageCode.includes('paymentPath(') &&
  !pricingPageCode.includes('Downgrade to Free') &&
  !pricingPageCode.includes('Review change details in Plans.') &&
  !pricingPageCode.includes('View your plan') &&
  !pricingPageCode.includes('Ready to review your options?') &&
  !pricingPageCode.includes('Start your repertoire calmly') &&
  !pricingPageCode.includes('pricing-final-') &&
  !plansPageCode.includes('<AppPage') &&
  !plansPageCode.includes('<PageHeader') &&
  plansPageCode.includes('Choose your plan') &&
  plansPageCode.includes('PlanChangeConfirmationModal') &&
  !plansPageCode.includes('plans-current-summary') &&
  !plansPageCode.includes('Current subscription') &&
  plansPageCode.includes('resolveHybridTransition') &&
  plansPageCode.includes('applyPrototypePlanUpgrade') &&
  plansPageCode.includes('schedulePrototypePlanChange') &&
  !plansPageCode.includes('cancelPrototypePendingChange') &&
  !plansPageCode.includes('plans-pending-banner') &&
  !plansPageCode.includes('plans-cancel-pending-button') &&
  !plansPageCode.includes('Cancel scheduled change') &&
  !plansPageCode.includes('Downgrade to Free') &&
  plansModalCode.includes('Confirm plan change') &&
  plansModalCode.includes('Review your subscription changes before confirming.') &&
  prototypeBillingCode.includes("'Pay now'") &&
  prototypeBillingCode.includes("'Confirm'") &&
  prototypeBillingCode.includes('Confirm billing change') &&
  prototypeBillingCode.includes('isScheduledYearlyPrepurchase') &&
  plansModalCode.includes('requiresPayment') &&
  plansModalCode.includes('Add payment method') &&
  plansModalCode.includes('plan-modal-add-pm-dialog') &&
  !plansModalCode.includes('plan-modal-add-pm-back') &&
  !plansPageCode.includes('onChangePaymentMethod') &&
  !plansModalCode.includes('plan-modal-prototype-notice') &&
  !plansModalCode.includes('Prototype preview — no real payment will be processed.') &&
  !plansModalCode.includes('plan-modal-replace-pending') &&
  !plansModalCode.includes('Existing scheduled change:') &&
  !plansModalCode.includes('Replace existing scheduled change') &&
  prototypeBillingCode.includes('Mastercard •••• 4242') &&
  prototypeBillingCode.includes('Sample payment method · Prototype only') &&
  prototypeBillingCode.includes("quoteType: 'illustrative'") &&
  prototypeBillingCode.includes('isPrototype: true') &&
  checkoutPageCode.includes('Contact information') &&
  checkoutPageCode.includes('Billing information') &&
  checkoutPageCode.includes('Payment method') &&
  checkoutPageCode.includes('Prototype checkout. Demo only — no real payment will be processed.') &&
  checkoutPageCode.includes('Complete demo purchase') &&
  checkoutPageCode.includes('/payment/cancelled') &&
  checkoutPageCode.includes('applyPrototypePurchase') &&
  checkoutSuccessPageCode.includes('Your demo subscription is active') &&
  checkoutSuccessPageCode.includes('This is a prototype confirmation. No real payment was processed.') &&
  !checkoutSuccessPageCode.includes('Payment received') &&
  !checkoutSuccessPageCode.includes('session_id') &&
  checkoutCancelledPageCode.includes('Checkout cancelled') &&
  checkoutCancelledPageCode.includes('/plans') &&
  checkoutCancelledPageCode.includes('/practice') &&
  subscriptionSettingsCode.includes('subscription-pending-notice') &&
  subscriptionSettingsCode.includes('subscription-pending-plan-name') &&
  subscriptionSettingsCode.includes('Cancel scheduled change') &&
  subscriptionSettingsCode.includes('cancelPrototypePendingChange') &&
  !subscriptionSettingsCode.includes('Cancel subscription') &&
  !subscriptionSettingsCode.includes('Subscription renewal') &&
  subscriptionSettingsCode.includes('Resume subscription') &&
  subscriptionSettingsCode.includes('resumeSubscription') &&
  !subscriptionSettingsCode.includes('Need receipts, invoices, or payment method settings?') &&
  !subscriptionSettingsCode.includes('Manage billing') &&
  sidebarCodeForNav.includes('returnTo') &&
  userAccountMenuCode.includes('returnTo') &&
  subscriptionSettingsCode.includes('returnTo') &&
  pricingPageCode.includes("returnTo: '/pricing'") &&
  checkoutPageCode.includes('returnTo') &&
  checkoutCancelledPageCode.includes('preservedReturnTo') &&
  commercialFlowShellCode.includes('getSafeCommercialReturnTo'),
  'Hybrid Subscription & Checkout UX (Flow A /payment in CommercialFlowShell checkout mode, Flow B PlanChangeConfirmationModal in full-screen /plans CommercialFlowShell selection mode, returnTo state propagation, scheduled pending changes & separate Cancel/Resume controls in SubscriptionSettings) matches architecture'
);

{
  const brandHomeLinkCode = fs.readFileSync('src/components/brand/BrandHomeLink.jsx', 'utf8');
  const extHeaderCode = fs.readFileSync('src/components/external/ExternalHeader.jsx', 'utf8');
  const extFooterCode = fs.readFileSync('src/components/external/ExternalFooter.jsx', 'utf8');
  const extShellCode = fs.readFileSync('src/components/external/ExternalShell.jsx', 'utf8');
  const authShellCode = fs.readFileSync('src/components/auth/AuthShell.jsx', 'utf8');
  const settingsShellCode = fs.readFileSync('src/components/settings/SettingsShell.jsx', 'utf8');
  const commercialCode = fs.readFileSync('src/lib/commercial.js', 'utf8');
  const shareScoreSrc = fs.readFileSync('src/pages/SharedScore.jsx', 'utf8');

  assert(
    brandHomeLinkCode.includes('useAuth') &&
    brandHomeLinkCode.includes('authChecked') &&
    brandHomeLinkCode.includes('isLoadingAuth') &&
    brandHomeLinkCode.includes("isAuthenticated ? '/practice' : '/'") &&
    !brandHomeLinkCode.includes('localStorage') &&
    publicHeaderCode.includes('<BrandHomeLink') &&
    publicFooterCode.includes('<BrandHomeLink') &&
    extHeaderCode.includes('<BrandHomeLink') &&
    extFooterCode.includes('<BrandHomeLink') &&
    commercialFlowShellCode.includes('<BrandHomeLink') &&
    helpHeaderCode.includes('<BrandHomeLink') &&
    sidebarCodeForNav.includes('<BrandHomeLink') &&
    appShellCode.includes('<BrandHomeLink') &&
    authShellCode.includes('<BrandHomeLink') &&
    settingsShellCode.includes('<BrandHomeLink') &&
    extShellCode.includes("headerMode = 'default'") &&
    extHeaderCode.includes("headerMode === 'invite'") &&
    extHeaderCode.includes('Open library') &&
    inviteCode.includes('<ExternalShell headerMode="invite">') &&
    inviteCode.includes('/login?returnTo=/invite/${inviteToken}') &&
    inviteCode.includes('/register?returnTo=/invite/${inviteToken}') &&
    shareScoreSrc.includes('<ExternalShell sharedBy="Alice">') &&
    !commercialCode.includes('Downgrade') &&
    commercialCode.includes('Switch to ${targetEntry.name}') &&
    prototypeStoreCode.includes('cancelSubscription') &&
    prototypeStoreCode.includes('resumeSubscription') &&
    prototypeStoreCode.includes('updateBillingProfile') &&
    prototypeStoreCode.includes('addPrototypePaymentMethod') &&
    prototypeStoreCode.includes('setDefaultPrototypePaymentMethod') &&
    prototypeStoreCode.includes('removePrototypePaymentMethod') &&
    (() => {
      const billingSrc = fs.readFileSync('src/pages/settings/BillingSettings.jsx', 'utf8');
      return (
        billingSrc.includes('billing-upgrade-plan-button') &&
        billingSrc.includes('Upgrade plan') &&
        billingSrc.includes('to="/plans"') &&
        billingSrc.includes('billing-info-edit-button') &&
        billingSrc.includes('billing-info-dialog') &&
        billingSrc.includes('billing-add-payment-method-button') &&
        billingSrc.includes('AddPaymentMethodDialog') &&
        billingSrc.includes('billing-pm-default-badge') &&
        billingSrc.includes('billing-cancel-subscription-button') &&
        billingSrc.includes('Cancel subscription') &&
        billingSrc.includes('billing-cancel-dialog') &&
        billingSrc.includes('billing-resume-subscription-button') &&
        !subscriptionSettingsCode.includes('Subscription renewal') &&
        !subscriptionSettingsCode.includes('subscription-cancellation-card') &&
        !subscriptionSettingsCode.includes('Plan cancellation, switching, and renewal sync will route through Stripe Customer Portal once server billing is connected.') &&
        subscriptionSettingsCode.includes('View plan') &&
        !subscriptionSettingsCode.includes('Change plan') &&
        !subscriptionSettingsCode.includes('Next renewal:') &&
        [
          'AccountSettings.jsx',
          'SecuritySettings.jsx',
          'PreferencesSettings.jsx',
          'NotificationSettings.jsx',
          'SubscriptionSettings.jsx',
          'BillingSettings.jsx',
          'PrivacySettings.jsx',
        ].every((f) => fs.readFileSync(`src/pages/settings/${f}`, 'utf8').includes('<Surface asChild divided border="none" tone="panel" radius="none">')) &&
        (() => {
          const secSrc = fs.readFileSync('src/pages/settings/SecuritySettings.jsx', 'utf8');
          const twoFactorSrc = fs.readFileSync('src/pages/settings/TwoFactorSettings.jsx', 'utf8');
          const verifyEmailSrc = fs.readFileSync('src/pages/VerifyEmail.jsx', 'utf8');
          const mfaSrc = fs.readFileSync('src/pages/Mfa.jsx', 'utf8');
          const totpChallengeSrc = fs.readFileSync('src/components/auth/TotpChallenge.jsx', 'utf8');
          const totpSetupSrc = fs.readFileSync('src/components/auth/TotpSetup.jsx', 'utf8');
          const appRouteCode = fs.readFileSync('src/App.jsx', 'utf8');
          const appShellIdx = appRouteCode.indexOf('<Route element={<AppShell');
          const settingsRouteIdx = appRouteCode.indexOf('<Route path="/settings"');
          const settingsShellIdx = appRouteCode.indexOf('<Route element={<SettingsShell');
          const protectedIdx = appRouteCode.indexOf('<Route element={<ProtectedRoute');
          const mfaRouteIdx = appRouteCode.indexOf('<Route path="/mfa"');
          const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
          const verifyEmailCode = stripComments(verifyEmailSrc);
          const totpChallengeCode = stripComments(totpChallengeSrc);
          const totpSetupCode = stripComments(totpSetupSrc);
          return (
            secSrc.includes('Set up two-factor authentication') &&
            secSrc.includes('/settings/security/two-factor') &&
            !secSrc.includes('recoveryCodes') &&
            !secSrc.includes('A1B2-C3D4') &&
            !secSrc.includes('security-2fa-dialog') &&
            !secSrc.includes('Passkeys') &&
            secSrc.includes('Active sessions') &&
            secSrc.includes('Security activity') &&
            twoFactorSrc.includes('<TotpSetup') &&
            !twoFactorSrc.includes('recoveryCodes') &&
            !verifyEmailCode.includes('ExternalShell') &&
            verifyEmailCode.includes('<AuthShell') &&
            verifyEmailCode.includes('safeReturnTo') &&
            verifyEmailCode.includes('Verification link is incomplete or expired') &&
            !verifyEmailCode.includes("email || 'your email'") &&
            mfaSrc.includes('<AuthShell') &&
            mfaSrc.includes('<TotpChallenge') &&
            !mfaSrc.includes('createPrototypeMfaSession') &&
            !mfaSrc.includes('MfaManage') &&
            !/\bsms\b|\bphone\b|Text Message/i.test(totpChallengeCode) &&
            !/\bsms\b|\bphone\b|PhoneField|sendPhoneCode|confirmPhone|Text Message/i.test(totpSetupCode) &&
            settingsShellIdx > appShellIdx &&
            settingsRouteIdx > settingsShellIdx &&
            mfaRouteIdx !== -1 &&
            mfaRouteIdx < protectedIdx &&
            !fs.existsSync('src/components/AuthLayout.jsx') &&
            !fs.existsSync('src/components/MfaManage.jsx') &&
            !fs.existsSync('src/components/MfaMethodSetup.jsx') &&
            !fs.existsSync('src/components/MfaFlow.jsx') &&
            !fs.existsSync('src/components/MfaParts.jsx')
          );
        })()
      );
    })(),
    'BrandHomeLink auth-aware navigation across all shells, ExternalShell invite headerMode, preserved invite returnTo, Switch to CTA preservation, and Subscription/Billing editable info, payment method, upgrade & cancel lifecycle controls hold cleanly'
  );
}

assert(
  !fs.existsSync('src/pages/SupportRequests.jsx') &&
  !fs.existsSync('src/pages/SupportRequestDetail.jsx') &&
  !fs.existsSync('src/pages/SupportNew.jsx') &&
  !fs.existsSync('src/pages/SupportAccessHelp.jsx') &&
  !fs.existsSync('src/pages/Feedback.jsx') &&
  !fs.existsSync('src/lib/supportService.js') &&
  !fs.existsSync('src/lib/feedbackService.js') &&
  contactUsPageCode.includes('CONTACT_CATEGORIES') &&
  !contactUsPageCode.includes('localStorage') &&
  !contactUsPageCode.includes('Sign in to contact support') &&
  !contactUsPageCode.includes('My support requests') &&
  !contactUsPageCode.includes('TICKET_STATUSES'),
  'Obsolete ticket center, Feedback, and dual service files are physically removed; unified ContactUs is open without fake state'
);

async function verifyUnifiedContactService() {
  assert(
    CONTACT_CATEGORIES.length === 6 &&
    getContactCapabilities().configured === false &&
    resolveLegacyContactCategory('account_access') === 'account_signin' &&
    resolveLegacyContactCategory('login_issues') === 'account_signin' &&
    resolveLegacyContactCategory('import_failures') === 'technical_issue' &&
    resolveLegacyContactCategory('subscription_problems') === 'subscription_billing' &&
    resolveLegacyContactCategory('doc_correction') === 'documentation_issue' &&
    resolveLegacyContactCategory('suggestion') === 'product_feedback' &&
    resolveLegacyContactCategory('general') === 'other',
    'contactService exports exact 6 categories, fail-closed capabilities, and accurate legacy category mapping'
  );

  assert(
    validateContactPayload({ category: '', email: 'a@b.com', message: 'Hi' }).valid === false &&
    validateContactPayload({ category: 'other', email: 'bad-email', message: 'Hi' }).valid === false &&
    validateContactPayload({ category: 'other', email: 'a@b.com', message: '   ' }).valid === false &&
    validateContactPayload({ category: 'account_signin', email: 'guest@example.com', message: 'Locked out' }).valid === true,
    'validateContactPayload requires category, valid email, and non-empty message while allowing guests across all categories'
  );

  const safeCtx = sanitizeContactContext({
    sourceUrl: '/help/add-first-score?secret=1#top',
    pageTitle: 'Add your first score',
  });
  assert(
    safeCtx.sourceUrl === '/help/add-first-score' &&
    safeCtx.pageTitle === 'Add your first score' &&
    sanitizeContactContext({ sourceUrl: 'https://evil.example/steal' }).sourceUrl === null,
    'sanitizeContactContext keeps only relative page paths without query strings'
  );

  const unconfiguredRes = await submitContactMessage({
    category: 'technical_issue',
    email: 'musician@example.com',
    subject: 'Import stalled',
    message: 'PDF upload stopped.',
  });
  assert(
    unconfiguredRes.ok === false &&
    unconfiguredRes.configured === false &&
    unconfiguredRes.status === 'not_configured',
    'submitContactMessage fails closed (not_configured) without faking confirmation'
  );

  let sentPayload = null;
  const okRes = await submitContactMessage(
    {
      category: 'documentation_issue',
      email: 'reader@example.com',
      subject: 'Step 2 clarity',
      message: 'Please mention .mxl format.',
      context: { sourceUrl: '/help/add-first-score?foo=bar', pageTitle: 'Add your first score' },
    },
    {
      transport: async (_url, init) => {
        sentPayload = JSON.parse(String(init.body));
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      },
    }
  );
  assert(
    okRes.ok === true &&
    okRes.status === 'ok' &&
    sentPayload.category === 'documentation_issue' &&
    sentPayload.context.sourceUrl === '/help/add-first-score',
    'submitContactMessage sends clean JSON payload when backend transport responds 200'
  );

  const failRes = await submitContactMessage(
    {
      category: 'other',
      email: 'reader@example.com',
      message: 'Hello',
    },
    {
      transport: async () => new Response(JSON.stringify({ error: 'Server unavailable' }), { status: 503 }),
    }
  );
  assert(
    failRes.ok === false && failRes.status === 'error' && failRes.error === 'Server unavailable',
    'submitContactMessage surfaces real backend errors cleanly without false success'
  );
}

await verifyUnifiedContactService();

// -----------------------------------------------------------------------------
// 13. PUBLIC FOOTER 4-COLUMN IA & LEGAL CONSOLIDATION CONTRACTS
// -----------------------------------------------------------------------------
console.log('--- PublicFooter 3-Column IA & Consolidated Legal Architecture ---');

const legalLayoutCode = fs.readFileSync('src/components/legal/LegalLayout.jsx', 'utf8');
const termsCode = fs.readFileSync('src/pages/legal/Terms.jsx', 'utf8');
const acceptableUseCode = fs.readFileSync('src/pages/legal/AcceptableUse.jsx', 'utf8');
const copyrightCode = fs.readFileSync('src/pages/legal/Copyright.jsx', 'utf8');
const privacyCode = fs.readFileSync('src/pages/legal/Privacy.jsx', 'utf8');
const externalFooterCode = fs.readFileSync('src/components/external/ExternalFooter.jsx', 'utf8');

assert(
  publicFooterCode.includes('Product') &&
  publicFooterCode.includes('Company') &&
  !publicFooterCode.includes('>Support<') &&
  publicFooterCode.includes('Legal') &&
  !publicFooterCode.includes('Philosophy') &&
  !publicFooterCode.includes('Care &amp; Legal') &&
  !publicFooterCode.includes('Zero Streak Shaming') &&
  !publicFooterCode.includes('Acoustic Following') &&
  !publicFooterCode.includes('/legal/acceptable-use') &&
  !publicFooterCode.includes('Acceptable Use') &&
  (publicFooterCode.match(/to="\/about"/g) || []).length === 1 &&
  publicFooterCode.includes('to="/help"') &&
  publicFooterCode.includes('to="/contact"') &&
  publicFooterCode.includes('Contact Us') &&
  !publicFooterCode.includes('/support/new') &&
  !publicFooterCode.includes('/feedback') &&
  publicFooterCode.includes('to="/legal/privacy"') &&
  publicFooterCode.includes('to="/legal/terms"') &&
  publicFooterCode.includes('to="/legal/copyright"') &&
  publicFooterCode.includes('Copyright &amp; Takedown') &&
  publicFooterCode.includes('Bring the music that already matters to you') &&
  publicFooterCode.includes('Every piece has a life in Yueora.'),
  'PublicFooter implements 3-column Margin-aligned IA (Product, Company, Legal), drops Philosophy/Acceptable Use/placeholders/duplicate About, and preserves brand manifesto & baseline'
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
  copyrightCode.includes('/contact?') &&
  copyrightCode.includes('Contact Us') &&
  privacyCode.includes('title="Privacy Policy"') &&
  privacyCode.includes('Preserved takes') &&
  externalFooterCode.includes('to="/help"') &&
  externalFooterCode.includes('Help Center') &&
  externalFooterCode.includes('to="/legal/terms"') &&
  externalFooterCode.includes('Terms of Service') &&
  externalFooterCode.includes('to="/legal/privacy"') &&
  externalFooterCode.includes('Privacy Policy') &&
  !externalFooterCode.includes('Company'),
  'Copyright & Takedown removes fake submission dialog and offers honest Support routes; Privacy stays standalone; ExternalFooter stays minimal'
);

// Visual Direction v1.0 (Creative Music Technology) Presentation & Extensibility Invariants
const marketingSectionCode = fs.readFileSync('src/components/public/MarketingSection.jsx', 'utf8');
const marketingFeatureCardCode = fs.readFileSync('src/components/public/MarketingFeatureCard.jsx', 'utf8');
const marketingMediaFrameCode = fs.readFileSync('src/components/public/MarketingMediaFrame.jsx', 'utf8');
const helpCategoryCardCode = fs.readFileSync('src/components/help/HelpCategoryCard.jsx', 'utf8');
const staffRibbonCode = fs.readFileSync('src/components/visuals/StaffRibbon.jsx', 'utf8');
const audioWaveformCode = fs.readFileSync('src/components/visuals/AudioWaveform.jsx', 'utf8');
const rhythmGridCode = fs.readFileSync('src/components/visuals/RhythmGrid.jsx', 'utf8');
const marketingGraphicCode = fs.readFileSync('src/components/visuals/MarketingGraphic.jsx', 'utf8');
const publicPageHeroCode = fs.readFileSync('src/components/public/PublicPageHero.jsx', 'utf8');
const marketingCtaBandCode = fs.readFileSync('src/components/public/MarketingCtaBand.jsx', 'utf8');
const marketingOverlapPanelCode = fs.readFileSync('src/components/public/MarketingOverlapPanel.jsx', 'utf8');
const aboutCode = fs.readFileSync('src/pages/About.jsx', 'utf8');

assert(
  marketingSectionCode.includes("canvas: 'bg-surface-canvas text-ink-primary'") &&
  marketingSectionCode.includes("panel: 'bg-surface-panel text-ink-primary'") &&
  marketingSectionCode.includes("brand: 'bg-brand text-brand-foreground'") &&
  marketingSectionCode.includes("coral: 'bg-accent-coral text-ink-primary'") &&
  marketingSectionCode.includes("lilac: 'bg-accent-lilac text-ink-primary'") &&
  marketingSectionCode.includes("mint: 'bg-accent-mint text-ink-primary'") &&
  publicPageHeroCode.includes('export function PublicPageHero') &&
  marketingCtaBandCode.includes('export function MarketingCtaBand') &&
  marketingOverlapPanelCode.includes('export function MarketingOverlapPanel') &&
  marketingFeatureCardCode.includes('export function MarketingFeatureCard') &&
  marketingMediaFrameCode.includes('export function MarketingMediaFrame') &&
  helpCategoryCardCode.includes('export function HelpCategoryCard') &&
  staffRibbonCode.includes('export function StaffRibbon') &&
  audioWaveformCode.includes('export function AudioWaveform') &&
  rhythmGridCode.includes('export function RhythmGrid') &&
  marketingGraphicCode.includes('export function MarketingGraphic') &&
  landingCode.includes('data-qa="landing-final-cta"') &&
  !landingCode.includes('data-qa="landing-pricing-preview"') &&
  landingCode.includes('StaffRibbon') &&
  !landingCode.includes('ScoreStack') &&
  !landingCode.includes('HeroProductVisual') &&
  !landingCode.includes('heroMusicStandImg') &&
  landingCode.includes('practiceStandImg') &&
  landingCode.includes('RhythmGrid') &&
  landingCode.includes('tone="brand"') &&
  aboutCode.includes('tone="lilac"') &&
  aboutCode.includes('<MarketingCtaBand') &&
  aboutCode.includes('tone="canvas"') &&
  helpCode.includes('<PublicPageHero') &&
  helpCode.includes('tone="lilac"') &&
  helpCode.includes('<MarketingCtaBand') &&
  !helpCategoryCardCode.includes('help-articles-list') &&
  contactUsPageCode.includes('<PublicPageHero') &&
  contactUsPageCode.includes('tone="canvas"') &&
  contactUsPageCode.includes('density="overlap"') &&
  contactUsPageCode.includes('<MarketingOverlapPanel') &&
  contactUsPageCode.includes('data-qa="contact-overlap-panel"') &&
  contactUsPageCode.includes('data-qa="contact-us-confirmation"') &&
  !helpArticleCode.includes('<PublicPageHero') &&
  helpArticleCode.includes('data-qa="help-article-header"') &&
  !helpArticleCode.includes('<MarketingCtaBand') &&
  helpArticleCode.includes('function renderOptionalBlock') &&
  helpArticleCode.includes("block.type === 'image'") &&
  helpArticleCode.includes("block.type === 'video'") &&
  helpArticleCode.includes("block.type === 'gif'") &&
  helpArticleCode.includes("block.type === 'callout'") &&
  helpArticleCode.includes("block.type === 'code'") &&
  helpArticleCode.includes("block.type === 'troubleshooting'"),
  'Visual Direction v1.0 & Public Support Convergence components (PublicPageHero, MarketingCtaBand, MarketingOverlapPanel, MarketingSection 6 tones, Help/Contact/Article framing, extensible HelpArticle block renderer) are wired cleanly'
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
