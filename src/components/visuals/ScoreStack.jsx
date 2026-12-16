import React from 'react';
import ScorePreview from '@/components/library/ScorePreview';
import { cn } from '@/lib/utils';

/**
 * ScoreStack — layered sheet music pages with subtle rotation and real domain notation.
 * Clean white panels paired with expressive Lilac or Brand backing layer.
 *
 * @param {{
 *   seed?: string,
 *   title?: string,
 *   subtitle?: string,
 *   className?: string,
 * }} props
 */
export function ScoreStack({
  seed = 'stack-clair',
  title = 'Clair de Lune',
  subtitle = 'Claude Debussy · Suite bergamasque',
  className = '',
}) {
  return (
    <div aria-hidden="true" className={cn('relative mx-auto select-none pt-3 pb-2 px-2', className)}>
      {/* Back sheet layer (Lilac accent border) */}
      <div className="absolute inset-x-4 top-1 bottom-4 -rotate-3 rounded-container border border-accent-lilac bg-accent-lilac/25" />

      {/* Middle page layer */}
      <div className="relative translate-x-1.5 rotate-2 rounded-container border border-line-subtle bg-surface-panel p-4 shadow-control">
        <div className="h-2.5 w-24 rounded-full bg-neutral-muted" />
      </div>

      {/* Primary sheet music surface */}
      <div className="relative -mt-6 rounded-container border border-line-subtle bg-surface-panel p-5 shadow-raised sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-line-subtle pb-3">
          <div>
            <p className="type-caption text-brand">Repertoire Page</p>
            <p className="mt-1 type-subsection text-ink-primary">{title}</p>
            <p className="type-metadata font-editorial italic text-ink-secondary">{subtitle}</p>
          </div>
          <span className="rounded-full bg-brand-soft px-2.5 py-0.5 type-detail font-medium text-brand-soft-foreground">
            Interactive
          </span>
        </div>

        <div className="mt-4 overflow-hidden rounded-control border border-line-subtle bg-surface-panel">
          <ScorePreview id={seed} className="aspect-[16/10] w-full" />
        </div>
      </div>
    </div>
  );
}

export default ScoreStack;
