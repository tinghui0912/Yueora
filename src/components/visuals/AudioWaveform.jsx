import React from 'react';
import { cn } from '@/lib/utils';

const DEFAULT_PEAKS = [
  { h: 28, peak: false },
  { h: 48, peak: false },
  { h: 38, peak: false },
  { h: 74, peak: false },
  { h: 92, peak: true },
  { h: 62, peak: false },
  { h: 46, peak: false },
  { h: 82, peak: false },
  { h: 56, peak: false },
  { h: 68, peak: false },
  { h: 96, peak: true },
  { h: 58, peak: false },
  { h: 44, peak: false },
  { h: 72, peak: false },
  { h: 36, peak: false },
  { h: 26, peak: false },
];

/**
 * AudioWaveform — Cobalt vertical waveform motif with selected Coral phrase peaks.
 * Purely visual motif representing acoustic phrasing without fabricating real audio playback.
 *
 * @param {{
 *   inverse?: boolean,
 *   compact?: boolean,
 *   className?: string,
 * }} props
 */
export function AudioWaveform({ inverse = false, compact = false, className = '' }) {
  const barTone = inverse ? 'fill-brand-foreground/75' : 'fill-brand';
  const peakTone = 'fill-accent-coral';
  const lineTone = inverse ? 'stroke-brand-foreground/25' : 'stroke-accent-lilac';

  return (
    <div aria-hidden="true" className={cn('pointer-events-none select-none', className)}>
      <svg
        viewBox="0 0 240 64"
        fill="none"
        className={cn('w-full', compact ? 'h-9' : 'h-14')}
      >
        <path
          d="M6 32 Q 48 14, 96 32 T 192 32 T 234 32"
          strokeWidth="1.5"
          strokeLinecap="round"
          className={lineTone}
        />
        {DEFAULT_PEAKS.map((item, index) => {
          const barHeight = (item.h / 100) * 52;
          const x = 10 + index * 14;
          const y = 32 - barHeight / 2;
          return (
            <rect
              key={x}
              x={x}
              y={y}
              width="6"
              height={barHeight}
              rx="3"
              className={item.peak ? peakTone : barTone}
            />
          );
        })}
      </svg>
    </div>
  );
}

export default AudioWaveform;
