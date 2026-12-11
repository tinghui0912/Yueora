import React from 'react';
import { cn } from '@/lib/utils';

/**
 * EditorToolButton — Domain tool button for editor rail and mobile toolbar.
 */
export function EditorToolButton({
  tool,
  active = false,
  onClick,
  vertical = false,
  className = '',
}) {
  const Icon = tool.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'transition-colors',
        vertical
          ? 'flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-control'
          : 'flex shrink-0 items-center gap-1.5 rounded-control px-2.5 py-1.5 type-body-small font-medium',
        active
          ? 'bg-neutral-muted font-semibold text-ink-primary'
          : 'text-ink-secondary hover:bg-neutral-hover hover:text-ink-primary',
        className
      )}
    >
      <Icon className={cn('h-4 w-4 shrink-0', active && 'text-brand')} aria-hidden="true" />
      <span className={vertical ? 'type-caption' : ''}>{tool.label}</span>
    </button>
  );
}

export default EditorToolButton;
