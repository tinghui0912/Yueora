import React from 'react';
import { cn } from '@/lib/utils';

/**
 * ContinuumStep — interactive lifecycle step selector inside the Connected Lifecycle section.
 * Uses Cobalt step indicator + border-brand without painting wide rows in bg-brand-soft.
 */
export function ContinuumStep({
  step,
  tag,
  title,
  summary,
  description = undefined,
  active = false,
  onClick,
  className = '',
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-qa={`lifecycle-step-${step}`}
      className={cn(
        'w-full text-left p-5 rounded-container border transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
        active
          ? 'bg-surface-panel border-brand shadow-raised'
          : 'bg-surface-canvas border-line-subtle hover:bg-surface-panel hover:border-line-strong',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            'inline-flex items-center justify-center rounded-control px-2 py-0.5 type-caption font-mono transition-colors',
            active ? 'bg-brand text-brand-foreground' : 'bg-neutral-muted text-ink-primary'
          )}
        >
          {step}
        </span>
        <span className="type-caption rounded-full bg-surface-canvas px-3 py-0.5 text-ink-secondary border border-line-subtle">
          {tag}
        </span>
      </div>
      <h3 className="mt-2.5 type-subsection text-ink-primary">
        {title}
      </h3>
      <p className="mt-1 type-body-small text-ink-secondary">
        {summary}
      </p>
      {active && description && (
        <p className="mt-3 border-t border-line-subtle pt-2.5 type-body-small italic font-serif text-ink-secondary">
          {description}
        </p>
      )}
    </button>
  );
}

export default ContinuumStep;
