import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const frameVariants = cva('relative', {
  variants: {
    variant: {
      standard: 'overflow-hidden rounded-container border border-line-subtle bg-surface-panel p-4 sm:p-6 shadow-control',
      asymmetric: 'relative p-1.5 sm:p-2',
      layered: 'relative p-1.5 sm:p-2',
      floating: 'overflow-hidden rounded-container border border-line-subtle bg-surface-panel p-3 sm:p-5 shadow-overlay',
    },
  },
  defaultVariants: {
    variant: 'standard',
  },
});

const backdropVariants = cva(
  'pointer-events-none absolute inset-0 rounded-container border',
  {
    variants: {
      accent: {
        none: 'hidden',
        cobalt: 'bg-brand-soft border-brand/25',
        lilac: 'bg-accent-lilac/30 border-accent-lilac',
        coral: 'bg-accent-coral/20 border-accent-coral/50',
        mint: 'bg-accent-mint/30 border-accent-mint',
      },
      offset: {
        layered: 'translate-x-2 translate-y-2 sm:translate-x-3 sm:translate-y-3',
        asymmetric: '-translate-x-2 translate-y-2 sm:-translate-x-3 sm:translate-y-3',
      },
    },
    defaultVariants: {
      accent: 'lilac',
      offset: 'layered',
    },
  }
);

/**
 * MarketingMediaFrame — reusable media & live product visual showcase container.
 * Supports standard, asymmetric organic corners, layered accented offset frames, and floating panels.
 *
 * @param {{
 *   variant?: 'standard' | 'asymmetric' | 'layered' | 'floating',
 *   accent?: 'none' | 'cobalt' | 'lilac' | 'coral' | 'mint',
 *   label?: string,
 *   badge?: React.ReactNode,
 *   className?: string,
 *   children?: React.ReactNode,
 * }} props
 */
export function MarketingMediaFrame({
  variant = 'standard',
  accent = 'lilac',
  label = '',
  badge = null,
  className = '',
  children = null,
}) {
  if (variant === 'layered' || variant === 'asymmetric') {
    const offset = variant === 'asymmetric' ? 'asymmetric' : 'layered';
    return (
      <div className={cn(frameVariants({ variant }), className)}>
        {accent !== 'none' && <div aria-hidden="true" className={backdropVariants({ accent, offset })} />}
        <div className="relative overflow-hidden rounded-container border border-line-subtle bg-surface-panel p-4 sm:p-6 shadow-raised">
          {(label || badge) && (
            <div className="mb-3 flex items-center justify-between gap-2">
              {label ? <span className="type-eyebrow text-ink-tertiary">{label}</span> : <span />}
              {badge}
            </div>
          )}
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className={cn(frameVariants({ variant }), className)}>
      {(label || badge) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {label ? <span className="type-eyebrow text-ink-tertiary">{label}</span> : <span />}
          {badge}
        </div>
      )}
      {children}
    </div>
  );
}

export default MarketingMediaFrame;
