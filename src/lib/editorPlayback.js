/**
 * Editor simulated playback helpers.
 *
 * Playback Speed is a temporary transport setting. It never changes the written score:
 * not `metadata.initialTempo`, not any `measure.tempoMark`, and it is never saved with the document.
 * Yueora currently simulates a playback cursor only (no audio engine).
 */

export const PLAYBACK_SPEED_MIN = 25;
export const PLAYBACK_SPEED_MAX = 200;
export const PLAYBACK_SPEED_STEP = 5;
export const PLAYBACK_SPEED_DEFAULT = 100;

/** @param {unknown} percent */
export function clampPlaybackSpeed(percent) {
  const n = Number(percent);
  if (!Number.isFinite(n)) return PLAYBACK_SPEED_DEFAULT;
  const stepped = Math.round(n / PLAYBACK_SPEED_STEP) * PLAYBACK_SPEED_STEP;
  return Math.min(PLAYBACK_SPEED_MAX, Math.max(PLAYBACK_SPEED_MIN, stepped));
}

/**
 * Extract a numeric BPM from a written tempo marking such as "♩ = 80" or "Andante 96 BPM".
 * Text-only markings ("rit.", "poco rubato") return null.
 * @param {unknown} mark
 * @returns {number | null}
 */
export function parseTempoMarkBpm(mark) {
  if (typeof mark !== 'string') return null;
  const match = mark.match(/=\s*(\d{2,3})/) || mark.match(/(\d{2,3})\s*bpm/i);
  if (!match) return null;
  const bpm = Number(match[1]);
  return bpm >= 10 && bpm <= 400 ? bpm : null;
}

/**
 * Effective written tempo at a measure: latest numeric tempo marking at or before the measure,
 * falling back to the score's initial tempo.
 * @param {{ measures?: Array<Record<string, any>>, measureNumber?: number, initialTempo?: number }} args
 */
export function resolveWrittenTempo({ measures = [], measureNumber = 1, initialTempo = 80 } = {}) {
  let tempo = Number(initialTempo) > 0 ? Number(initialTempo) : 80;
  const upTo = Math.max(1, Math.min(measureNumber, measures.length));
  for (let i = 0; i < upTo; i += 1) {
    const bpm = parseTempoMarkBpm(measures[i]?.tempoMark);
    if (bpm) tempo = bpm;
  }
  return tempo;
}

/**
 * Effective time signature at a measure (latest explicit change), falling back to initialTime.
 * @param {{ measures?: Array<Record<string, any>>, measureNumber?: number, initialTime?: string }} args
 */
export function resolveTimeSignature({ measures = [], measureNumber = 1, initialTime = '4/4' } = {}) {
  let sig = initialTime || '4/4';
  const upTo = Math.max(1, Math.min(measureNumber, measures.length));
  for (let i = 0; i < upTo; i += 1) {
    if (typeof measures[i]?.timeSignature === 'string' && measures[i].timeSignature) {
      sig = measures[i].timeSignature;
    }
  }
  return sig;
}

/** @param {number} writtenTempo @param {number} speedPercent */
export function computeEffectiveTempo(writtenTempo, speedPercent) {
  return Math.round((writtenTempo * clampPlaybackSpeed(speedPercent)) / 100);
}

/**
 * Duration of one measure in milliseconds at the effective tempo.
 * Tempo is interpreted in beats of the time signature's lower value (e.g. quarter in 3/4).
 * @param {{ writtenTempo: number, speedPercent: number, timeSignature?: string }} args
 */
export function computeMeasureDurationMs({ writtenTempo, speedPercent, timeSignature = '4/4' }) {
  const beats = Number(String(timeSignature).split('/')[0]) || 4;
  const effectiveBpm = (Math.max(1, writtenTempo) * clampPlaybackSpeed(speedPercent)) / 100;
  return Math.round((beats * 60000) / effectiveBpm);
}
