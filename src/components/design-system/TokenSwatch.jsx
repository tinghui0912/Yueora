import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const swatchVariants = cva('rounded-control border p-3 text-center', {
  variants: {
    variant: {
      canvas: 'border-line-subtle bg-surface-canvas',
      panel: 'border-line-subtle bg-surface-panel',
      brand: 'border-brand bg-brand text-brand-foreground',
      'brand-soft': 'border-brand bg-brand-soft',
      subrail: 'border-line-subrail bg-surface-subrail',
      danger: 'border-danger bg-danger text-danger-foreground',
      'neutral-hover': 'border-line-subtle bg-neutral-hover',
      'neutral-muted': 'border-line-subtle bg-neutral-muted',
    },
  },
  defaultVariants: {
    variant: 'panel',
  },
});

const statePreviewVariants = cva('mt-2 rounded-control px-3 py-1.5 type-body-small', {
  variants: {
    state: {
      default: 'border border-line-subtle bg-surface-panel text-ink-primary',
      hover: 'border border-line-subtle bg-neutral-hover text-ink-primary',
      'nav-active': 'flex items-center justify-center gap-1.5 bg-nav-active font-medium text-brand',
      'compact-selected': 'border border-brand bg-brand-soft font-medium text-brand-soft-foreground',
      'large-selected': 'flex items-center justify-between border border-brand bg-neutral-hover font-medium text-ink-primary',
      disabled: 'border border-line-subtle bg-neutral-muted/50 text-ink-tertiary opacity-60',
    },
  },
  defaultVariants: {
    state: 'default',
  },
});

/**
 * TokenSwatch — design-system color token specimen box for DesignSystemPreview.
 * @param {{ variant?: 'canvas' | 'panel' | 'brand' | 'brand-soft' | 'subrail' | 'danger' | 'neutral-hover' | 'neutral-muted', className?: string, children?: React.ReactNode }} props
 */
export function TokenSwatch({ variant = 'panel', className = '', children = null }) {
  return <div className={cn(swatchVariants({ variant }), className)}>{children}</div>;
}

/**
 * TokenStateCard — canonical interaction/selection state matrix specimen for DesignSystemPreview.
 * @param {{ label: string, state?: 'default' | 'hover' | 'nav-active' | 'compact-selected' | 'large-selected' | 'disabled', captionTone?: 'tertiary' | 'brand' | 'primary', children?: React.ReactNode }} props
 */
export function TokenStateCard({ label, state = 'default', captionTone = 'tertiary', children = null }) {
  const toneClass = captionTone === 'brand' ? 'text-brand' : captionTone === 'primary' ? 'text-ink-primary' : 'text-ink-tertiary';
  return (
    <div className="rounded-control border border-line-subtle bg-surface-panel p-3 text-center">
      <p className={cn('type-caption', toneClass)}>{label}</p>
      <div className={statePreviewVariants({ state })}>{children}</div>
    </div>
  );
}

/**
 * ToggleSpecimen — compact pill toggle visual specimen for DesignSystemPreview.
 */
export function ToggleSpecimen() {
  return (
    <div className="inline-flex items-center gap-1 rounded-control border border-line-subtle bg-surface-panel p-1">
      <span className="rounded-control bg-brand-soft px-4 py-1.5 type-caption text-ink-primary">Active Toggle</span>
      <span className="rounded-control px-4 py-1.5 type-caption font-medium text-ink-secondary">Inactive</span>
    </div>
  );
}

export default TokenSwatch;
