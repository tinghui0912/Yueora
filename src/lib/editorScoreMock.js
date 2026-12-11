/**
 * Prototype score document builder for Yueora Professional Score Editor.
 * Defaults to an engraved 2-system (8-measure) Piano Grand Staff arrangement of
 * "Interstellar Main Theme", while adapting cleanly to any score route.
 */

const PITCH_NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

export function stepToPitchName(step = 4) {
  const normalized = ((step % 7) + 7) % 7;
  return PITCH_NAMES[normalized];
}

function buildInterstellarMockMeasures() {
  return [
    {
      index: 0,
      number: 1,
      timeSignature: '3/4',
      barline: 'single',
      repeat: null,
      widthWeight: 1,
      dynamic: 'p',
      tempoMark: null,
      rehearsalMark: null,
      chordSymbol: 'Am',
    },
    {
      index: 1,
      number: 2,
      timeSignature: null,
      barline: 'single',
      repeat: null,
      widthWeight: 1,
      dynamic: null,
      tempoMark: null,
      rehearsalMark: null,
      chordSymbol: 'Fmaj7',
    },
    {
      index: 2,
      number: 3,
      timeSignature: null,
      barline: 'single',
      repeat: null,
      widthWeight: 1,
      dynamic: 'mp',
      tempoMark: null,
      rehearsalMark: null,
      chordSymbol: 'C/G',
    },
    {
      index: 3,
      number: 4,
      timeSignature: null,
      barline: 'single',
      repeat: null,
      widthWeight: 1,
      dynamic: 'cresc.',
      tempoMark: null,
      rehearsalMark: null,
      chordSymbol: 'Em',
    },
    {
      index: 4,
      number: 5,
      timeSignature: null,
      barline: 'single',
      repeat: null,
      widthWeight: 1,
      dynamic: 'mf',
      tempoMark: 'poco rubato',
      rehearsalMark: 'A',
      chordSymbol: 'Am9',
    },
    {
      index: 5,
      number: 6,
      timeSignature: null,
      barline: 'single',
      repeat: null,
      widthWeight: 1,
      dynamic: null,
      tempoMark: null,
      rehearsalMark: null,
      chordSymbol: 'F',
    },
    {
      index: 6,
      number: 7,
      timeSignature: null,
      barline: 'single',
      repeat: null,
      widthWeight: 1,
      dynamic: 'dim.',
      tempoMark: 'rit.',
      rehearsalMark: null,
      chordSymbol: 'G6',
    },
    {
      index: 7,
      number: 8,
      timeSignature: null,
      barline: 'final',
      repeat: null,
      widthWeight: 1,
      dynamic: 'p',
      tempoMark: 'a tempo',
      rehearsalMark: null,
      chordSymbol: 'Am',
    },
  ];
}

function buildInterstellarMockNotes() {
  return [
    // Measure 1 (System 1) — Treble & Bass ostinato
    { id: 'in-1', staff: 0, measure: 0, x: 24, step: 4, octave: 5, duration: '8', voice: 1, type: 'note', finger: '2', articulation: 'tenuto', stem: 'up', beam: 'start', slurTo: 'in-4', lyric: 'Stay' },
    { id: 'in-2', staff: 0, measure: 0, x: 52, step: 5, octave: 5, duration: '8', voice: 1, type: 'note', finger: '3', stem: 'up', beam: 'continue' },
    { id: 'in-3', staff: 0, measure: 0, x: 80, step: 4, octave: 5, duration: '8', voice: 1, type: 'note', finger: '2', stem: 'up', beam: 'continue' },
    { id: 'in-4', staff: 0, measure: 0, x: 108, step: 5, octave: 5, duration: '8', voice: 1, type: 'note', finger: '3', stem: 'up', beam: 'end' },
    { id: 'in-5', staff: 0, measure: 0, x: 136, step: 6, octave: 5, duration: '4', voice: 1, type: 'note', finger: '4', stem: 'up', articulation: 'accent' },
    { id: 'in-6', staff: 1, measure: 0, x: 26, step: 1, octave: 3, duration: '2', dotted: true, voice: 2, type: 'note', finger: '5', stem: 'down', tieTo: 'in-11' },

    // Measure 2
    { id: 'in-7', staff: 0, measure: 1, x: 24, step: 4, octave: 5, duration: '8', voice: 1, type: 'note', finger: '1', stem: 'up', beam: 'start' },
    { id: 'in-8', staff: 0, measure: 1, x: 54, step: 5, octave: 5, duration: '8', voice: 1, type: 'note', finger: '2', stem: 'up', beam: 'end' },
    { id: 'in-9', staff: 0, measure: 1, x: 88, step: 7, octave: 5, duration: '4', voice: 1, type: 'note', finger: '5', stem: 'down', ornament: 'mordent' },
    { id: 'in-10', staff: 0, measure: 1, x: 130, step: 5, octave: 5, duration: '4', voice: 1, type: 'rest' },
    { id: 'in-11', staff: 1, measure: 1, x: 26, step: 1, octave: 3, duration: '2', dotted: true, voice: 2, type: 'note', stem: 'down' },

    // Measure 3
    { id: 'in-12', staff: 0, measure: 2, x: 24, step: 6, octave: 5, duration: '4', dotted: true, voice: 1, type: 'note', finger: '3', stem: 'up', slurTo: 'in-14' },
    { id: 'in-13', staff: 0, measure: 2, x: 74, step: 5, octave: 5, duration: '8', voice: 1, type: 'note', accidental: 'sharp', finger: '2', stem: 'up' },
    { id: 'in-14', staff: 0, measure: 2, x: 114, step: 6, octave: 5, duration: '4', voice: 1, type: 'note', finger: '3', stem: 'up' },
    { id: 'in-15', staff: 1, measure: 2, x: 26, step: 3, octave: 3, duration: '4', voice: 2, type: 'note', stem: 'down' },
    { id: 'in-16', staff: 1, measure: 2, x: 78, step: 5, octave: 3, duration: '2', voice: 2, type: 'note', stem: 'down' },

    // Measure 4
    { id: 'in-17', staff: 0, measure: 3, x: 24, step: 5, octave: 5, duration: '8', voice: 1, type: 'note', stem: 'up', beam: 'start', articulation: 'staccato' },
    { id: 'in-18', staff: 0, measure: 3, x: 52, step: 4, octave: 5, duration: '8', voice: 1, type: 'note', stem: 'up', beam: 'continue', articulation: 'staccato' },
    { id: 'in-19', staff: 0, measure: 3, x: 80, step: 3, octave: 5, duration: '8', voice: 1, type: 'note', stem: 'up', beam: 'continue' },
    { id: 'in-20', staff: 0, measure: 3, x: 108, step: 4, octave: 5, duration: '8', voice: 1, type: 'note', stem: 'up', beam: 'end' },
    { id: 'in-21', staff: 0, measure: 3, x: 136, step: 2, octave: 5, duration: '4', voice: 1, type: 'note', stem: 'up', articulation: 'tenuto' },
    { id: 'in-22', staff: 1, measure: 3, x: 26, step: 2, octave: 3, duration: '2', dotted: true, voice: 2, type: 'note', stem: 'down' },

    // Measure 5 (System 2 — Section A)
    { id: 'in-23', staff: 0, measure: 4, x: 24, step: 7, octave: 5, duration: '4', voice: 1, type: 'note', finger: '5', stem: 'down', articulation: 'accent', ornament: 'arpeggio' },
    { id: 'in-24', staff: 0, measure: 4, x: 64, step: 6, octave: 5, duration: '16', voice: 1, type: 'note', stem: 'down', beam: 'start' },
    { id: 'in-25', staff: 0, measure: 4, x: 88, step: 5, octave: 5, duration: '16', voice: 1, type: 'note', stem: 'down', beam: 'end' },
    { id: 'in-26', staff: 0, measure: 4, x: 118, step: 4, octave: 5, duration: '4', voice: 1, type: 'note', stem: 'up', grace: true },
    { id: 'in-27', staff: 1, measure: 4, x: 26, step: 1, octave: 3, duration: '4', voice: 2, type: 'note', stem: 'down' },
    { id: 'in-28', staff: 1, measure: 4, x: 74, step: 5, octave: 3, duration: '4', voice: 2, type: 'note', stem: 'down' },
    { id: 'in-29', staff: 1, measure: 4, x: 118, step: 3, octave: 3, duration: '4', voice: 2, type: 'note', stem: 'down' },

    // Measure 6
    { id: 'in-30', staff: 0, measure: 5, x: 24, step: 6, octave: 5, duration: '2', voice: 1, type: 'note', finger: '4', stem: 'down', ornament: 'trill' },
    { id: 'in-31', staff: 0, measure: 5, x: 100, step: 5, octave: 5, duration: '8', voice: 1, type: 'note', stem: 'up', beam: 'start' },
    { id: 'in-32', staff: 0, measure: 5, x: 132, step: 4, octave: 5, duration: '8', voice: 1, type: 'note', stem: 'up', beam: 'end' },
    { id: 'in-33', staff: 1, measure: 5, x: 26, step: 4, octave: 3, duration: '2', dotted: true, voice: 2, type: 'note', accidental: 'flat', stem: 'down' },

    // Measure 7
    { id: 'in-34', staff: 0, measure: 6, x: 24, step: 5, octave: 5, duration: '4', voice: 1, type: 'note', stem: 'up', articulation: 'marcato' },
    { id: 'in-35', staff: 0, measure: 6, x: 68, step: 4, octave: 5, duration: '4', voice: 1, type: 'rest' },
    { id: 'in-36', staff: 0, measure: 6, x: 114, step: 6, octave: 5, duration: '4', voice: 1, type: 'note', stem: 'up' },
    { id: 'in-37', staff: 1, measure: 6, x: 26, step: 2, octave: 3, duration: '2', voice: 2, type: 'note', stem: 'down' },
    { id: 'in-38', staff: 1, measure: 6, x: 114, step: 2, octave: 3, duration: '4', voice: 2, type: 'rest' },

    // Measure 8 (Final barline with Fermata)
    { id: 'in-39', staff: 0, measure: 7, x: 54, step: 4, octave: 5, duration: '1', voice: 1, type: 'note', finger: '1', articulation: 'fermata', stem: 'up' },
    { id: 'in-40', staff: 1, measure: 7, x: 54, step: 1, octave: 3, duration: '1', voice: 2, type: 'note', articulation: 'fermata', stem: 'down' },
  ];
}

export function buildInitialEditorScore(score, scoreId, storedNotes = null) {
  const isInterstellar = (scoreId || score?.id) === 'interstellar';
  const baseMeasures = buildInterstellarMockMeasures();

  const notes =
    Array.isArray(storedNotes) && storedNotes.length > 0
      ? storedNotes.map((n, idx) => ({
          voice: 1,
          stem: n.step >= 4 ? 'down' : 'up',
          octave: n.staff === 0 ? 5 : 3,
          ...n,
          id: n.id || `stored-${idx}`,
        }))
      : buildInterstellarMockNotes();

  const parts = [
    {
      id: 'part-piano',
      name: score?.instrument || 'Piano',
      family: 'Keyboard',
      transposition: 'Concert pitch',
      visible: true,
      mute: false,
      solo: false,
      staves: [
        { id: 'staff-0', index: 0, name: 'Right Hand', clef: 'treble', visible: true, voices: [1, 2, 3, 4], transposition: 'Concert pitch' },
        { id: 'staff-1', index: 1, name: 'Left Hand', clef: 'bass', visible: true, voices: [1, 2, 3, 4], transposition: 'Concert pitch' },
      ],
    },
  ];

  const metadata = {
    title: score?.title || (isInterstellar ? 'Interstellar Main Theme' : 'Untitled Score'),
    subtitle: isInterstellar ? 'From the Motion Picture (Solo Piano Transcription)' : 'Concert Edition',
    composer: score?.composer || (isInterstellar ? 'Hans Zimmer' : 'Composer'),
    lyricist: '—',
    arranger: isInterstellar ? 'Yueora Archive Edition' : 'Yueora Transcription',
    copyright: '© Yueora Prototype Engraving Preview',
    description: isInterstellar
      ? 'Two-system Grand Staff prototype layout with dynamics, articulations, fingerings, and voice layers.'
      : 'Editable multi-measure notation layout.',
    initialTempo: score?.tempo || (isInterstellar ? 72 : 84),
    tempoText: isInterstellar ? 'Andante con moto' : 'Moderato',
    initialKey: isInterstellar ? 'C / Am' : 'C / Am',
    initialTime: isInterstellar ? '3/4' : '4/4',
    pageLayout: 'A4 Portrait',
    showMargins: true,
  };

  return {
    metadata,
    parts,
    measures: baseMeasures,
    notes,
  };
}
