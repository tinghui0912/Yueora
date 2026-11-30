import React from 'react';
import { Surface } from '@/components/patterns/Surface';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

/**
 * PracticeWorkspaceHeader — receding chrome bar for the active rehearsal stand.
 */
export function PracticeWorkspaceHeader({ isPlaying = false, children = null }) {
  return (
    <>
      <header
        className={cn(
          'flex items-center justify-between gap-3 bg-surface-panel/90 px-4 py-2.5 backdrop-blur-md transition-opacity duration-slow md:px-6',
          isPlaying ? 'opacity-40 hover:opacity-100' : 'opacity-100'
        )}
      >
        {children}
      </header>
      <Separator />
    </>
  );
}

/**
 * PracticeCountInOverlay — translucent archival count-in beat overlay centered over the music stand.
 */
export function PracticeCountInOverlay({ beat = 0, bpm = 80 }) {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-surface-canvas backdrop-blur-xs">
      <div className="text-center">
        {/* ds-allow: oversized rehearsal count-in number */}
        <p className="font-display text-7xl font-medium text-ink-primary animate-pulse">
          {beat > 0 ? beat : '—'}
        </p>
        <p className="mt-2 type-metadata text-ink-secondary">One bar count-in · ♩ = {bpm}</p>
      </div>
    </div>
  );
}

/**
 * PracticeRecBadge — minimal live-capture simulation indicator inside camera thumbnail.
 */
export function PracticeRecBadge() {
  return (
    <span className="absolute left-1 top-1 flex items-center gap-1 rounded-control bg-danger px-1 py-px text-[9px] font-bold uppercase tracking-wider text-danger-foreground"> {/* ds-allow: miniature simulation badge */}
      REC
    </span>
  );
}

/**
 * PracticeStatusBand — lower feedback band separating stand canvas from transport bar.
 */
export function PracticeStatusBand({ children = null }) {
  return (
    <>
      <Separator />
      <Surface tone="panel" radius="none" border={false} className="px-4 py-2">
        {children}
      </Surface>
    </>
  );
}
