import React from 'react';
import { cn } from '@/lib/utils';

/**
 * StaffRibbon — primary musical brand graphic.
 * Five flowing parallel staff lines in Cobalt & Lilac with circular note-heads
 * and occasional Coral note-head accent. Purely decorative (aria-hidden).
 *
 * @param {{
 *   variant?: 'hero' | 'cta' | 'band' | 'subtle',
 *   inverse?: boolean,
 *   className?: string,
 * }} props
 */
export function StaffRibbon({ variant = 'hero', inverse = false, className = '' }) {
  const lineTone = inverse ? 'text-brand-foreground/25' : 'text-brand/25';
  const secondaryLineTone = inverse ? 'text-accent-lilac/40' : 'text-accent-lilac/70';
  const noteTone = inverse ? 'text-brand-foreground' : 'text-brand';
  const coralTone = 'text-accent-coral';

  const paths =
    variant === 'cta'
      ? [
          'M-40 34 C 180 4, 380 68, 620 26 C 840 -10, 1020 56, 1240 24',
          'M-40 50 C 180 20, 380 84, 620 42 C 840 6, 1020 72, 1240 40',
          'M-40 66 C 180 36, 380 100, 620 58 C 840 22, 1020 88, 1240 56',
          'M-40 82 C 180 52, 380 116, 620 74 C 840 38, 1020 104, 1240 72',
          'M-40 98 C 180 68, 380 132, 620 90 C 840 54, 1020 120, 1240 88',
        ]
      : variant === 'subtle'
        ? [
            'M0 24 C 240 6, 480 44, 720 22 C 940 4, 1080 34, 1200 18',
            'M0 36 C 240 18, 480 56, 720 34 C 940 16, 1080 46, 1200 30',
            'M0 48 C 240 30, 480 68, 720 46 C 940 28, 1080 58, 1200 42',
            'M0 60 C 240 42, 480 80, 720 58 C 940 40, 1080 70, 1200 54',
            'M0 72 C 240 54, 480 92, 720 70 C 940 52, 1080 82, 1200 66',
          ]
        : [
            'M-40 48 C 200 8, 420 96, 680 42 C 900 -4, 1040 84, 1240 38',
            'M-40 64 C 200 24, 420 112, 680 58 C 900 12, 1040 100, 1240 54',
            'M-40 80 C 200 40, 420 128, 680 74 C 900 28, 1040 116, 1240 70',
            'M-40 96 C 200 56, 420 144, 680 90 C 900 44, 1040 132, 1240 86',
            'M-40 112 C 200 72, 420 160, 680 106 C 900 60, 1040 148, 1240 102',
          ];

  const notes =
    variant === 'subtle'
      ? [
          { cx: 210, cy: 36, coral: false },
          { cx: 520, cy: 48, coral: true },
          { cx: 920, cy: 30, coral: false },
        ]
      : variant === 'cta'
        ? [
            { cx: 185, cy: 50, coral: false },
            { cx: 430, cy: 82, coral: true },
            { cx: 740, cy: 42, coral: false },
            { cx: 1010, cy: 72, coral: true },
          ]
        : [
            { cx: 170, cy: 64, coral: false },
            { cx: 390, cy: 112, coral: false },
            { cx: 665, cy: 74, coral: true },
            { cx: 885, cy: 44, coral: false },
            { cx: 1075, cy: 86, coral: true },
          ];

  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none select-none overflow-hidden', className)}
    >
      <svg
        viewBox="0 0 1200 160"
        fill="none"
        preserveAspectRatio="none"
        className="h-full w-full"
      >
        {paths.map((d, idx) => (
          <path
            key={d}
            d={d}
            stroke="currentColor"
            strokeWidth={idx % 2 === 0 ? '1.6' : '1.2'}
            strokeLinecap="round"
            className={idx % 2 === 1 ? secondaryLineTone : lineTone}
          />
        ))}
        {notes.map((note) => (
          <g key={`${note.cx}-${note.cy}`} className={note.coral ? coralTone : noteTone}>
            <line
              x1={note.cx + 6.5}
              y1={note.cy}
              x2={note.cx + 6.5}
              y2={note.cy - 28}
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
            <ellipse
              cx={note.cx}
              cy={note.cy}
              rx="7.5"
              ry="5.5"
              transform={`rotate(-18 ${note.cx} ${note.cy})`}
              fill="currentColor"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

export default StaffRibbon;
