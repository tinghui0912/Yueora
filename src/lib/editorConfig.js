/**
 * Central tool configuration, taxonomy, command palette entries, and keyboard shortcut reference
 * for the Yueora Professional Piano Score Editor prototype (Piano-only).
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
  { id: 'tuplet', label: 'Tuplet', shortLabel: 'Tuplet', shortcut: 'Ctrl+T', glyph: 'tuplet' },
  { id: 'triplet', label: 'Triplet', shortLabel: 'Triplet', shortcut: 'Ctrl+3', glyph: 'triplet' },
  { id: 'quintuplet', label: 'Quintuplet', shortLabel: '5-tuplet', shortcut: 'Ctrl+5', glyph: 'quintuplet' },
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

// Strictly piano-only standard clefs
export const PIANO_CLEF_TOOLS = [
  { id: 'treble', label: 'Treble Clef', glyph: 'clef-treble', description: 'Standard upper-staff G clef' },
  { id: 'bass', label: 'Bass Clef', glyph: 'clef-bass', description: 'Standard lower-staff F clef' },
];

export const KEY_SIGNATURE_TOOLS = [
  { id: 'C / Am', label: 'C Major / A Minor (0)', group: 'natural', glyph: 'key-c', accidentals: 0 },
  { id: 'G / Em (1♯)', label: 'G Major / E Minor (1♯)', group: 'sharp', glyph: 'key-sharp', accidentals: 1 },
  { id: 'D / Bm (2♯)', label: 'D Major / B Minor (2♯)', group: 'sharp', glyph: 'key-sharp', accidentals: 2 },
  { id: 'A / F♯m (3♯)', label: 'A Major / F♯ Minor (3♯)', group: 'sharp', glyph: 'key-sharp', accidentals: 3 },
  { id: 'E / C♯m (4♯)', label: 'E Major / C♯ Minor (4♯)', group: 'sharp', glyph: 'key-sharp', accidentals: 4 },
  { id: 'B / G♯m (5♯)', label: 'B Major / G♯ Minor (5♯)', group: 'sharp', glyph: 'key-sharp', accidentals: 5 },
  { id: 'F / Dm (1♭)', label: 'F Major / D Minor (1♭)', group: 'flat', glyph: 'key-flat', accidentals: -1 },
  { id: 'B♭ / Gm (2♭)', label: 'B♭ Major / G Minor (2♭)', group: 'flat', glyph: 'key-flat', accidentals: -2 },
  { id: 'E♭ / Cm (3♭)', label: 'E♭ Major / C Minor (3♭)', group: 'flat', glyph: 'key-flat', accidentals: -3 },
  { id: 'A♭ / Fm (4♭)', label: 'A♭ Major / F Minor (4♭)', group: 'flat', glyph: 'key-flat', accidentals: -4 },
  { id: 'D♭ / B♭m (5♭)', label: 'D♭ Major / B♭ Minor (5♭)', group: 'flat', glyph: 'key-flat', accidentals: -5 },
  { id: 'custom-key', label: 'Custom Key Signature', group: 'action', glyph: 'key-custom', accidentals: null },
  { id: 'change-key', label: 'Mid-score Key Change', group: 'action', glyph: 'key-change', accidentals: null },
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
];

export const BARLINE_TOOLS = [
  { id: 'single', label: 'Single Barline', glyph: 'bar-single' },
  { id: 'double', label: 'Double Barline', glyph: 'bar-double' },
  { id: 'final', label: 'Final Barline', glyph: 'bar-final' },
  { id: 'dashed', label: 'Dashed Barline', glyph: 'bar-dashed' },
];

export const REPEAT_TOOLS = [
  { id: 'repeat-start', label: 'Start Repeat', glyph: 'bar-repeat-start' },
  { id: 'repeat-end', label: 'End Repeat', glyph: 'bar-repeat-end' },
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
  { id: 'bpm', label: 'Initial BPM / Metronome', glyph: 'tempo-bpm', isInitial: true },
  { id: 'Largo', label: 'Largo', glyph: 'tempo-text' },
  { id: 'Adagio', label: 'Adagio', glyph: 'tempo-text' },
  { id: 'Andante', label: 'Andante', glyph: 'tempo-text' },
  { id: 'Moderato', label: 'Moderato', glyph: 'tempo-text' },
  { id: 'Allegro', label: 'Allegro', glyph: 'tempo-text' },
  { id: 'Presto', label: 'Presto', glyph: 'tempo-text' },
  { id: 'rit.', label: 'Ritardando', glyph: 'tempo-gradual' },
  { id: 'accel.', label: 'Accelerando', glyph: 'tempo-gradual' },
  { id: 'a tempo', label: 'A Tempo', glyph: 'tempo-reset' },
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

export const FINGERING_NUMBERS = ['1', '2', '3', '4', '5'];

export const PIANO_TECHNIQUE_TOOLS = [
  { id: 'ped-start', label: 'Pedal Start (Ped.)', shortLabel: 'Ped.', kind: 'pedal', glyph: 'ped-start' },
  { id: 'ped-stop', label: 'Pedal Release (*)', shortLabel: '*', kind: 'pedal', glyph: 'ped-stop' },
  { id: 'una-corda', label: 'Una corda', shortLabel: 'una corda', kind: 'pedal', glyph: 'ped-una' },
  { id: 'tre-corde', label: 'Tre corde', shortLabel: 'tre corde', kind: 'pedal', glyph: 'ped-tre' },
  { id: '8va', label: '8va', shortLabel: '8va', kind: 'ottava', glyph: 'ottava-8va' },
  { id: '8vb', label: '8vb', shortLabel: '8vb', kind: 'ottava', glyph: 'ottava-8vb' },
  { id: '15ma', label: '15ma', shortLabel: '15ma', kind: 'ottava', glyph: 'ottava-15ma' },
  { id: '15mb', label: '15mb', shortLabel: '15mb', kind: 'ottava', glyph: 'ottava-15mb' },
  { id: 'loco', label: 'Loco', shortLabel: 'loco', kind: 'ottava', glyph: 'ottava-loco' },
];

export const TEXT_LYRIC_TOOLS = [
  { id: 'lyrics', label: 'Lyrics', glyph: 'txt-lyrics' },
  { id: 'chord-symbol', label: 'Chord Symbols', glyph: 'txt-chord' },
  { id: 'rehearsal', label: 'Rehearsal Marks', glyph: 'txt-rehearsal' },
  { id: 'expression', label: 'Expression Text', glyph: 'txt-expression' },
  { id: 'staff-text', label: 'Staff Text', glyph: 'txt-staff' },
  { id: 'system-text', label: 'System Text', glyph: 'txt-system' },
  { id: 'roman', label: 'Roman Numerals', glyph: 'txt-roman' },
  { id: 'rh', label: 'R.H. Indication', glyph: 'txt-rh' },
  { id: 'lh', label: 'L.H. Indication', glyph: 'txt-lh' },
];

// Seven clean Piano Toolbox categories (no UI numbering)
export const TOOLBOX_CATEGORIES = [
  { id: 'metadata', label: 'Score & Metadata' },
  { id: 'staves-clefs', label: 'Piano Staves & Clefs' },
  { id: 'key-time', label: 'Key & Time' },
  { id: 'measures', label: 'Measures & Barlines' },
  { id: 'dynamics-tempo', label: 'Dynamics & Tempo' },
  { id: 'articulations-ornaments', label: 'Articulations & Ornaments' },
  { id: 'piano-text', label: 'Piano Techniques & Text' },
];

export const EDITOR_COMMANDS = [
  { id: 'cmd-add-measure', label: 'Add Measure', category: 'Measures & Barlines', shortcut: 'Ctrl+B', description: 'Insert an empty piano measure after the active measure.' },
  { id: 'cmd-change-clef', label: 'Change Clef', category: 'Piano Staves & Clefs', shortcut: '', description: 'Toggle Treble or Bass clef on the selected piano staff.' },
  { id: 'cmd-key-sig', label: 'Change Key Signature', category: 'Key & Time', shortcut: '', description: 'Update the score key signature.' },
  { id: 'cmd-time-sig', label: 'Change Time Signature', category: 'Key & Time', shortcut: '', description: 'Change meter such as 3/4, 4/4, or 6/8.' },
  { id: 'cmd-add-tempo', label: 'Add Tempo', category: 'Dynamics & Tempo', shortcut: '', description: 'Attach a mid-score tempo marking to the active measure.' },
  { id: 'cmd-add-staccato', label: 'Add Staccato', category: 'Articulations & Ornaments', shortcut: '', description: 'Toggle staccato articulation on selected note(s).' },
  { id: 'cmd-add-pedal', label: 'Add Pedal Mark', category: 'Piano Techniques & Text', shortcut: '', description: 'Place a sustain pedal start (Ped.) marking under the active measure.' },
  { id: 'cmd-release-pedal', label: 'Add Pedal Release', category: 'Piano Techniques & Text', shortcut: '', description: 'Place a pedal release asterisk (*) under the active measure.' },
  { id: 'cmd-add-ottava', label: 'Add 8va / 8vb', category: 'Piano Techniques & Text', shortcut: '', description: 'Apply an 8va / 8vb octave bracket on the active measure.' },
  { id: 'cmd-add-fingering', label: 'Add Fingering', category: 'Piano Techniques & Text', shortcut: '', description: 'Attach a piano finger number (1–5) to selected note(s).' },
  { id: 'cmd-change-voice', label: 'Change Voice', category: 'Note Input', shortcut: '', description: 'Cycle between Voice 1 and Voice 4 layers.' },
  { id: 'cmd-add-repeat', label: 'Add Repeat', category: 'Measures & Barlines', shortcut: '', description: 'Place an end repeat barline on the active measure.' },
  { id: 'cmd-score-info', label: 'Score Information', category: 'Score & Metadata', shortcut: '', description: 'Edit Title, Subtitle, Composer, Lyricist, and initial score settings.' },
  { id: 'cmd-fit-page', label: 'Fit Page', category: 'View', shortcut: '', description: 'Switch to Page View and fit the page within the canvas.' },
  { id: 'cmd-toggle-margins', label: 'Toggle Margins', category: 'View', shortcut: '', description: 'Show or hide archival page margin guides in Page View.' },
];

// Only expose shortcuts that are actively wired on desktop
export const EDITOR_SHORTCUT_GROUPS = [
  {
    group: 'Note Input',
    items: [
      { keys: 'Esc', action: 'Select & Edit mode' },
      { keys: 'N', action: 'Note Input mode' },
      { keys: '0', action: 'Rest Input mode' },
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
    ],
  },
  {
    group: 'Undo / Redo',
    items: [
      { keys: 'Ctrl+Z', action: 'Undo last edit' },
      { keys: 'Ctrl+Y', action: 'Redo undone edit' },
    ],
  },
  {
    group: 'Editing & Navigation',
    items: [
      { keys: 'Ctrl+K', action: 'Open Command Palette' },
      { keys: 'Del / Backspace', action: 'Delete selected element or measure' },
      { keys: 'Space', action: 'Play / Pause simulated playback cursor' },
    ],
  },
];
