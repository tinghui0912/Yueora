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
    },
    overlap: {
      none: 'mt-0',
      compact: '-mt-8 md:-mt-12',
      standard: '-mt-10 sm:-mt-14 md:-mt-20',
    },
  },
  defaultVariants: {
    maxWidth: 'standard',
    overlap: 'standard',
  },
});

/**
 * MarketingOverlapPanel — Reusable white panel bridging an expressive hero band
 * and the neutral reading surface beneath it with overlay elevation and safe responsive offset.
 *
 * @param {{
 *   maxWidth?: 'form' | 'standard' | 'wide',
 *   overlap?: 'none' | 'compact' | 'standard',
 *   padding?: 'md' | 'lg',
 *   className?: string,
 *   'data-qa'?: string,
 *   children?: React.ReactNode,
 * }} props
 */
export function MarketingOverlapPanel({
  maxWidth = 'standard',
  overlap = 'standard',
  padding = 'lg',
  className = '',
  'data-qa': dataQa = undefined,
  children = null,
}) {
  return (
    <div data-qa={dataQa} className={cn(wrapperVariants({ maxWidth, overlap }), className)}>
      <Surface
        tone="panel"
        elevation="overlay"
        border="subtle"
        radius="container"
        padding={padding}
      >
        {children}
      </Surface>
    </div>
  );
}

export default MarketingOverlapPanel;
