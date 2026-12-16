import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const featureCardVariants = cva(
  'rounded-container border p-6 sm:p-7 flex flex-col justify-between transition-colors duration-base',
  {
    variants: {
      tone: {
        neutral: 'bg-surface-panel border-line-subtle text-ink-primary',
        lilac: 'bg-accent-lilac/25 border-accent-lilac text-ink-primary',
        coral: 'bg-accent-coral/15 border-accent-coral/60 text-ink-primary',
        mint: 'bg-accent-mint/25 border-accent-mint text-ink-primary',
        'brand-soft': 'bg-brand-soft border-brand/25 text-ink-primary',
      },
      interactive: {
        true: 'hover:border-brand/40 hover:shadow-raised transition-all duration-slow',
        false: '',
      },
    },
    defaultVariants: {
      tone: 'neutral',
      interactive: false,
    },
  }
);

const iconBadgeVariants = cva(
  'flex h-10 w-10 shrink-0 items-center justify-center rounded-control border',
  {
    variants: {
      tone: {
        neutral: 'bg-surface-canvas border-line-subtle text-brand',
        lilac: 'bg-surface-panel border-accent-lilac text-ink-primary',
        coral: 'bg-surface-panel border-accent-coral/60 text-ink-primary',
        mint: 'bg-surface-panel border-accent-mint text-ink-primary',
        'brand-soft': 'bg-surface-panel border-brand/25 text-brand',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  }
);

/**
 * MarketingFeatureCard — reusable marketing bento & feature card owning its surface tone,
 * radius, border, icon treatment, hover response, and typography hierarchy.
 *
 * @param {{
 *   tone?: 'neutral' | 'lilac' | 'coral' | 'mint' | 'brand-soft',
 *   interactive?: boolean,
 *   icon?: React.ComponentType<{ className?: string, 'aria-hidden'?: boolean | 'true' | 'false' }>,
 *   eyebrow?: string,
 *   title?: string,
 *   description?: string,
 *   badge?: React.ReactNode,
 *   footer?: React.ReactNode,
 *   className?: string,
 *   'data-qa'?: string,
 *   children?: React.ReactNode,
 * }} props
 */
export function MarketingFeatureCard({
  tone = 'neutral',
  interactive = false,
  icon: Icon = undefined,
  eyebrow = '',
  title = '',
  description = '',
  badge = null,
  footer = null,
  className = '',
  'data-qa': dataQa = undefined,
  children = null,
}) {
  return (
    <div data-qa={dataQa} className={cn(featureCardVariants({ tone, interactive }), className)}>
      <div>
        {(Icon || badge || eyebrow) && (
          <div className="mb-4 flex items-center justify-between gap-3">
            {Icon ? (
              <span className={iconBadgeVariants({ tone })}>
                <Icon className="icon-md" aria-hidden="true" />
              </span>
            ) : eyebrow ? (
              <span className="type-eyebrow text-ink-secondary">{eyebrow}</span>
            ) : (
              <span />
            )}
            {badge}
          </div>
        )}
        {Icon && eyebrow && (
          <p className="mb-1.5 type-eyebrow text-ink-secondary">{eyebrow}</p>
        )}
        {title && (
          <h3 className="type-panel-title text-ink-primary">{title}</h3>
        )}
        {description && (
          <p className="mt-2 type-body-small text-ink-secondary">{description}</p>
        )}
        {children}
      </div>

      {footer && (
        <div className="mt-5 pt-4 border-t border-line-subtle/60 type-eyebrow text-ink-secondary">
          {footer}
        </div>
      )}
    </div>
  );
}

export default MarketingFeatureCard;
