/**
 * Canonical option lists for Practice Setup and Preferences defaults.
 */
export const PRACTICE_MODES = [
  {
    value: 'follow',
    label: 'Follow notes',
    description: 'Yueora waits for each note or chord before moving on.',
  },
  {
    value: 'performance',
    label: 'Performance',
    description: 'Play through continuously at the chosen tempo.',
  },
];

export const FOLLOW_INPUTS = [
  {
    value: 'microphone',
    label: 'Microphone',
    description: 'Acoustic listening for played notes.',
  },
  {
    value: 'midi',
    label: 'MIDI',
    description: 'Reads note events from a connected keyboard.',
  },
];

export const PERFORMANCE_INPUTS = [
  {
    value: 'microphone',
    label: 'Microphone',
    description: 'Captures acoustic audio for performance recording.',
  },
  {
    value: 'midi',
    label: 'MIDI',
    description: 'Reads connected keyboard events for recording.',
  },
];

export const PERFORMANCE_RECORDINGS = [
  {
    value: 'off',
    label: 'Off',
    description: 'Just play. Nothing is recorded.',
  },
  {
    value: 'audio',
    label: 'Audio',
    description: 'Keep an audio recording of this performance.',
  },
  {
    value: 'video',
    label: 'Video',
    description: 'Keep video and audio so you can watch it back.',
  },
];
