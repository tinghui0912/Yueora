// Mock domain data for Yueora. UI never sees API DTOs — this stands in for the
// repository layer until real adapters are wired. Brand: "Play what you love."

export const folders = [
  { id: 'piano', name: 'Piano' },
  { id: 'recital', name: 'Recital' },
  { id: 'movies', name: 'Movie themes' },
];

export const scores = [
  {
    id: 'moonlight', title: 'Moonlight Sonata', composer: 'Beethoven', instrument: 'Piano',
    tags: ['Classical', 'Romantic'], ownership: 'mine', favorite: true, folderIds: ['piano', 'recital'],
    lastPlayed: 'yesterday', lastMeasure: 36, tempo: 60, pages: 3, measures: 48,
    difficultSections: [{ from: 34, to: 38, label: 'Measures 34–38', note: 'This section felt trickier last time.' }],
    created: '2026-08-12', source: 'PDF',
  },
  {
    id: 'etude10-4', title: 'Étude Op. 10 No. 4', composer: 'Chopin', instrument: 'Piano',
    tags: ['Classical', 'Étude'], ownership: 'mine', favorite: false, folderIds: ['piano'],
    lastPlayed: '3 days ago', lastMeasure: 1, tempo: 132, pages: 5, measures: 64,
    difficultSections: [], created: '2026-08-20', source: 'PDF',
  },
  {
    id: 'prelude-c', title: 'Prelude in C', composer: 'J. S. Bach', instrument: 'Piano',
    tags: ['Baroque'], ownership: 'mine', favorite: true, folderIds: ['piano'],
    lastPlayed: '2 days ago', lastMeasure: 1, tempo: 84, pages: 2, measures: 35,
    difficultSections: [], created: '2026-07-30', source: 'MusicXML',
  },
  {
    id: 'clair-de-lune', title: 'Clair de Lune', composer: 'Debussy', instrument: 'Piano',
    tags: ['Impressionist'], ownership: 'mine', favorite: false, folderIds: ['recital'],
    lastPlayed: 'last week', lastMeasure: 1, tempo: 66, pages: 4, measures: 52,
    difficultSections: [], created: '2026-06-18', source: 'PDF',
  },
  {
    id: 'nocturne-eb', title: 'Nocturne in E♭', composer: 'Chopin', instrument: 'Piano',
    tags: ['Classical', 'Romantic'], ownership: 'shared', sharedBy: 'Alice', permission: 'Can edit',
    // Editing, practising and downloading are granted separately.
    permissions: { practice: true, download: true },
    favorite: false, folderIds: [], lastPlayed: 'never', lastMeasure: 1, tempo: 76, pages: 3, measures: 40,
    difficultSections: [], created: '2026-08-25', source: 'Shared',
  },
  {
    id: 'invention-13', title: 'Two-Part Invention No. 13', composer: 'J. S. Bach', instrument: 'Piano',
    tags: ['Baroque'], ownership: 'shared', sharedBy: 'Alice', permission: 'Can view',
    // View only: no practising, no download, no editing.
    permissions: { practice: false, download: false },
    favorite: false, folderIds: [], lastPlayed: '5 days ago', lastMeasure: 1, tempo: 92, pages: 2, measures: 28,
    difficultSections: [], created: '2026-08-22', source: 'Shared',
  },
  {
    id: 'gymnopedie-1', title: 'Gymnopédie No. 1', composer: 'Satie', instrument: 'Piano',
    tags: ['Classical'], ownership: 'saved', favorite: true, folderIds: ['recital'],
    savedPermission: { canPractice: true, canDownload: true },
    lastPlayed: 'never', lastMeasure: 1, tempo: 52, pages: 2, measures: 39,
    difficultSections: [], created: '2026-08-28', source: 'Saved link',
  },
  {
    id: 'arabesque', title: 'Arabesque No. 1', composer: 'Debussy', instrument: 'Piano',
    tags: ['Impressionist'], ownership: 'mine', favorite: false, folderIds: ['piano'],
    lastPlayed: 'last week', lastMeasure: 1, tempo: 72, pages: 3, measures: 44,
    difficultSections: [], created: '2026-05-02', source: 'PDF',
  },
  {
    id: 'interstellar', title: 'Interstellar Main Theme', composer: 'Zimmer', instrument: 'Piano',
    tags: ['Film', 'Modern'], ownership: 'mine', favorite: true, folderIds: ['movies'],
    lastPlayed: '4 days ago', lastMeasure: 12, tempo: 56, pages: 2, measures: 30,
    difficultSections: [{ from: 20, to: 24, label: 'Measures 20–24', note: 'The left-hand arpeggios were a bit unsteady.' }],
    created: '2026-08-30', source: 'Photo',
  },
  {
    id: 'trash-1', title: 'Forgotten Waltz', composer: 'Unknown', instrument: 'Piano',
    tags: ['Draft'], ownership: 'trash', favorite: false, folderIds: [],
    lastPlayed: null, lastMeasure: 1, tempo: 120, pages: 1, measures: 16,
    difficultSections: [], created: '2026-04-10', source: 'PDF', deletedAt: '2026-09-01',
  },
];

export function getScore(id) {
  return scores.find((s) => s.id === id);
}

export function liveScores() {
  return scores.filter((s) => s.ownership !== 'trash');
}

// ---------- Practice Home ----------
export const practiceHome = {
  continuePractice: { scoreId: 'moonlight', title: 'Moonlight Sonata', composer: 'Beethoven', lastPlayed: 'yesterday', measure: 36 },
  recentlyLoved: [
    { scoreId: 'interstellar', title: 'Interstellar Main Theme', composer: 'Zimmer', reason: 'Favorited' },
    { scoreId: 'gymnopedie-1', title: 'Gymnopédie No. 1', composer: 'Satie', reason: 'Saved last week' },
    { scoreId: 'prelude-c', title: 'Prelude in C', composer: 'J. S. Bach', reason: 'Played 2 days ago' },
  ],
  havenPlayed: [
    { scoreId: 'clair-de-lune', title: 'Clair de Lune', composer: 'Debussy', lastPlayed: 'last week' },
    { scoreId: 'arabesque', title: 'Arabesque No. 1', composer: 'Debussy', lastPlayed: 'last week' },
  ],
  trickySection: { scoreId: 'moonlight', title: 'Moonlight Sonata', from: 34, to: 38, label: 'Measures 34–38', note: 'This section felt trickier last time.' },
  thisWeek: { minutes: 62, sessions: 5, pieces: 3, marks: [true, true, false, true, true, false, false] },
};

// ---------- Team ----------
export const teamMembers = [
  { id: 'alice', name: 'Alice Chen', email: 'alice@example.com', role: 'Member' },
  { id: 'bob', name: 'Bob Ramirez', email: 'bob@example.com', role: 'Member' },
  { id: 'dana', name: 'Dana Okafor', email: 'dana@example.com', role: 'Member' },
];

const daysAgo = (n, hour = 18, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

// ---------- Practice Activity (lightweight, no scoring, no media) ----------
export const practiceActivities = [
  { id: 'act-moon', ownerId: 'you', scoreId: 'moonlight', scoreTitleSnapshot: 'Moonlight Sonata', mode: 'follow', startedAt: daysAgo(0, 9, 12), completedAt: daysAgo(0, 9, 30), durationSeconds: 1080, tempoBpm: null, rangeSummary: 'Measures 32–48' },
  { id: 'act-inter', ownerId: 'you', scoreId: 'interstellar', scoreTitleSnapshot: 'Interstellar Main Theme', mode: 'performance', startedAt: daysAgo(1, 20, 2), completedAt: daysAgo(1, 20, 7), durationSeconds: 262, tempoBpm: 56, rangeSummary: 'Full score' },
  { id: 'act-prelude', ownerId: 'you', scoreId: 'prelude-c', scoreTitleSnapshot: 'Prelude in C', mode: 'follow', startedAt: daysAgo(2, 19, 4), completedAt: daysAgo(2, 19, 16), durationSeconds: 720, tempoBpm: null, rangeSummary: 'Full score' },
  { id: 'act-etude', ownerId: 'you', scoreId: 'etude10-4', scoreTitleSnapshot: 'Étude Op. 10 No. 4', mode: 'performance', startedAt: daysAgo(5, 17, 30), completedAt: daysAgo(5, 17, 52), durationSeconds: 1320, tempoBpm: 120, rangeSummary: 'Measures 1–32' },
  { id: 'act-clair', ownerId: 'you', scoreId: 'clair-de-lune', scoreTitleSnapshot: 'Clair de Lune', mode: 'follow', startedAt: daysAgo(9, 21, 0), completedAt: daysAgo(9, 21, 15), durationSeconds: 900, tempoBpm: null, rangeSummary: 'Full score' },
];

// ---------- Saved Performances (only what the user chose to keep) ----------
export const savedPerformances = [
  {
    id: 'perf-clair-take-1',
    scoreId: 'clair-de-lune',
    scoreTitleSnapshot: 'Clair de Lune',
    ownerId: 'you',
    created: daysAgo(3, 19, 30),
    durationSeconds: 305,
    tempoBpm: 60,
    mediaType: 'audio',
    fileUri: 'mock://recordings/clair-de-lune-take-1.webm',
    rangeSummary: 'Full score',
    sharedWith: [],
  },
];

// ---------- Practice Progress ----------
export const practiceProgress = {
  weeklyMinutes: [42, 38, 55, 62, 48, 60, 62],
  piecesPlayed: 6,
  sessions: 18,
  tempoTrend: [
    { label: 'Moonlight', scoreId: 'moonlight', values: [54, 56, 58, 60] },
    { label: 'Interstellar', scoreId: 'interstellar', values: [50, 52, 54, 56] },
  ],
  recurringTricky: [
    { scoreId: 'moonlight', label: 'Measures 34–38', note: 'Showing up across sessions — getting steadier.' },
    { scoreId: 'interstellar', label: 'Measures 20–24', note: 'Left-hand arpeggios still a little unsteady.' },
  ],
  smoother: [
    { scoreId: 'prelude-c', title: 'Prelude in C', note: 'Fewer missed notes than two weeks ago.' },
    { scoreId: 'clair-de-lune', title: 'Clair de Lune', note: 'Tempo is more even now.' },
  ],
};

// ---------- Notifications ----------
export const notifications = [
  { id: 'n1', category: 'imports', title: 'Your score is ready to review', body: 'Prelude in C — recognition finished', time: '2m', unread: true, href: '/imports/imp-prelude' },
  { id: 'n2', category: 'sharing', title: 'Alice accepted your invitation', body: 'Nocturne in E♭ — Can edit', time: '1h', unread: true, href: '/score/nocturne-eb' },
  { id: 'n3', category: 'imports', title: 'Recognition finished', body: 'Prelude in C is ready to practice', time: '5h', unread: false, href: '/imports/imp-prelude' },
  { id: 'n4', category: 'sharing', title: 'Ben invited you to view', body: 'Clair de Lune — Can view', time: '1d', unread: false, href: '/invite/clair' },
  { id: 'n5', category: 'security', title: 'New sign-in on Chrome', body: 'If this was you, no action is needed.', time: '1d', unread: false, href: '/settings/security' },
  { id: 'n6', category: 'billing', title: 'Pro renewal in 7 days', body: 'Your plan renews on Nov 15.', time: '2d', unread: false, href: '/plans' },
  { id: 'n7', category: 'practice', title: 'Feel like playing something today?', body: 'Moonlight Sonata is waiting whenever you feel like playing.', time: '3d', unread: false, href: '/practice' },
];

// ---------- Imports ----------
export const imports = [
  { id: 'imp-moonlight', scoreId: 'moonlight', title: 'Moonlight Sonata', status: 'processing', progress: 62, started: '3 minutes ago', pages: 3, source: 'PDF', issues: 0, attempt: 1 },
  { id: 'imp-prelude', scoreId: 'prelude-c', title: 'Prelude in C', status: 'needs_review', progress: 100, started: '12 minutes ago', pages: 2, source: 'PDF', issues: 3, attempt: 1 },
  { id: 'imp-etude', scoreId: 'etude10-4', title: 'Étude Op. 10 No. 4', status: 'failed', progress: 0, started: '1 hour ago', pages: 5, source: 'PDF', issues: 0, attempt: 1, failure: 'Could not detect staff lines on page 2. Try a higher-contrast scan or rotate the page.' },
  { id: 'imp-clair', scoreId: 'clair-de-lune', title: 'Clair de Lune', status: 'completed', progress: 100, started: 'yesterday', pages: 4, source: 'PDF', issues: 0, attempt: 1 },
];

export function getImport(id) {
  return imports.find((i) => i.id === id);
}

// ---------- Recognition Review ----------
export function getRecognitionIssues(importId) {
  const imp = getImport(importId) || imports[1];
  return {
    importId: imp.id,
    scoreId: imp.scoreId,
    title: imp.title,
    issues: [
      { id: 'i1', page: 1, measure: 7, type: 'Missing accidental', detail: 'A sharp not detected on the second beat.', confidence: 'low', status: 'unreviewed', resolved: false },
      { id: 'i2', page: 2, measure: 14, type: 'Wrong rhythm', detail: 'Recognized as a quarter note, looks like an eighth.', confidence: 'medium', status: 'unreviewed', resolved: false },
      { id: 'i3', page: 2, measure: 22, type: 'Extra note', detail: 'An extra note detected between the chord.', confidence: 'low', status: 'unreviewed', resolved: false },
    ],
  };
}

// ---------- Sharing ----------
export function getSharing(scoreId) {
  const score = getScore(scoreId);
  return {
    title: score?.title ?? 'Score',
    people: [
      { id: 'you', name: 'You', email: '', role: 'Owner' },
      { id: 'alice', name: 'Alice', email: 'alice@example.com', role: 'Can edit' },
      { id: 'bob', name: 'Bob', email: 'bob@example.com', role: 'Can view' },
      { id: 'pending1', name: 'charlie@example.com', email: 'charlie@example.com', role: 'Invitation pending' },
    ],
    link: { access: 'Can view', download: true, practice: true, edit: false, expiration: 'Never', enabled: true },
  };
}

// ---------- Shared Score (external) ----------
export function getSharedScore(token) {
  let status = 'valid';
  if (token?.includes('expired')) status = 'expired';
  else if (token?.includes('revoked')) status = 'revoked';
  else if (token?.includes('invalid')) status = 'invalid';
  else if (token?.includes('removed')) status = 'removed';
  const score = getScore(token) || scores.find((s) => s.ownership === 'mine') || scores[0];
  return { score, sharedBy: 'Alice', canPractice: true, canDownload: true, canEdit: false, status };
}

// ---------- Invitations ----------
export function getInvite(token) {
  const score = getScore(token) || scores.find((s) => s.ownership === 'shared') || scores[0];
  let status = 'valid';
  if (token?.includes('expired')) status = 'expired';
  else if (token?.includes('revoked')) status = 'revoked';
  else if (token?.includes('accepted')) status = 'already_accepted';
  else if (token?.includes('wrong')) status = 'wrong_account';
  return { score, invitedBy: 'Alice', invitedEmail: 'alice@example.com', permission: 'Can edit', status };
}

// ---------- Plans ----------
export const plans = {
  free: {
    id: 'free', name: 'Free', priceMonthly: 0, priceYearly: 0,
    scores: '5 scores', imports: '10 imports / month', analytics: false,
    storage: '500 MB', sharing: 'View only', export: false, practice: true,
  },
  plus: {
    id: 'plus', name: 'Plus', priceMonthly: 3, priceYearly: 30,
    scores: '30 scores', imports: '50 imports / month', analytics: true,
    storage: '3 GB', sharing: 'View & edit', export: false, practice: true,
  },
  pro: {
    id: 'pro', name: 'Pro', priceMonthly: 6, priceYearly: 60,
    scores: 'Unlimited', imports: 'Unlimited', analytics: true,
    storage: '10 GB', sharing: 'View & edit', export: true, practice: true,
  },
};

export const currentPlan = {
  plan: 'pro', renewal: 'Nov 15, 2026', payment: null,
  usage: { scores: 8, scoreLimit: 'Unlimited', imports: 14, importLimit: 'Unlimited', storage: '1.2 GB', storageLimit: '10 GB' },
};

// Server-synced invoices only; empty until Stripe billing integration is enabled.
export const billingHistory = [];

// ---------- Help articles ----------
export const helpCategories = [
  'Getting Started',
  'Repertoire',
  'Imports & Recognition',
  'Practice',
  'Preserved Takes',
  'Account & Billing',
  'Troubleshooting',
];

export const helpArticles = [
  {
    "slug": "add-first-score",
    "category": "Getting Started",
    "title": "Add your first score",
    "updated": "Dec 2, 2026",
    "excerpt": "Bring in a PDF, sheet photos, or MusicXML and add it to your Repertoire.",
    "keywords": [
      "first score",
      "add score",
      "upload",
      "pdf",
      "camera",
      "png",
      "jpg",
      "musicxml",
      "import"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Yueora is built around the music you actually want to play. Every workspace flow starts by bringing a score into your Repertoire."
        ]
      },
      {
        "id": "before-you-start",
        "heading": "Before you start",
        "bullets": [
          "A PDF, PNG/JPG page photos, camera access, or a MusicXML (.musicxml, .xml, .mxl) file under 50 MB.",
          "Available score and monthly import allowance on your current plan."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Open Add score",
            "detail": "Select + Add score in the top bar on desktop, tap the central + button on mobile, or select Add your first score on an empty Practice or Repertoire screen."
          },
          {
            "title": "Choose your source",
            "detail": "Pick Upload PDF, Upload images (PNG or JPG), Take photos with your device camera, or Import MusicXML (.musicxml, .xml, .mxl)."
          },
          {
            "title": "Add files and score details",
            "detail": "Select files up to 50 MB each, verify page order for multi-file image imports, and fill in title, composer, instrument, and optional folder."
          },
          {
            "title": "Follow processing in Imports or open right away",
            "detail": "MusicXML imports validate immediately into interactive notation. PDF, image, and camera scans run optical recognition in Imports so you can leave the page and return when ready to review."
          }
        ]
      },
      {
        "id": "good-to-know",
        "heading": "Good to know",
        "bullets": [
          "Multi-page PDFs split into pages automatically during recognition.",
          "Importing a PDF, image batch, or MusicXML score counts as one monthly import on your plan."
        ]
      }
    ],
    "related": [
      "supported-formats",
      "queue-and-review",
      "yueora-workflow"
    ]
  },
  {
    "slug": "tour-practice",
    "category": "Getting Started",
    "title": "A quick tour of Practice",
    "updated": "Sep 1, 2026",
    "excerpt": "Practice grows with you — from starting your first piece to reflecting on sessions.",
    "keywords": [
      "practice",
      "recently practiced",
      "weekly rhythm",
      "from your repertoire",
      "history",
      "progress"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Practice asks a simple question: what do you feel like playing today?",
          "Before your first completed session, Practice surfaces playable pieces from your Repertoire so you can jump straight in. Once you have completed practice history, you’ll see Recently Practiced, your weekly overview, 7-day rhythm, and Progress & insights — offered as reflection, never a task.",
          "Even if a piece is later removed from your Repertoire, your practice history stays visible as a private record. There are no streaks to protect and no overdue items."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Start before your first session",
            "detail": "If you have playable scores in Repertoire, Practice shows From your Repertoire with up to four recent pieces ready to launch."
          },
          {
            "title": "Track your 7-day rhythm",
            "detail": "Once you finish your first session, Practice unlocks four 7-day metrics, Recently Practiced with Practice history in its header, and Weekly Rhythm with Progress & insights in its header."
          }
        ]
      }
    ],
    "related": [
      "practice-setup",
      "practice-summary",
      "yueora-workflow"
    ]
  },
  {
    "slug": "yueora-workflow",
    "category": "Getting Started",
    "title": "Understanding the Yueora workflow",
    "updated": "Dec 2, 2026",
    "excerpt": "How Imports, Repertoire, Practice, and Preserved Takes connect from first upload to saved recordings.",
    "keywords": [
      "workflow",
      "overview",
      "repertoire",
      "practice",
      "preserved takes",
      "navigation"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Yueora keeps three calm workspaces in the main navigation — Practice, Repertoire, and Preserved Takes — alongside the global Add score action."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Import and review",
            "detail": "Bring in PDF, image scans, camera photos, or MusicXML through Add score. Check optical scans side by side in Imports & Recognition before saving."
          },
          {
            "title": "Organize your Repertoire",
            "detail": "Group scores with folders, star favorites, review Shared with me items, and open any score detail page to start a session or manage sharing."
          },
          {
            "title": "Practice calmly and optionally keep takes",
            "detail": "Set tempo, range, metronome, or optional audio/video recording in Practice Setup. Session time flows into Practice history and Progress & insights; recordings you choose to keep are saved in Preserved Takes."
          }
        ]
      }
    ],
    "related": [
      "add-first-score",
      "tour-practice",
      "organize-library"
    ]
  },
  {
    "slug": "organize-library",
    "category": "Repertoire",
    "title": "Managing and organizing your Repertoire",
    "updated": "Dec 2, 2026",
    "excerpt": "Use views, folders, favorites, and selection mode to keep your music tidy.",
    "keywords": [
      "repertoire",
      "folders",
      "favorites",
      "grid",
      "list",
      "select",
      "search",
      "filter"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Your Repertoire brings together scores you imported, scores shared directly with you, and public shared scores you chose to save."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Filter by ownership and Favorites",
            "detail": "Use the filter tabs across All music, Mine, Shared with me, Saved, Favorites, and Trash, and switch between Grid and List layouts in the toolbar."
          },
          {
            "title": "Group pieces into Folders",
            "detail": "Open the Folders menu in the Repertoire toolbar to create, rename, or delete folders, or filter by a specific folder. Deleting a folder keeps every score inside your Repertoire."
          },
          {
            "title": "Use Favorites and Select mode",
            "detail": "Star pieces for quick access in Favorites, or choose Select to batch-favorite, move scores between folders, remove saved items, or move owned scores to Trash."
          }
        ]
      }
    ],
    "related": [
      "trash-and-restore",
      "sharing-basics",
      "shared-score-access"
    ]
  },
  {
    "slug": "trash-and-restore",
    "category": "Repertoire",
    "title": "What happens when I remove or trash a score?",
    "updated": "Aug 25, 2026",
    "excerpt": "Owned scores move to Trash cleanly, while shared and saved scores leave your list.",
    "keywords": [
      "trash",
      "delete",
      "restore",
      "remove",
      "saved",
      "shared",
      "history"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "When you delete a score you own, it moves to the Trash tab in Repertoire. From Trash you can restore it back to your library or delete it permanently.",
          "Shared scores use Leave and Saved scores use Remove from repertoire instead — they remove the item from your list without touching the owner’s original score or moving it to Trash.",
          "Removing a score does not erase your past Practice history or Progress records. Historical sessions remain visible with their saved title snapshot marked as Removed."
        ]
      }
    ],
    "related": [
      "organize-library",
      "practice-summary"
    ]
  },
  {
    "slug": "sharing-basics",
    "category": "Repertoire",
    "title": "Sharing a score and choosing permissions",
    "updated": "Nov 18, 2026",
    "excerpt": "Invite people by email, or turn on a link with the permissions you choose.",
    "keywords": [
      "share",
      "permissions",
      "collaborate",
      "email invite",
      "general access",
      "link"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Sharing on a score has two independent layers: named People invitations and General access links."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Open the score’s Share dialog",
            "detail": "From Repertoire or a score’s detail page, open Share to manage People and General access."
          },
          {
            "title": "Invite specific people by email",
            "detail": "Enter an email address and pick a permission level. On Free, sharing supports view-only access; Plus and Pro add collaborative editing permissions. Pending invites remain marked Pending until accepted."
          },
          {
            "title": "Configure General access (optional)",
            "detail": "Turn on a shareable link and choose whether recipients can view, practice, download, or when the link expires. You can change permissions or revoke a link anytime."
          }
        ]
      }
    ],
    "related": [
      "invite-accept",
      "shared-score-access",
      "shared-link-not-working"
    ]
  },
  {
    "slug": "invite-accept",
    "category": "Repertoire",
    "title": "Accepting a score invitation",
    "updated": "Aug 20, 2026",
    "excerpt": "Invitations are tied to an email — sign in with the matching account to accept.",
    "keywords": [
      "invite",
      "invitation",
      "email",
      "accept",
      "decline",
      "switch account"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "An invitation is sent to a specific email address. To accept it, sign in to Yueora using that exact account.",
          "If you open the invite while signed in under another email, Yueora will prompt you to switch accounts before accepting. You can also choose to decline an invitation at any time."
        ]
      }
    ],
    "related": [
      "sharing-basics",
      "shared-link-not-working"
    ]
  },
  {
    "slug": "shared-score-access",
    "category": "Repertoire",
    "title": "Opening a shared link and saving a score",
    "updated": "Dec 2, 2026",
    "excerpt": "Public links let visitors view, and eligible scores can be saved into your Repertoire.",
    "keywords": [
      "shared link",
      "public link",
      "saved badge",
      "save to repertoire",
      "permissions"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "A shared score link opens a view of the score using whatever permissions the owner enabled — viewing, practicing, or downloading.",
          "When signed in, you can choose Save to Repertoire to keep a copy reference under your Saved view in Repertoire. Scores shared directly or saved keep subtle Saved or Shared provenance labels so you always know where a piece came from."
        ]
      }
    ],
    "related": [
      "sharing-basics",
      "organize-library",
      "shared-link-not-working"
    ]
  },
  {
    "slug": "supported-formats",
    "category": "Imports & Recognition",
    "title": "Which file formats are supported?",
    "updated": "Dec 2, 2026",
    "excerpt": "PDF, PNG/JPG images, camera photos, and MusicXML (.musicxml, .xml, .mxl) up to 50 MB.",
    "keywords": [
      "formats",
      "file size",
      "50 mb",
      "pdf",
      "png",
      "jpg",
      "jpeg",
      "musicxml",
      "xml",
      "mxl"
    ],
    "summary": "Yueora accepts PDF (.pdf), PNG and JPG/JPEG image scans (.png, .jpg, .jpeg), live camera photos, and digital MusicXML files (.musicxml, .xml, .mxl) under 50 MB each. MusicXML imports directly into interactive notation, while PDFs and images run optical recognition in Imports.",
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Yueora accepts PDF (.pdf), PNG and JPG/JPEG image scans (.png, .jpg, .jpeg), live camera photos, and digital MusicXML files (.musicxml, .xml, .mxl). Each file must be non-empty and under 50 MB.",
          "Multi-page PDFs split into individual pages automatically, and you can select multiple image files in order before starting an import.",
          "Digital MusicXML imports bypass optical recognition and validate straight into interactive notation. PDF, image, and camera imports go through optical recognition in Imports."
        ]
      }
    ],
    "related": [
      "add-first-score",
      "queue-and-review",
      "import-upload-issues"
    ]
  },
  {
    "slug": "queue-and-review",
    "category": "Imports & Recognition",
    "title": "Understanding Imports and review states",
    "updated": "Nov 18, 2026",
    "excerpt": "Track score processing stages from upload through review and interactive readiness.",
    "keywords": [
      "imports",
      "processing",
      "needs review",
      "completed",
      "failed",
      "states"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Every PDF, image, or camera upload passes through Imports so Yueora can process staves, measure lines, clefs, and notes in the background without blocking your workspace."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Processing",
            "detail": "Optical analysis is running on your uploaded pages. You can navigate away and check Imports later."
          },
          {
            "title": "Needs review",
            "detail": "Recognition finished with specific measures flagged for a quick side-by-side look before the score enters Repertoire."
          },
          {
            "title": "Completed or Failed",
            "detail": "Completed imports are ready in Repertoire. Failed imports include the failure reason and let you replace the source file or retry."
          }
        ]
      },
      {
        "id": "good-to-know",
        "heading": "Good to know",
        "bullets": [
          "Digital MusicXML files skip optical recognition and open directly as playable Repertoire scores."
        ]
      }
    ],
    "related": [
      "review-recognition",
      "recognition-failure",
      "import-upload-issues"
    ]
  },
  {
    "slug": "review-recognition",
    "category": "Imports & Recognition",
    "title": "Reviewing recognition results",
    "updated": "Aug 30, 2026",
    "excerpt": "Compare the original scan beside recognized notation before you practice.",
    "keywords": [
      "review recognition",
      "flagged measures",
      "side by side",
      "confirm"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Review and editing serve different purposes: Review confirms that the overall recognized score matches your original scan before saving it cleanly."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Open Needs review from Imports",
            "detail": "Select Review recognition on an item flagged with potential uncertainties."
          },
          {
            "title": "Inspect flagged spots",
            "detail": "Each listed issue highlights the corresponding measure alongside your original page image."
          },
          {
            "title": "Confirm or jump to Editor",
            "detail": "Confirm when the notation looks good to finalize your score, or open the Editor to correct specific notes."
          }
        ]
      }
    ],
    "related": [
      "queue-and-review",
      "fix-recognition-errors",
      "editor-basics"
    ]
  },
  {
    "slug": "fix-recognition-errors",
    "category": "Imports & Recognition",
    "title": "Fixing recognition errors in the Editor",
    "updated": "Aug 30, 2026",
    "excerpt": "Switch between Score, Original, and Split views and adjust individual notes.",
    "keywords": [
      "fix errors",
      "editor",
      "split view",
      "notes",
      "corrections"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "If recognized measures need manual touch-ups after review, use the built-in Score Editor designed for quick musical corrections."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Switch viewing modes",
            "detail": "Use the top mode switcher in the Editor to view Score only, Original scan, or Split side-by-side."
          },
          {
            "title": "Select and adjust notes",
            "detail": "Pick a note on the canvas and adjust its pitch, duration, stem direction, fingering, ties, slurs, or rests from the inspector."
          },
          {
            "title": "Save your updates",
            "detail": "Use undo and redo freely, then save to keep your corrected notation in Repertoire."
          }
        ]
      }
    ],
    "related": [
      "review-recognition",
      "editor-basics",
      "recognition-failure"
    ]
  },
  {
    "slug": "editor-basics",
    "category": "Imports & Recognition",
    "title": "Editor basics",
    "updated": "Aug 30, 2026",
    "excerpt": "Select, add, and correct notes, articulations, and fingerings on the score canvas.",
    "keywords": [
      "editor",
      "pitch",
      "duration",
      "stem",
      "fingering",
      "ties",
      "slurs",
      "undo"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "The editor opens full-screen with a left tool rail, the score canvas, and an inspector for the currently selected note.",
          "Select any note to adjust pitch, duration, stem orientation, or fingering. You can also insert rests, ties, and slurs and use undo/redo as you refine a passage."
        ]
      }
    ],
    "related": [
      "fix-recognition-errors",
      "review-recognition"
    ]
  },
  {
    "slug": "practice-setup",
    "category": "Practice",
    "title": "Starting and setting up a practice session",
    "updated": "Dec 2, 2026",
    "excerpt": "Choose mode, input source, range, tempo, metronome, and optional recording before you play.",
    "keywords": [
      "practice setup",
      "start session",
      "follow notes",
      "performance mode",
      "tempo",
      "metronome",
      "count-in"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Before music begins, Practice Setup gathers technical choices — mode, input readiness, tempo, range, and recording — so pressing Start keeps your session distraction-free."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Launch Setup from any playable score",
            "detail": "Select Practice on a score in Repertoire, Recently Practiced, or Score Detail to open Practice Setup."
          },
          {
            "title": "Choose Mode and Audio & Note Input",
            "detail": "Pick Follow notes or Performance mode, then choose Microphone, MIDI, or (in Performance mode) No input. Run the Microphone, MIDI, or Camera readiness checks if your setup uses them."
          },
          {
            "title": "Optional: pick a measure range, tempo, and recording",
            "detail": "Slow playback tempo without changing the score itself, toggle metronome and count-in, and optionally choose Audio or Video recording in Performance mode."
          },
          {
            "title": "Press Start to begin",
            "detail": "Navigate through the score during the session and finish anytime to view your session summary."
          }
        ]
      },
      {
        "id": "good-to-know",
        "heading": "Good to know",
        "bullets": [
          "Session audio and video recording uses your browser’s MediaRecorder API and remains private until you choose Preserve take after finishing."
        ]
      }
    ],
    "related": [
      "practice-input-devices",
      "saving-a-performance",
      "tour-practice"
    ]
  },
  {
    "slug": "practice-input-devices",
    "category": "Practice",
    "title": "How do Microphone and MIDI inputs work?",
    "updated": "Dec 2, 2026",
    "excerpt": "What Yueora checks today for browser Microphone, Camera, and Web MIDI readiness.",
    "keywords": [
      "microphone",
      "midi",
      "camera",
      "audio input",
      "web midi",
      "permissions",
      "follow notes"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "In Practice Setup, Audio and Video recording captures acoustic audio or video cleanly through your browser once you grant microphone and camera access.",
          "Web MIDI detects connected MIDI keyboards in browsers that support the Web MIDI API when you click Detect devices.",
          "Live microphone and MIDI note-by-note score matching is currently still being developed — Performance mode with No input, Microphone recording, or Video recording works without requiring note-matching hardware."
        ]
      }
    ],
    "related": [
      "practice-setup",
      "audio-camera-input-issues",
      "midi-device-issues"
    ]
  },
  {
    "slug": "practice-feedback",
    "category": "Practice",
    "title": "Does Yueora grade my playing during Practice?",
    "updated": "Sep 2, 2026",
    "excerpt": "No scores, percentages, or streak pressure — just calm session awareness.",
    "keywords": [
      "feedback",
      "grading",
      "accuracy",
      "streaks",
      "score"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "No. Yueora intentionally avoids numeric grades, percentage scores, overdue badges, or streak counters.",
          "After finishing a session, the practice summary leads with a brief human reflection along with the duration, tempo, and measure range you chose — plus a local recording preview if you chose to record."
        ]
      }
    ],
    "related": [
      "practice-setup",
      "practice-summary"
    ]
  },
  {
    "slug": "practice-summary",
    "category": "Practice",
    "title": "Practice history, Weekly Rhythm, and Progress & insights",
    "updated": "Dec 2, 2026",
    "excerpt": "How your 7-day rhythm, private session log, and 4-week insights work together.",
    "keywords": [
      "practice summary",
      "practice history",
      "weekly rhythm",
      "progress",
      "insights",
      "4 weeks",
      "28 days"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Completed practice sessions flow quietly into two places depending on whether you want a quick check-in or multi-week reflection."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "7-day overview & Practice history",
            "detail": "Practice displays your last 7 days across four stat cards and Weekly Rhythm, with a Practice history link in the Recently Practiced header showing your chronological log."
          },
          {
            "title": "4-week trends in Progress & insights (Plus & Pro)",
            "detail": "Select Progress & insights from the Weekly Rhythm header to view cumulative time, total sessions, four consecutive 7-day weekly bars covering 28 days, and Pieces you return to."
          }
        ]
      },
      {
        "id": "good-to-know",
        "heading": "Good to know",
        "bullets": [
          "Practice history is always private and contains no audio/video media. Even if you delete a score from Repertoire later, its past sessions remain intact."
        ]
      }
    ],
    "related": [
      "tour-practice",
      "history-vs-performances",
      "practice-suggestions"
    ]
  },
  {
    "slug": "practice-suggestions",
    "category": "Practice",
    "title": "Practice suggestions and notification settings",
    "updated": "Nov 18, 2026",
    "excerpt": "Gentle, pressure-free invitations that respect your cadence and peace of mind.",
    "keywords": [
      "suggestions",
      "notifications",
      "reminders",
      "settings",
      "frequency"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Yueora does not use streak counters, urgency notifications, or punitive reminders. We believe musical practice is a personal sanctuary, not a chore."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Open Notification settings",
            "detail": "Go to Settings → Notifications from your account menu."
          },
          {
            "title": "Pick your preferred cadence",
            "detail": "Set practice suggestions to Off, Occasionally, or Weekly, and choose a comfortable window (Morning, Afternoon, or Evening)."
          }
        ]
      }
    ],
    "related": [
      "tour-practice",
      "practice-setup"
    ]
  },
  {
    "slug": "saving-a-performance",
    "category": "Preserved Takes",
    "title": "Recording and preserving a take",
    "updated": "Nov 7, 2026",
    "excerpt": "Choose to record in Setup, then choose to keep the take from your session summary.",
    "keywords": [
      "preserve take",
      "record",
      "audio",
      "video",
      "save performance",
      "preserved takes"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Recording is a choice you make in Practice Setup, and saving is a second intentional choice afterwards. Finishing a session never uploads a recording automatically."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Enable Audio or Video in Practice Setup",
            "detail": "Select Performance mode and set Recording to Audio or Video, then check microphone/camera readiness."
          },
          {
            "title": "Preserve from your session summary",
            "detail": "After finishing the session, select Preserve take on the practice report to store it privately in Preserved Takes alongside its score link, duration, date, and measure range."
          }
        ]
      },
      {
        "id": "good-to-know",
        "heading": "Good to know",
        "bullets": [
          "If saving fails, an error stays visible on the report so you can retry or download before leaving."
        ]
      }
    ],
    "related": [
      "downloading-a-recording",
      "sharing-a-performance",
      "history-vs-performances"
    ]
  },
  {
    "slug": "downloading-a-recording",
    "category": "Preserved Takes",
    "title": "Downloading an original recording",
    "updated": "Nov 18, 2026",
    "excerpt": "Keep a copy of the original audio or video captured in your session.",
    "keywords": [
      "download",
      "original recording",
      "pro plan",
      "export"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "With Pro, you can download the original audio or video file from any saved item in Preserved Takes. Open the take and select Download to save the original capture directly.",
          "On Free and Plus plans, saved takes can still be replayed and shared inside Yueora, while original recording downloads are unlocked with Pro. Before saving a take, you can also download from the open practice report right after a session."
        ]
      }
    ],
    "related": [
      "saving-a-performance",
      "composite-share-video",
      "plan-limits-upgrades"
    ]
  },
  {
    "slug": "sharing-a-performance",
    "category": "Preserved Takes",
    "title": "Sharing a preserved take",
    "updated": "Nov 7, 2026",
    "excerpt": "Share a recording privately without sharing the underlying score or history.",
    "keywords": [
      "share take",
      "preserved take",
      "private",
      "permissions"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Preserved Takes are private by default and shared independently of your sheet music Repertoire."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Open the take and select Share",
            "detail": "Navigate to the preserved take from Preserved Takes and open its Share panel."
          },
          {
            "title": "Grant access to chosen people",
            "detail": "Add trusted listeners and choose Watch or Watch & Comment permissions. Recipients cannot view your score, other takes, or practice log."
          }
        ]
      }
    ],
    "related": [
      "managing-performance-access",
      "sharing-basics",
      "performance-comments"
    ]
  },
  {
    "slug": "managing-performance-access",
    "category": "Preserved Takes",
    "title": "Managing or revoking access to a shared take",
    "updated": "Nov 7, 2026",
    "excerpt": "Review who can watch, toggle commenting, or switch a take back to Private.",
    "keywords": [
      "revoke",
      "private",
      "comments permission",
      "watch permission"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "The sharing panel on any preserved take shows everyone currently granted access. Switching the take back to Private removes everyone immediately.",
          "Watching and commenting are separate grants, so you can allow listening without comments or disable comments for everyone while keeping existing comments visible."
        ]
      }
    ],
    "related": [
      "sharing-a-performance",
      "performance-comments"
    ]
  },
  {
    "slug": "composite-share-video",
    "category": "Preserved Takes",
    "title": "Making a share video beside the score",
    "updated": "Nov 7, 2026",
    "excerpt": "Render a local video pairing your saved recording with measure-by-measure notation.",
    "keywords": [
      "share video",
      "export video",
      "layout",
      "side by side",
      "overlay"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "From any preserved take, Make share video combines your saved recording with its score right in your browser."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Choose layout and aspect ratio",
            "detail": "Select Make share video, then pick landscape or portrait and side-by-side or overlay layout (for audio takes, the score serves as the visual track)."
          },
          {
            "title": "Build, preview, and download",
            "detail": "Keep the window open while rendering (typically similar in length to the recording), then preview and save the finished file to your device."
          }
        ]
      }
    ],
    "related": [
      "why-share-videos-stay-local",
      "saving-a-performance"
    ]
  },
  {
    "slug": "why-share-videos-stay-local",
    "category": "Preserved Takes",
    "title": "Why share videos stay on your device",
    "updated": "Nov 7, 2026",
    "excerpt": "Rendered share videos are device exports and never count toward Yueora storage.",
    "keywords": [
      "share video",
      "storage quota",
      "local export"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "A share video is generated locally inside your browser purely as an export to download and share outside Yueora.",
          "It is never uploaded to Yueora, does not appear as a second copy in Preserved Takes, and uses zero cloud storage quota."
        ]
      }
    ],
    "related": [
      "composite-share-video",
      "downloading-a-recording"
    ]
  },
  {
    "slug": "performance-comments",
    "category": "Preserved Takes",
    "title": "Comments and replies on a take",
    "updated": "Nov 7, 2026",
    "excerpt": "Keep short conversations attached directly to a specific preserved take.",
    "keywords": [
      "comments",
      "replies",
      "feedback",
      "take discussion"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Comments belong to an individual preserved take rather than your sheet music, and only appear to people granted access to that take.",
          "Authorized participants can write comments, reply in thread, edit their own comments, or delete comments they wrote."
        ]
      }
    ],
    "related": [
      "managing-comments",
      "managing-performance-access"
    ]
  },
  {
    "slug": "managing-comments",
    "category": "Preserved Takes",
    "title": "Managing or disabling comments on a take",
    "updated": "Nov 7, 2026",
    "excerpt": "As take owner, remove comments or turn off new replies anytime.",
    "keywords": [
      "delete comments",
      "disable comments",
      "moderation",
      "owner"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "As owner of a preserved take, you can delete any comment or reply on it, or switch commenting off inside the sharing panel.",
          "Turning commenting off keeps existing discussion readable to permitted viewers while closing new replies until turned back on."
        ]
      }
    ],
    "related": [
      "performance-comments",
      "sharing-a-performance"
    ]
  },
  {
    "slug": "history-vs-performances",
    "category": "Preserved Takes",
    "title": "Practice history vs Preserved Takes",
    "updated": "Nov 7, 2026",
    "excerpt": "Practice history is your private session log; Preserved Takes holds saved recordings.",
    "keywords": [
      "difference",
      "practice history",
      "preserved takes",
      "privacy"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Practice history logs which piece you played, when, and for how long — it stays completely private, holds no audio or video, and is never shareable.",
          "Preserved Takes stores recordings you explicitly chose to keep from Performance sessions so you can replay, download (Pro), generate share videos, or share selectively."
        ]
      }
    ],
    "related": [
      "saving-a-performance",
      "practice-summary"
    ]
  },
  {
    "slug": "account-password-email",
    "category": "Account & Billing",
    "title": "Managing your account email and password",
    "updated": "Nov 11, 2026",
    "excerpt": "Update your display profile, verify email changes, or update your password.",
    "keywords": [
      "account",
      "email",
      "password",
      "profile",
      "google oauth",
      "settings"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Profile identity and login credentials live under Settings → Account and Settings → Security."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Update display name or email",
            "detail": "Open Settings → Account to update your display profile. Changing your email triggers a confirmation link to verify the new address before switching."
          },
          {
            "title": "Change password or Google sign-in",
            "detail": "Visit Settings → Security to set a new password (minimum 8 characters). Accounts connected through Google sign-in manage credentials through Google."
          }
        ]
      }
    ],
    "related": [
      "two-factor-auth",
      "active-sessions"
    ]
  },
  {
    "slug": "two-factor-auth",
    "category": "Account & Billing",
    "title": "Setting up two-factor authentication",
    "updated": "Nov 11, 2026",
    "excerpt": "Protect your music archive with a 6-digit code from an authenticator app.",
    "keywords": [
      "totp",
      "two-factor",
      "2fa",
      "authenticator",
      "security"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Two-factor authentication adds a 6-digit authenticator app verification step when signing in to your account."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Open Security settings",
            "detail": "Navigate to Settings → Security and choose Set up two-factor authentication."
          },
          {
            "title": "Connect your authenticator app",
            "detail": "Scan the QR code or enter the setup key manually in your authenticator app, then verify with the 6-digit code shown."
          }
        ]
      }
    ],
    "related": [
      "account-password-email",
      "active-sessions"
    ]
  },
  {
    "slug": "active-sessions",
    "category": "Account & Billing",
    "title": "Managing active sessions and unfamiliar devices",
    "updated": "Nov 11, 2026",
    "excerpt": "Review signed-in browsers and revoke old sessions in one click.",
    "keywords": [
      "sessions",
      "devices",
      "sign out",
      "security"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "The Active Sessions list in Settings → Security displays the browsers and locations currently signed in to your account."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Check unrecognized devices",
            "detail": "Inspect device names and locations, marking your current session clearly."
          },
          {
            "title": "Sign out specific or all other sessions",
            "detail": "Use Sign out next to any individual device or click Sign out all other sessions to sign out everywhere else immediately."
          }
        ]
      }
    ],
    "related": [
      "account-password-email",
      "two-factor-auth"
    ]
  },
  {
    "slug": "plan-limits-upgrades",
    "category": "Account & Billing",
    "title": "Free, Plus, and Pro plan limits and upgrades",
    "updated": "Nov 11, 2026",
    "excerpt": "Compare score caps, monthly import allowances, storage quotas, and sharing.",
    "keywords": [
      "plans",
      "pricing",
      "free",
      "plus",
      "pro",
      "limits",
      "storage",
      "quota"
    ],
    "summary": "Free includes 5 scores, 10 imports per month, and 500 MB storage. Plus ($3/month or $30/year) expands capacity to 30 scores, 50 monthly imports, 3 GB storage, edit sharing, and Progress & insights; Pro ($6/month or $60/year) offers unlimited scores and imports, 10 GB storage, and recording downloads.",
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Free includes 5 scores, 10 imports per month, 500 MB storage, view-only sharing, and acoustic practice sessions.",
          "Plus ($3/month or $30/year) expands your Repertoire to 30 scores, 50 monthly imports, 3 GB storage, collaborative edit sharing, and Progress & insights.",
          "Pro ($6/month or $60/year) unlocks unlimited scores, unlimited imports, 10 GB storage, collaborative sharing, Progress & insights, and original recording downloads in Preserved Takes."
        ]
      }
    ],
    "related": [
      "change-plan",
      "payment-and-receipts"
    ]
  },
  {
    "slug": "change-plan",
    "category": "Account & Billing",
    "title": "Change your plan",
    "updated": "Nov 8, 2026",
    "excerpt": "Upgrade from pricing, and downgrade, cancel, or resume in Plan & billing.",
    "keywords": [
      "upgrade",
      "downgrade",
      "cancel subscription",
      "resume plan",
      "billing"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Free includes a smaller repertoire and import allowance. Plus expands your repertoire and monthly imports while adding practice insights and collaborative sharing. Pro provides unlimited repertoire and imports with 10 GB storage and recording downloads."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Upgrade to Plus or Pro",
            "detail": "Pick your tier and billing interval on Pricing or in Settings → Plan & billing, review terms in checkout, and confirm to apply your new limits."
          },
          {
            "title": "Downgrade, cancel, or resume",
            "detail": "Manage active subscriptions inside Settings → Plan & billing. Cancelling keeps paid access active through the end of the current paid period, and you can resume anytime before renewal ends."
          }
        ]
      }
    ],
    "related": [
      "plan-limits-upgrades",
      "billing-history"
    ]
  },
  {
    "slug": "payment-and-receipts",
    "category": "Account & Billing",
    "title": "Payment methods and billing receipts",
    "updated": "Nov 11, 2026",
    "excerpt": "Update your card and download itemized subscription receipts.",
    "keywords": [
      "payment",
      "card",
      "receipts",
      "invoices",
      "billing"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Subscription billing details live in Settings → Plan & billing."
        ]
      },
      {
        "id": "steps",
        "heading": "Steps",
        "steps": [
          {
            "title": "Review or update payment method",
            "detail": "Check your current card on file and choose Change payment method when updating card details."
          },
          {
            "title": "Download itemized receipts",
            "detail": "Select View receipt next to any entry in Billing history to inspect or save an invoice record."
          }
        ]
      }
    ],
    "related": [
      "change-plan",
      "billing-history"
    ]
  },
  {
    "slug": "billing-history",
    "category": "Account & Billing",
    "title": "Billing history and invoices",
    "updated": "Nov 8, 2026",
    "excerpt": "Where to review past charges and open itemized receipts.",
    "keywords": [
      "billing history",
      "receipt",
      "invoice",
      "charges"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "Your Billing history table in Settings → Plan & billing records every renewal date, plan tier, charge amount, and invoice number (such as YUE-2026-11).",
          "Select View receipt on any row to view or print an itemized receipt showing your account name, email, and payment method."
        ]
      }
    ],
    "related": [
      "change-plan",
      "payment-and-receipts"
    ]
  },
  {
    "slug": "export-data",
    "category": "Account & Billing",
    "title": "Exporting your data or deleting your account",
    "updated": "Aug 22, 2026",
    "excerpt": "Download an archive of your data, or permanently delete your account.",
    "keywords": [
      "export",
      "privacy",
      "delete account",
      "gdpr",
      "data"
    ],
    "sections": [
      {
        "id": "overview",
        "heading": "Overview",
        "paragraphs": [
          "In Settings → Data & Privacy you can download everything Yueora holds for your account or initiate permanent account deletion."
        ]
      },
      {
        "id": "good-to-know",
        "heading": "Good to know",
        "bullets": [
          "Deleting your account cannot be undone and requires typing a confirmation phrase."
        ]
      }
    ],
    "related": [
      "change-plan"
    ]
  },
  {
    "slug": "recognition-failure",
    "category": "Troubleshooting",
    "title": "Score recognition failed or looks incomplete",
    "updated": "Dec 2, 2026",
    "excerpt": "How to diagnose low contrast, glare, cropped staves, or skewed scan pages.",
    "keywords": [
      "recognition failed",
      "optical recognition",
      "glare",
      "skewed",
      "low contrast",
      "imports"
    ],
    "sections": [
      {
        "id": "problem",
        "heading": "Problem",
        "paragraphs": [
          "A PDF, PNG/JPG scan, or camera photo shows Failed in Imports, or recognized staves and notes appear missing or misaligned."
        ]
      },
      {
        "id": "possible-causes",
        "heading": "Possible causes",
        "bullets": [
          "Low contrast, heavy shadows across the page, or camera glare obscuring staff lines and noteheads.",
          "Skewed perspective or cropped page margins cutting off clefs or measure lines.",
          "Unusually dense handwritten annotations overlapping printed notation."
        ]
      },
      {
        "id": "how-to-fix-it",
        "heading": "How to fix it",
        "steps": [
          {
            "title": "Check the failure reason in Imports",
            "detail": "Open Imports and read the specific status note on the failed item to see which page or scan condition failed."
          },
          {
            "title": "Retake or re-scan under flat, even lighting",
            "detail": "Place the music flat with all four corners inside the camera frame, avoid harsh overhead glare, and re-upload."
          },
          {
            "title": "Prefer a clean PDF or MusicXML when available",
            "detail": "High-resolution multi-page PDFs or digital MusicXML (.musicxml, .xml, .mxl) files avoid optical scan distortion altogether."
          },
          {
            "title": "Touch up small misreads in Editor",
            "detail": "If most of the score recognized cleanly, open Review recognition or the Editor to correct isolated measures."
          }
        ]
      }
    ],
    "related": [
      "supported-formats",
      "queue-and-review",
      "fix-recognition-errors"
    ]
  },
  {
    "slug": "import-upload-issues",
    "category": "Troubleshooting",
    "title": "File won’t upload or import is blocked",
    "updated": "Dec 2, 2026",
    "excerpt": "Resolve unsupported formats, 50 MB file size caps, empty files, or monthly plan quotas.",
    "keywords": [
      "upload error",
      "50 mb",
      "quota",
      "import limit",
      "unsupported format",
      "duplicate file"
    ],
    "sections": [
      {
        "id": "problem",
        "heading": "Problem",
        "paragraphs": [
          "Selecting a file in Add score shows a validation error, rejects a duplicate file, or prevents submitting a new import."
        ]
      },
      {
        "id": "possible-causes",
        "heading": "Possible causes",
        "bullets": [
          "File extension or MIME type is outside PDF (.pdf), PNG/JPG (.png, .jpg, .jpeg), or MusicXML (.musicxml, .xml, .mxl).",
          "File size is 0 bytes or exceeds the 50 MB per-file maximum.",
          "The same filename and size was already added to the current batch, or your plan’s monthly import / Repertoire score quota has been reached."
        ]
      },
      {
        "id": "how-to-fix-it",
        "heading": "How to fix it",
        "steps": [
          {
            "title": "Verify format and file size",
            "detail": "Confirm the file ends in .pdf, .png, .jpg/.jpeg, .musicxml, .xml, or .mxl and is non-empty and under 50 MB."
          },
          {
            "title": "Remove duplicate selections",
            "detail": "For image batches, ensure each selected page file is distinct rather than re-adding the same file."
          },
          {
            "title": "Check score & monthly import allowance",
            "detail": "Free accounts hold up to 5 scores and 10 imports/month (Plus: 30 scores / 50 imports/month; Pro: unlimited). Remove unused Trash items or check Settings → Plan & billing."
          }
        ]
      }
    ],
    "related": [
      "supported-formats",
      "add-first-score",
      "plan-limits-upgrades"
    ]
  },
  {
    "slug": "audio-camera-input-issues",
    "category": "Troubleshooting",
    "title": "Microphone or camera isn’t ready in Setup or Add score",
    "updated": "Dec 2, 2026",
    "excerpt": "Fix blocked browser permissions or device conflicts when checking audio and video.",
    "keywords": [
      "microphone",
      "camera",
      "permission denied",
      "audio error",
      "recording",
      "check microphone"
    ],
    "sections": [
      {
        "id": "problem",
        "heading": "Problem",
        "paragraphs": [
          "Practice Setup or Add score camera capture reports that your microphone or camera was blocked, unavailable, or failed to start."
        ]
      },
      {
        "id": "possible-causes",
        "heading": "Possible causes",
        "bullets": [
          "Browser microphone or camera permission was denied or dismissed previously for Yueora.",
          "Another application or browser tab is actively holding exclusive access to your microphone or camera.",
          "Your connection is not in a secure browser context (HTTPS or localhost), where browser media devices are restricted."
        ]
      },
      {
        "id": "how-to-fix-it",
        "heading": "How to fix it",
        "steps": [
          {
            "title": "Re-check browser site permissions",
            "detail": "Open your browser’s address-bar site permissions for Yueora, allow Microphone and/or Camera access, and reload the page."
          },
          {
            "title": "Close conflicting apps and re-test",
            "detail": "Close video calls or DAWs that lock the audio/video interface, then click Check microphone or Start camera again."
          },
          {
            "title": "Use fallback options when needed",
            "detail": "For Practice, Performance mode with No input lets you practice immediately without mic/camera access; for Add score, upload saved PNG/JPG or PDF files instead of live camera capture."
          }
        ]
      },
      {
        "id": "good-to-know",
        "heading": "Good to know",
        "bullets": [
          "Browser microphone checks enable session audio/video capture; live acoustic pitch-following during Follow notes is not yet available in production."
        ]
      }
    ],
    "related": [
      "practice-setup",
      "practice-input-devices",
      "add-first-score"
    ]
  },
  {
    "slug": "midi-device-issues",
    "category": "Troubleshooting",
    "title": "MIDI keyboard is not detected",
    "updated": "Dec 2, 2026",
    "excerpt": "Troubleshoot Web MIDI browser compatibility, cable connections, and device detection.",
    "keywords": [
      "midi",
      "keyboard",
      "web midi",
      "unsupported in this browser",
      "detect devices"
    ],
    "sections": [
      {
        "id": "problem",
        "heading": "Problem",
        "paragraphs": [
          "Practice Setup shows “Not connected” or “Unsupported in this browser” when selecting MIDI input."
        ]
      },
      {
        "id": "possible-causes",
        "heading": "Possible causes",
        "bullets": [
          "The current browser does not support Web MIDI (for example, browsers outside Chromium-based browsers or environments restricting Web MIDI).",
          "The USB or Bluetooth MIDI keyboard was connected after opening the page or another music app holds the port.",
          "Site permission to access MIDI devices was blocked."
        ]
      },
      {
        "id": "how-to-fix-it",
        "heading": "How to fix it",
        "steps": [
          {
            "title": "Use a Web MIDI–capable browser",
            "detail": "If Setup shows “Unsupported in this browser”, open Yueora in a desktop browser with Web MIDI enabled (such as Chrome or Edge)."
          },
          {
            "title": "Connect first, then click Detect devices",
            "detail": "Ensure your keyboard is powered on and connected over USB or paired via OS Bluetooth MIDI, then click Detect devices in Practice Setup."
          },
          {
            "title": "Allow MIDI permission or switch input",
            "detail": "Accept the browser’s MIDI permission prompt if shown, or switch to Performance mode with No input or Microphone to continue practicing."
          }
        ]
      },
      {
        "id": "good-to-know",
        "heading": "Good to know",
        "bullets": [
          "Detect devices checks browser Web MIDI connection availability; real-time MIDI chord matching in Follow notes is still in development."
        ]
      }
    ],
    "related": [
      "practice-input-devices",
      "practice-setup"
    ]
  },
  {
    "slug": "shared-link-not-working",
    "category": "Troubleshooting",
    "title": "Can’t open, practice, or download a shared score",
    "updated": "Dec 2, 2026",
    "excerpt": "Resolve expired links, wrong account invitations, or view-only permission limits.",
    "keywords": [
      "shared link",
      "expired",
      "revoked",
      "permission denied",
      "cannot download",
      "cannot practice",
      "invite"
    ],
    "sections": [
      {
        "id": "problem",
        "heading": "Problem",
        "paragraphs": [
          "Opening a shared score link or invitation shows an error, hides Practice/Download controls, or refuses an invite."
        ]
      },
      {
        "id": "possible-causes",
        "heading": "Possible causes",
        "bullets": [
          "The owner revoked the General access link, set an expiration date that passed, or returned a preserved take to Private.",
          "You are signed in with a different email address than the one invited.",
          "The owner enabled View access without enabling Practice, Edit, or Download."
        ]
      },
      {
        "id": "how-to-fix-it",
        "heading": "How to fix it",
        "steps": [
          {
            "title": "Confirm the active signed-in email",
            "detail": "For email invitations, check Settings → Account to make sure you are signed in with the address where the invite arrived."
          },
          {
            "title": "Check granted permissions",
            "detail": "If Practice, Edit, or Download is unavailable on a shared score, only the score owner can expand permissions in the Share dialog."
          },
          {
            "title": "Ask the owner for an updated link",
            "detail": "If a link reports expired or revoked, ask the owner to issue a fresh General access link or re-invite your email."
          }
        ]
      }
    ],
    "related": [
      "sharing-basics",
      "invite-accept",
      "shared-score-access"
    ]
  }
];

export function getHelpArticle(slug) {
  return helpArticles.find((a) => a.slug === slug);
}

// ---------- Notes generator (editor canvas) ----------
function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}
export function generateNotes(scoreId) {
  let s = hashStr(scoreId || 'score');
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const durations = ['1', '2', '4', '8'];
  const notes = [];
  let id = 0;
  for (let staff = 0; staff < 2; staff++) {
    for (let measure = 0; measure < 4; measure++) {
      let x = 14 + rnd() * 16;
      const measureW = 168;
      while (x < measureW - 16) {
        const step = Math.floor(rnd() * 9);
        const duration = durations[Math.floor(rnd() * 4)];
        notes.push({ id: `n${id++}`, staff, measure, x, step, duration });
        const w = duration === '1' ? 56 : duration === '2' ? 40 : duration === '4' ? 26 : 18;
        x += w + 6 + rnd() * 8;
      }
    }
  }
  return notes;
}