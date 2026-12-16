import React from 'react';
import { cn } from '@/lib/utils';

const GRID_COLUMNS = [0, 1, 2, 3, 4, 5, 6, 7];
const GRID_ROWS = [0, 1, 2, 3];

/**
 * RhythmGrid — ordered dot matrix with measure-like accents in Cobalt and Lilac.
 * Purely decorative musical background motif (aria-hidden).
 *
 * @param {{
 *   variant?: 'band' | 'corner' | 'card',
 *   inverse?: boolean,
 *   className?: string,
 * }} props
 */
export function RhythmGrid({ variant = 'corner', inverse = false, className = '' }) {
  const cols = variant === 'band' ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : GRID_COLUMNS;
  const rows = variant === 'card' ? [0, 1, 2] : GRID_ROWS;
  const width = cols.length * 16;
  const height = rows.length * 16;

  return (
    <div aria-hidden="true" className={cn('pointer-events-none select-none', className)}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        fill="none"
        className="h-full w-full"
      >
        {cols.map((c) => {
          const isMeasureLine = c > 0 && c % 4 === 0;
          return (
            <g key={c}>
              {isMeasureLine && (
                <line
                  x1={c * 16}
                  y1={2}
                  x2={c * 16}
                  y2={height - 2}
                  stroke="currentColor"
                  strokeWidth="1"
                  className={inverse ? 'text-brand-foreground/20' : 'text-line-subtle'}
                />
              )}
              {rows.map((r) => {
                const isAccentBeat = c % 4 === 0 && r === 1;
                return (
                  <circle
                    key={`${c}-${r}`}
                    cx={c * 16 + 8}
                    cy={r * 16 + 8}
                    r={isAccentBeat ? 3 : 2}
                    fill="currentColor"
                    className={
                      isAccentBeat
                        ? inverse
                          ? 'text-accent-coral'
                          : 'text-brand'
                        : inverse
                          ? 'text-brand-foreground/30'
                          : 'text-accent-lilac'
                    }
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default RhythmGrid;
