import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Surface } from '@/components/patterns/Surface';

const wrapperVariants = cva('relative z-20 mx-auto w-full px-4 sm:px-6 md:px-10', {
  variants: {
    maxWidth: {
      form: 'max-w-3xl',
      standard: 'max-w-4xl',
      wide: 'max-w-5xl',
      landing: 'max-w-[1312px] px-4 sm:px-4 md:px-4',
    },
    overlap: {
      none: 'mt-0',
      compact: '-mt-8 md:-mt-12',
      standard: '-mt-16 sm:-mt-20 md:-mt-24',
      deep: '-mt-24 sm:-mt-32 md:-mt-36',
    },
  },
  defaultVariants: {
    maxWidth: 'standard',
    overlap: 'standard',
  },
});

/**
 * MarketingOverlapPanel — Reusable elevated panel bridging an expressive hero/section boundary
 * and the neutral reading surface beneath it with overlay elevation and safe responsive offset.
 *
 * @param {{
 *   maxWidth?: 'form' | 'standard' | 'wide' | 'landing',
 *   overlap?: 'none' | 'compact' | 'standard' | 'deep',
 *   tone?: 'panel' | 'canvas',
 *   padding?: 'md' | 'lg',
 *   className?: string,
 *   'data-qa'?: string,
 *   children?: React.ReactNode,
 * }} props
 */
export function MarketingOverlapPanel({
  maxWidth = 'standard',
  overlap = 'standard',
  tone = 'panel',
  padding = 'lg',
  className = '',
  'data-qa': dataQa = undefined,
  children = null,
}) {
  const surfaceNode = (
    <Surface
      tone={tone}
      elevation="overlay"
      border="subtle"
      radius="container"
      padding={padding}
    >
      {children}
    </Surface>
  );

  return (
    <div data-qa={dataQa} className={cn(wrapperVariants({ maxWidth, overlap }), className)}>
      {maxWidth === 'landing' ? (
        <div className="mx-auto max-w-6xl">{surfaceNode}</div>
      ) : (
        surfaceNode
      )}
    </div>
  );
}

export default MarketingOverlapPanel;
