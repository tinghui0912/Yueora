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
      standard: 'py-24 md:py-32',
      compact: 'py-14 md:py-20',
    },
  },
  defaultVariants: {
    density: 'standard',
  },
});

/**
 * MarketingCtaBand — High-impact full-width conversion & support CTA band matching Landing's CTA system.
 * Pairs a branded backdrop + musical graphics with a raised white action Surface.
 *
 * @param {{
 *   id?: string,
 *   tone?: 'brand' | 'lilac' | 'coral' | 'mint',
 *   density?: 'standard' | 'compact',
 *   eyebrow?: string,
 *   title: React.ReactNode,
 *   italicTitle?: React.ReactNode,
 *   description?: React.ReactNode,
 *   actionEyebrow?: string,
 *   actionTitle?: string,
 *   actionDescription?: string,
 *   actionNote?: string,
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
  italicTitle = null,
  description = '',
  actionEyebrow = '',
  actionTitle = '',
  actionDescription = '',
  actionNote = '',
  showGraphics = true,
  className = '',
  'data-qa': dataQa = undefined,
  children = null,
}) {
  const isInverse = tone === 'brand';
  const eyebrowClass = isInverse ? 'text-brand-foreground/90' : 'text-ink-primary';
  const headingClass = isInverse ? 'text-brand-foreground' : 'text-ink-primary';
  const descClass = isInverse ? 'text-brand-foreground/90' : 'text-ink-primary';
  const italicClass = isInverse ? 'text-accent-lilac' : 'text-brand';
  const titleRole = 'type-marketing-title';
  const bodyRole = 'type-marketing-body';
  const surfacePadding = density === 'compact' ? 'md' : 'lg';

  return (
    <MarketingSection id={id} tone={tone} border="none" data-qa={dataQa}>
      {showGraphics && (
        <>
          <StaffRibbon
            variant="cta"
            inverse={isInverse}
            className="pointer-events-none absolute inset-x-0 top-6 h-40"
          />
          <RhythmGrid
            variant="corner"
            inverse={isInverse}
            className="hidden md:block pointer-events-none absolute right-10 bottom-8 h-16 w-32"
          />
        </>
      )}
      <div className={cn(bandInnerVariants({ density }), className)}>
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
          <div className="min-w-0 lg:col-span-7">
            {eyebrow && (
              <p className={cn('type-eyebrow mb-5', eyebrowClass)}>{eyebrow}</p>
            )}
            <h2 className={cn('text-balance', titleRole, headingClass)}>
              {title}
              {italicTitle && (
                <>
                  <br />
                  <span className={cn('font-editorial italic', italicClass)}>{italicTitle}</span>
                </>
              )}
            </h2>
            {description && (
              <p className={cn('mt-6 max-w-lg', bodyRole, descClass)}>
                {description}
              </p>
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
              {actionEyebrow && (
                <p className="type-caption text-brand mb-2">{actionEyebrow}</p>
              )}
              {actionTitle && (
                <h3 className="type-panel-title text-ink-primary">{actionTitle}</h3>
              )}
              {actionDescription && (
                <p className={cn('type-body-small text-ink-secondary', (actionEyebrow || actionTitle) && 'mt-2')}>
                  {actionDescription}
                </p>
              )}
              {children && (
                <div className={cn('flex flex-col gap-3', (actionEyebrow || actionTitle || actionDescription) && 'mt-7')}>
                  {children}
                </div>
              )}
              {actionNote && (
                <p className="mt-4 text-center type-metadata text-ink-tertiary">
                  {actionNote}
                </p>
              )}
            </Surface>
          </div>
        </div>
      </div>
    </MarketingSection>
  );
}

export default MarketingCtaBand;
