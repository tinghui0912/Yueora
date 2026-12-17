import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { MarketingSection } from '@/components/public/MarketingSection';
import StaffRibbon from '@/components/visuals/StaffRibbon';

const innerVariants = cva('relative z-10 mx-auto max-w-[1312px] px-4', {
  variants: {
    density: {
      compact: 'pt-14 pb-8 sm:pt-16 sm:pb-10 md:pt-20 md:pb-12',
      standard: 'pt-28 pb-12 sm:pt-32 md:pt-40 lg:pt-48 md:pb-16',
      overlap: 'pt-28 pb-32 sm:pt-32 sm:pb-36 md:pt-40 lg:pt-48 md:pb-40',
    },
  },
  defaultVariants: {
    density: 'standard',
  },
});

/**
 * PublicPageHero — Reusable branded hero band for Help Center, Contact, and public utility pages.
 * Composes MarketingSection and owns palette contrast, layout alignment, vertical density,
 * and subtle StaffRibbon framing without overriding child control appearance.
 *
 * @param {{
 *   id?: string,
 *   tone?: 'canvas' | 'panel' | 'brand' | 'lilac' | 'coral' | 'mint',
 *   border?: 'none' | 'b' | 't' | 'y',
 *   align?: 'center' | 'left' | 'split',
 *   density?: 'compact' | 'standard' | 'overlap',
 *   showStaffRibbon?: boolean,
 *   breadcrumb?: React.ReactNode,
 *   eyebrow?: string,
 *   title: React.ReactNode,
 *   description?: React.ReactNode,
 *   meta?: React.ReactNode,
 *   visual?: React.ReactNode,
 *   className?: string,
 *   'data-qa'?: string,
 *   children?: React.ReactNode,
 * }} props
 */
export function PublicPageHero({
  id = undefined,
  tone = 'lilac',
  border = 'b',
  align = 'center',
  density = 'standard',
  showStaffRibbon = true,
  breadcrumb = null,
  eyebrow = '',
  title,
  description = '',
  meta = null,
  visual = null,
  className = '',
  'data-qa': dataQa = undefined,
  children = null,
}) {
  const isInverse = tone === 'brand';
  const isExpressiveAccent = tone === 'lilac' || tone === 'coral' || tone === 'mint';

  const eyebrowClass = isInverse
    ? 'text-brand-foreground'
    : isExpressiveAccent
      ? 'text-ink-primary'
      : 'text-brand';

  const titleClass = isInverse ? 'text-brand-foreground' : 'text-ink-primary';

  const descClass = isInverse
    ? 'text-brand-foreground'
    : isExpressiveAccent
      ? 'text-ink-primary'
      : 'text-ink-secondary';

  const headingRole = density === 'compact' ? 'type-page-title' : 'type-marketing-title';
  const bodyRole = density === 'compact' ? 'type-body' : 'type-marketing-body';

  if (align === 'split') {
    return (
      <MarketingSection id={id} tone={tone} border={border} data-qa={dataQa}>
        {showStaffRibbon && (
          <StaffRibbon
            variant="subtle"
            inverse={isInverse}
            className="pointer-events-none absolute inset-x-0 top-2 h-14 md:top-3 md:h-20"
          />
        )}
        <div className={cn(innerVariants({ density }), className)}>
          {breadcrumb && <div className="mb-5">{breadcrumb}</div>}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="min-w-0 lg:col-span-7">
              {eyebrow && (
                <p className={cn('type-eyebrow', eyebrowClass)}>{eyebrow}</p>
              )}
              <h1 className={cn('mt-3 text-balance', headingRole, titleClass)}>
                {title}
              </h1>
              {description && (
                <p className={cn('mt-4 max-w-xl', bodyRole, descClass)}>
                  {description}
                </p>
              )}
              {meta && <div className="mt-4">{meta}</div>}
              {children && <div className="mt-7">{children}</div>}
            </div>
            {visual && <div className="min-w-0 lg:col-span-5">{visual}</div>}
          </div>
        </div>
      </MarketingSection>
    );
  }

  const isCentered = align === 'center';

  return (
    <MarketingSection id={id} tone={tone} border={border} data-qa={dataQa}>
      {showStaffRibbon && (
        <StaffRibbon
          variant="subtle"
          inverse={isInverse}
          className="pointer-events-none absolute inset-x-0 top-2 h-14 md:top-3 md:h-20"
        />
      )}
      <div className={cn(innerVariants({ density }), className)}>
        {breadcrumb && <div className="mb-5">{breadcrumb}</div>}
        <div className={cn('min-w-0', isCentered ? 'mx-auto max-w-2xl text-center' : 'max-w-3xl')}>
          {meta && <div className="mb-2.5">{meta}</div>}
          {eyebrow && (
            <p className={cn('type-eyebrow', eyebrowClass)}>{eyebrow}</p>
          )}
          <h1 className={cn('mt-3 text-balance', headingRole, titleClass)}>
            {title}
          </h1>
          {description && (
            <p className={cn('mt-3', bodyRole, descClass, isCentered ? 'mx-auto max-w-xl' : '')}>
              {description}
            </p>
          )}
          {children && <div className="mt-7">{children}</div>}
        </div>
      </div>
    </MarketingSection>
  );
}

export default PublicPageHero;
