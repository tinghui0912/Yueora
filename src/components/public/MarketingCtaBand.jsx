import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { MarketingSection } from '@/components/public/MarketingSection';

const bandInnerVariants = cva('mx-auto max-w-6xl px-4 sm:px-6 md:px-10 text-center', {
  variants: {
    density: {
      standard: 'py-20 md:py-24',
      compact: 'py-12 md:py-16',
    },
  },
  defaultVariants: {
    density: 'standard',
  },
});

/**
 * MarketingCtaBand — Centered low-noise conversion & support CTA band aligned with
 * Margin's Pricing CTA (SectionCTALayout4): full-bleed canvas band, centered heading,
 * optional brief description, and centered primary action controls.
 *
 * @param {{
 *   id?: string,
 *   tone?: 'canvas' | 'panel' | 'brand' | 'lilac' | 'coral' | 'mint',
 *   border?: 'none' | 'y' | 't' | 'b',
 *   density?: 'standard' | 'compact',
 *   eyebrow?: string,
 *   title: React.ReactNode,
 *   italicTitle?: React.ReactNode,
 *   description?: React.ReactNode,
 *   className?: string,
 *   'data-qa'?: string,
 *   children?: React.ReactNode,
 * }} props
 */
export function MarketingCtaBand({
  id = undefined,
  tone = 'canvas',
  border = 't',
  density = 'standard',
  eyebrow = '',
  title,
  italicTitle = null,
  description = '',
  className = '',
  'data-qa': dataQa = undefined,
  children = null,
}) {
  const isInverse = tone === 'brand';
  const eyebrowClass = isInverse ? 'text-brand-foreground/90' : 'text-brand';
  const headingClass = isInverse ? 'text-brand-foreground' : 'text-ink-primary';
  const descClass = isInverse ? 'text-brand-foreground/90' : 'text-ink-secondary';
  const italicClass = isInverse ? 'text-accent-lilac' : 'text-brand';

  return (
    <MarketingSection id={id} tone={tone} border={border} data-qa={dataQa}>
      <div className={cn(bandInnerVariants({ density }), className)}>
        {eyebrow && (
          <p className={cn('type-eyebrow mb-3', eyebrowClass)}>{eyebrow}</p>
        )}
        <h2 className={cn('mx-auto max-w-3xl text-balance type-marketing-title', headingClass)}>
          {title}
          {italicTitle && (
            <>
              {' '}
              <span className={cn('font-editorial italic', italicClass)}>{italicTitle}</span>
            </>
          )}
        </h2>
        {description && (
          <p className={cn('mx-auto mt-4 max-w-2xl type-marketing-body', descClass)}>
            {description}
          </p>
        )}
        {children && (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            {children}
          </div>
        )}
      </div>
    </MarketingSection>
  );
}

export default MarketingCtaBand;
