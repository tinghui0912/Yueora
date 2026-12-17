import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { MarketingSection } from '@/components/public/MarketingSection';
import { Surface } from '@/components/patterns/Surface';
import StaffRibbon from '@/components/visuals/StaffRibbon';
import RhythmGrid from '@/components/visuals/RhythmGrid';

const bandInnerVariants = cva('relative z-10 mx-auto max-w-7xl px-4 sm:px-6 md:px-10', {
  variants: {
    density: {
      standard: 'py-14 sm:py-16 md:py-20',
      compact: 'py-10 sm:py-12 md:py-14',
    },
  },
  defaultVariants: {
    density: 'standard',
  },
});

/**
 * MarketingCtaBand — High-impact full-width conversion & support CTA band.
 * Pairs a branded backdrop + musical graphics with a raised white action Surface.
 *
 * @param {{
 *   id?: string,
 *   tone?: 'brand' | 'lilac' | 'coral' | 'mint',
 *   density?: 'standard' | 'compact',
 *   eyebrow?: string,
 *   title: React.ReactNode,
 *   description?: React.ReactNode,
 *   actionTitle?: string,
 *   actionDescription?: string,
 *   showGraphics?: boolean,
 *   className?: string,
 *   'data-qa'?: string,
 *   children?: React.ReactNode,
 * }} props
 */
export function MarketingCtaBand({
  id = undefined,
  tone = 'brand',
  density = 'standard',
  eyebrow = '',
  title,
  description = '',
  actionTitle = '',
  actionDescription = '',
  showGraphics = true,
  className = '',
  'data-qa': dataQa = undefined,
  children = null,
}) {
  const isInverse = tone === 'brand';
  const headingClass = isInverse ? 'text-brand-foreground' : 'text-ink-primary';
  const descClass = isInverse ? 'text-brand-foreground' : 'text-ink-primary';
  const titleRole = density === 'compact' ? 'type-section-title' : 'type-marketing-title';
  const bodyRole = density === 'compact' ? 'type-body' : 'type-marketing-body';
  const surfacePadding = density === 'compact' ? 'md' : 'lg';

  return (
    <MarketingSection id={id} tone={tone} border="none" data-qa={dataQa}>
      {showGraphics && (
        <StaffRibbon
          variant="cta"
          inverse={isInverse}
          className="pointer-events-none absolute inset-x-0 top-2 h-24 md:h-32"
        />
      )}
      <div className={cn(bandInnerVariants({ density }), className)}>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
          <div className="min-w-0 lg:col-span-7">
            {eyebrow && (
              <p className={cn('type-eyebrow', headingClass)}>{eyebrow}</p>
            )}
            <h2 className={cn('mt-2.5 text-balance', titleRole, headingClass)}>
              {title}
            </h2>
            {description && (
              <p className={cn('mt-3 max-w-xl', bodyRole, descClass)}>
                {description}
              </p>
            )}
            {showGraphics && density === 'standard' && (
              <div className="mt-6 hidden md:block">
                <RhythmGrid variant="corner" inverse={isInverse} className="h-12 w-24" />
              </div>
            )}
          </div>

          <div className="min-w-0 lg:col-span-5">
            <Surface
              tone="panel"
              elevation="overlay"
              border="subtle"
              radius="container"
              padding={surfacePadding}
            >
              {actionTitle && (
                <h3 className="type-panel-title text-ink-primary">{actionTitle}</h3>
              )}
              {actionDescription && (
                <p className={cn('type-body-small text-ink-secondary', actionTitle && 'mt-1.5')}>
                  {actionDescription}
                </p>
              )}
              {children && (
                <div className={cn('flex flex-wrap items-center gap-3', (actionTitle || actionDescription) && 'mt-5')}>
                  {children}
                </div>
              )}
            </Surface>
          </div>
        </div>
      </div>
    </MarketingSection>
  );
}

export default MarketingCtaBand;
