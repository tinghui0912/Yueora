/**
 * Central tool configuration, taxonomy, command palette entries, and keyboard shortcut reference
 * for the Yueora Professional Score Editor prototype.
 */

export const NOTE_DURATIONS = [
  { id: '1', label: 'Whole Note', shortLabel: 'Whole', shortcut: '7', glyph: 'note-whole' },
  { id: '2', label: 'Half Note', shortLabel: 'Half', shortcut: '6', glyph: 'note-half' },
  { id: '4', label: 'Quarter Note', shortLabel: 'Quarter', shortcut: '5', glyph: 'note-quarter' },
  { id: '8', label: 'Eighth Note', shortLabel: 'Eighth', shortcut: '4', glyph: 'note-eighth' },
  { id: '16', label: 'Sixteenth Note', shortLabel: '16th', shortcut: '3', glyph: 'note-sixteenth' },
  { id: '32', label: 'Thirty-second Note', shortLabel: '32nd', shortcut: '2', glyph: 'note-thirtysecond' },
];

export const REST_DURATIONS = [
  { id: '1', label: 'Whole Rest', shortLabel: 'Whole', shortcut: '7', glyph: 'rest-whole' },
  { id: '2', label: 'Half Rest', shortLabel: 'Half', shortcut: '6', glyph: 'rest-half' },
  { id: '4', label: 'Quarter Rest', shortLabel: 'Quarter', shortcut: '5', glyph: 'rest-quarter' },
  { id: '8', label: 'Eighth Rest', shortLabel: 'Eighth', shortcut: '4', glyph: 'rest-eighth' },
  { id: '16', label: 'Sixteenth Rest', shortLabel: '16th', shortcut: '3', glyph: 'rest-sixteenth' },
  { id: '32', label: 'Thirty-second Rest', shortLabel: '32nd', shortcut: '2', glyph: 'rest-thirtysecond' },
];

export const RHYTHM_MODIFIERS = [
  { id: 'dot1', label: 'Single Dotted', shortLabel: 'Dot', shortcut: '.', glyph: 'dot-single' },
  { id: 'dot2', label: 'Double Dotted', shortLabel: '2x Dot', shortcut: 'Shift+.', glyph: 'dot-double' },
  { id: 'tuplet', label: 'Tuplets', shortLabel: 'Tuplet', shortcut: 'Ctrl+T', glyph: 'tuplet' },
  { id: 'triplet', label: 'Triplets', shortLabel: 'Triplet', shortcut: 'Ctrl+3', glyph: 'triplet' },
  { id: 'quintuplet', label: 'Quintuplets', shortLabel: '5-tuplet', shortcut: 'Ctrl+5', glyph: 'quintuplet' },
];

export const ACCIDENTALS = [
  { id: 'sharp', label: 'Sharp', symbol: '♯', shortcut: '+', glyph: 'acc-sharp' },
  { id: 'flat', label: 'Flat', symbol: '♭', shortcut: '-', glyph: 'acc-flat' },
  { id: 'natural', label: 'Natural', symbol: '♮', shortcut: '=', glyph: 'acc-natural' },
  { id: 'double-sharp', label: 'Double Sharp', symbol: '𝄪', shortcut: 'Shift++', glyph: 'acc-double-sharp' },
  { id: 'double-flat', label: 'Double Flat', symbol: '𝄫', shortcut: 'Shift+-', glyph: 'acc-double-flat' },
];

export const ADDITIONAL_NOTE_TOOLS = [
  { id: 'chord', label: 'Chord', shortcut: 'Shift+C', glyph: 'chord' },
  { id: 'grace', label: 'Grace Note', shortcut: '/', glyph: 'grace' },
  { id: 'tie', label: 'Tie', shortcut: 'T', glyph: 'tie' },
  { id: 'slur', label: 'Slur', shortcut: 'S', glyph: 'slur' },
  { id: 'beam', label: 'Beam', shortcut: 'B', glyph: 'beam' },
];

export const VOICE_OPTIONS = [
  { id: 1, label: 'Voice 1', shortLabel: 'V1', shortcut: 'Ctrl+Alt+1' },
  { id: 2, label: 'Voice 2', shortLabel: 'V2', shortcut: 'Ctrl+Alt+2' },
  { id: 3, label: 'Voice 3', shortLabel: 'V3', shortcut: 'Ctrl+Alt+3' },
  { id: 4, label: 'Voice 4', shortLabel: 'V4', shortcut: 'Ctrl+Alt+4' },
];

export const CLEF_TOOLS = [
  { id: 'treble', label: 'Treble Clef', glyph: 'clef-treble', description: 'G clef on 2nd line' },
  { id: 'bass', label: 'Bass Clef', glyph: 'clef-bass', description: 'F clef on 4th line' },
  { id: 'alto', label: 'Alto Clef', glyph: 'clef-alto', description: 'C clef on 3rd line' },
  { id: 'tenor', label: 'Tenor Clef', glyph: 'clef-tenor', description: 'C clef on 4th line' },
  { id: 'percussion', label: 'Percussion Clef', glyph: 'clef-percussion', description: 'Unpitched staff clef' },
  { id: 'treble-8va', label: 'Octave Treble Clef', glyph: 'clef-treble-8va', description: 'Treble 8va alta / bassa' },
  { id: 'bass-8vb', label: 'Octave Bass Clef', glyph: 'clef-bass-8vb', description: 'Bass 8vb bassa' },
];

export const CLEF_APPLY_TARGETS = [
  { id: 'measure', label: 'From selected measure' },
  { id: 'system', label: 'Current system' },
  { id: 'staff', label: 'Entire staff' },
];

export const KEY_SIGNATURE_TOOLS = [
  { id: 'C / Am', label: 'C Major / A Minor', glyph: 'key-c', accidentals: 0 },
  { id: 'G / Em (1♯)', label: 'Sharp Keys', glyph: 'key-sharp', accidentals: 1 },
  { id: 'F / Dm (1♭)', label: 'Flat Keys', glyph: 'key-flat', accidentals: -1 },
  { id: 'D / Bm (2♯)', label: '2 Sharps (D / Bm)', glyph: 'key-sharp', accidentals: 2 },
  { id: 'B♭ / Gm (2♭)', label: '2 Flats (B♭ / Gm)', glyph: 'key-flat', accidentals: -2 },
  { id: 'custom-key', label: 'Custom Key Signature', glyph: 'key-custom', accidentals: null },
  { id: 'change-key', label: 'Change Key Signature', glyph: 'key-change', accidentals: null },
];

export const TIME_SIGNATURE_TOOLS = [
  { id: '2/4', label: '2/4', glyph: 'time-2-4' },
  { id: '3/4', label: '3/4', glyph: 'time-3-4' },
  { id: '4/4', label: '4/4', glyph: 'time-4-4' },
  { id: '5/4', label: '5/4', glyph: 'time-5-4' },
  { id: '6/8', label: '6/8', glyph: 'time-6-8' },
  { id: '7/8', label: '7/8', glyph: 'time-7-8' },
  { id: '9/8', label: '9/8', glyph: 'time-9-8' },
  { id: '12/8', label: '12/8', glyph: 'time-12-8' },
  { id: 'C', label: 'Common Time', glyph: 'time-common' },
  { id: '¢', label: 'Cut Time', glyph: 'time-cut' },
  { id: 'custom-time', label: 'Custom Time Signature', glyph: 'time-custom' },
];

export const MEASURE_ACTION_TOOLS = [
  { id: 'add-before', label: 'Add Measure Before', glyph: 'measure-before' },
  { id: 'add-after', label: 'Add Measure After', glyph: 'measure-after' },
  { id: 'insert-multiple', label: 'Insert Multiple Measures', glyph: 'measure-multi' },
  { id: 'duplicate', label: 'Duplicate Measure', glyph: 'measure-duplicate' },
  { id: 'clear', label: 'Clear Measure', glyph: 'measure-clear' },
  { id: 'delete', label: 'Delete Measure', glyph: 'measure-delete' },
  { id: 'measure-properties', label: 'Measure Properties', glyph: 'measure-props' },
];

export const BARLINE_TOOLS = [
  { id: 'single', label: 'Single Barline', glyph: 'bar-single' },
  { id: 'double', label: 'Double Barline', glyph: 'bar-double' },
  { id: 'final', label: 'Final Barline', glyph: 'bar-final' },
  { id: 'repeat-start', label: 'Start Repeat', glyph: 'bar-repeat-start' },
  { id: 'repeat-end', label: 'End Repeat', glyph: 'bar-repeat-end' },
  { id: 'dashed', label: 'Dashed Barline', glyph: 'bar-dashed' },
];

export const REPEAT_TOOLS = [
  { id: 'repeat-start', label: 'Start Repeat', glyph: 'bar-repeat-start' },
  { id: 'repeat-end', label: 'End Repeat', glyph: 'bar-repeat-end' },
  { id: 'repeat-both', label: 'Repeat Both Directions', glyph: 'repeat-both' },
  { id: 'volta-1', label: 'First Ending', glyph: 'volta-1' },
  { id: 'volta-2', label: 'Second Ending', glyph: 'volta-2' },
  { id: 'segno', label: 'Segno', glyph: 'segno' },
  { id: 'coda', label: 'Coda', glyph: 'coda' },
  { id: 'dc', label: 'D.C.', glyph: 'text-dc' },
  { id: 'ds', label: 'D.S.', glyph: 'text-ds' },
  { id: 'fine', label: 'Fine', glyph: 'text-fine' },
];

export const DYNAMICS_TOOLS = [
  { id: 'ppp', label: 'ppp', glyph: 'dyn-ppp' },
  { id: 'pp', label: 'pp', glyph: 'dyn-pp' },
  { id: 'p', label: 'p', glyph: 'dyn-p' },
  { id: 'mp', label: 'mp', glyph: 'dyn-mp' },
  { id: 'mf', label: 'mf', glyph: 'dyn-mf' },
  { id: 'f', label: 'f', glyph: 'dyn-f' },
  { id: 'ff', label: 'ff', glyph: 'dyn-ff' },
  { id: 'fff', label: 'fff', glyph: 'dyn-fff' },
  { id: 'cresc', label: 'Crescendo', glyph: 'dyn-cresc' },
  { id: 'dim', label: 'Diminuendo', glyph: 'dyn-dim' },
  { id: 'hairpin', label: 'Hairpin', glyph: 'dyn-hairpin' },
];

export const TEMPO_TOOLS = [
  { id: 'bpm', label: 'BPM', glyph: 'tempo-bpm', bpm: 72 },
  { id: 'metronome', label: 'Metronome Mark', glyph: 'tempo-metronome', bpm: 72 },
  { id: 'Largo', label: 'Largo', glyph: 'tempo-text', bpm: 46 },
  { id: 'Adagio', label: 'Adagio', glyph: 'tempo-text', bpm: 58 },
  { id: 'Andante', label: 'Andante', glyph: 'tempo-text', bpm: 72 },
  { id: 'Moderato', label: 'Moderato', glyph: 'tempo-text', bpm: 96 },
  { id: 'Allegro', label: 'Allegro', glyph: 'tempo-text', bpm: 126 },
  { id: 'Presto', label: 'Presto', glyph: 'tempo-text', bpm: 168 },
  { id: 'rit.', label: 'Ritardando', glyph: 'tempo-gradual', bpm: null },
  { id: 'accel.', label: 'Accelerando', glyph: 'tempo-gradual', bpm: null },
  { id: 'a tempo', label: 'A Tempo', glyph: 'tempo-reset', bpm: null },
];

export const ARTICULATION_TOOLS = [
  { id: 'staccato', label: 'Staccato', glyph: 'art-staccato' },
  { id: 'staccatissimo', label: 'Staccatissimo', glyph: 'art-staccatissimo' },
  { id: 'tenuto', label: 'Tenuto', glyph: 'art-tenuto' },
  { id: 'accent', label: 'Accent', glyph: 'art-accent' },
  { id: 'marcato', label: 'Marcato', glyph: 'art-marcato' },
  { id: 'fermata', label: 'Fermata', glyph: 'art-fermata' },
];

export const ORNAMENT_TOOLS = [
  { id: 'trill', label: 'Trill', glyph: 'orn-trill' },
  { id: 'mordent', label: 'Mordent', glyph: 'orn-mordent' },
  { id: 'turn', label: 'Turn', glyph: 'orn-turn' },
  { id: 'grace', label: 'Grace Notes', glyph: 'grace' },
  { id: 'arpeggio', label: 'Arpeggio', glyph: 'orn-arpeggio' },
  { id: 'glissando', label: 'Glissando', glyph: 'orn-glissando' },
  { id: 'tremolo', label: 'Tremolo', glyph: 'orn-tremolo' },
];

export const TEXT_LYRIC_TOOLS = [
  { id: 'lyrics', label: 'Lyrics', glyph: 'txt-lyrics' },
  { id: 'chord-symbol', label: 'Chord Symbols', glyph: 'txt-chord' },
  { id: 'rehearsal', label: 'Rehearsal Marks', glyph: 'txt-rehearsal' },
  { id: 'expression', label: 'Expression Text', glyph: 'txt-expression' },
  { id: 'staff-text', label: 'Staff Text', glyph: 'txt-staff' },
  { id: 'system-text', label: 'System Text', glyph: 'txt-system' },
  { id: 'fingering', label: 'Fingering', glyph: 'txt-fingering' },
  { id: 'roman', label: 'Roman Numerals', glyph: 'txt-roman' },
];

export const INSTRUMENT_CATALOG = [
  { id: 'piano', name: 'Piano', family: 'Keyboard', defaultStaves: ['treble', 'bass'], transposition: 'Concert pitch' },
  { id: 'violin', name: 'Violin', family: 'Strings', defaultStaves: ['treble'], transposition: 'Concert pitch' },
  { id: 'viola', name: 'Viola', family: 'Strings', defaultStaves: ['alto'], transposition: 'Concert pitch' },
  { id: 'cello', name: 'Cello', family: 'Strings', defaultStaves: ['bass'], transposition: 'Concert pitch' },
  { id: 'flute', name: 'Flute', family: 'Woodwinds', defaultStaves: ['treble'], transposition: 'Concert pitch' },
  { id: 'clarinet', name: 'Clarinet in B♭', family: 'Woodwinds', defaultStaves: ['treble'], transposition: 'B♭ (+M2)' },
  { id: 'trumpet', name: 'Trumpet in B♭', family: 'Brass', defaultStaves: ['treble'], transposition: 'B♭ (+M2)' },
  { id: 'voice', name: 'Voice', family: 'Vocal', defaultStaves: ['treble'], transposition: 'Concert pitch' },
  { id: 'percussion', name: 'Percussion', family: 'Percussion', defaultStaves: ['percussion'], transposition: 'Unpitched' },
];

export const TOOLBOX_CATEGORIES = [
  { id: 'metadata', label: 'Score & Metadata' },
  { id: 'instruments', label: 'Instruments & Staves' },
  { id: 'clefs', label: 'Clefs' },
  { id: 'key-meter', label: 'Key & Meter' },
  { id: 'measures', label: 'Measures & Barlines' },
  { id: 'repeats', label: 'Repeats' },
  { id: 'dynamics-tempo', label: 'Dynamics & Tempo' },
  { id: 'articulations-text', label: 'Articulations, Ornaments & Text' },
];

export const EDITOR_COMMANDS = [
  { id: 'cmd-add-measure', label: 'Add Measure', category: 'Measures & Barlines', shortcut: 'Ctrl+B', description: 'Insert an empty measure after the current selection.' },
  { id: 'cmd-change-clef', label: 'Change Clef', category: 'Clefs', shortcut: 'K', description: 'Switch or insert a Treble, Bass, Alto, or Tenor clef.' },
  { id: 'cmd-key-sig', label: 'Insert Key Signature', category: 'Key & Meter', shortcut: 'Shift+K', description: 'Update the score or local key signature.' },
  { id: 'cmd-time-sig', label: 'Change Time Signature', category: 'Key & Meter', shortcut: 'Shift+M', description: 'Change meter such as 3/4, 4/4, or 6/8.' },
  { id: 'cmd-add-tempo', label: 'Add Tempo', category: 'Dynamics & Tempo', shortcut: 'Alt+T', description: 'Attach a mid-score tempo expression or metronome mark.' },
  { id: 'cmd-add-staccato', label: 'Add Staccato', category: 'Articulations', shortcut: 'Shift+S', description: 'Apply or toggle staccato articulation on the active note.' },
  { id: 'cmd-change-voice', label: 'Change Voice', category: 'Voices', shortcut: 'Ctrl+Alt+1–4', description: 'Cycle between Voice 1 and Voice 4 for contrapuntal layers.' },
  { id: 'cmd-add-repeat', label: 'Add Repeat', category: 'Repeats', shortcut: 'R', description: 'Place a start/end repeat barline or navigation mark.' },
  { id: 'cmd-score-info', label: 'Score Information', category: 'Score & Metadata', shortcut: 'Ctrl+I', description: 'Edit Title, Subtitle, Composer, Lyricist, and initial defaults.' },
  { id: 'cmd-add-instrument', label: 'Add Instrument', category: 'Instruments & Staves', shortcut: 'I', description: 'Open the Instrument Picker to add a part or staff.' },
  { id: 'cmd-fit-page', label: 'Zoom Fit Page', category: 'View', shortcut: 'Ctrl+0', description: 'Fit the full score page inside the workspace viewport.' },
  { id: 'cmd-toggle-margins', label: 'Show / Hide Page Margins', category: 'View', shortcut: 'Ctrl+M', description: 'Toggle archival layout margin guides on the score page.' },
];

export const EDITOR_SHORTCUT_GROUPS = [
  {
    group: 'Note Input',
    items: [
      { keys: 'N', action: 'Toggle Note Input mode' },
      { keys: '0', action: 'Toggle Rest Input mode' },
      { keys: 'C', action: 'Chord stack mode' },
      { keys: 'T / S', action: 'Tie / Slur selected notes' },
    ],
  },
  {
    group: 'Duration Selection',
    items: [
      { keys: '7', action: 'Whole note / rest' },
      { keys: '6', action: 'Half note / rest' },
      { keys: '5', action: 'Quarter note / rest' },
      { keys: '4', action: 'Eighth note / rest' },
      { keys: '3 / 2', action: '16th / 32nd note / rest' },
      { keys: '. / Shift+.', action: 'Single / Double dotted' },
    ],
  },
  {
    group: 'Undo / Redo',
    items: [
      { keys: 'Ctrl+Z', action: 'Undo last prototype edit' },
      { keys: 'Ctrl+Y', action: 'Redo undone edit' },
    ],
  },
  {
    group: 'Copy / Paste',
    items: [
      { keys: 'Ctrl+C', action: 'Copy selected notes' },
      { keys: 'Ctrl+V', action: 'Paste copied notes' },
    ],
  },
  {
    group: 'Delete',
    items: [
      { keys: 'Del / Backspace', action: 'Delete selected note or rest' },
      { keys: 'Ctrl+Del', action: 'Delete selected measure (with confirmation)' },
    ],
  },
  {
    group: 'Voice Selection',
    items: [
      { keys: 'Ctrl+Alt+1..4', action: 'Switch active layer Voice 1–4' },
    ],
  },
  {
    group: 'Zoom',
    items: [
      { keys: 'Ctrl++ / Ctrl+-', action: 'Zoom In / Zoom Out' },
      { keys: 'Ctrl+0', action: 'Fit Page / Reset zoom' },
    ],
  },
  {
    group: 'Playback',
    items: [
      { keys: 'Space', action: 'Play / Pause simulated cursor' },
      { keys: '← / →', action: 'Previous / Next measure' },
    ],
  },
];
