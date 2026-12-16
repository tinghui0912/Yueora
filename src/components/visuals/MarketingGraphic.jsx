import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const shapeVariants = cva('pointer-events-none select-none', {
  variants: {
    kind: {
      arc: 'rounded-full',
      pill: 'rounded-full',
      badge: 'rounded-container',
    },
    tone: {
      coral: 'bg-accent-coral/20 border border-accent-coral/40',
      lilac: 'bg-accent-lilac/30 border border-accent-lilac/60',
      mint: 'bg-accent-mint/30 border border-accent-mint/60',
      cobalt: 'bg-brand-soft border border-brand/25',
      'coral-solid': 'bg-accent-coral',
      'lilac-solid': 'bg-accent-lilac',
    },
    position: {
      inline: '',
      'hero-top-right': 'hidden lg:block absolute -right-24 top-14 h-80 w-80',
      'hero-bottom-left': 'hidden md:block absolute -left-24 bottom-10 h-64 w-64',
      'about-top-right': 'hidden lg:block absolute -right-20 top-12 h-72 w-72',
      'pricing-top-right': 'hidden lg:block absolute -right-24 -top-10 h-64 w-64',
    },
  },
  defaultVariants: {
    kind: 'arc',
    tone: 'lilac',
    position: 'inline',
  },
});

/**
 * MarketingGraphic — reusable musical asymmetric decorative geometry block
 * (oversized soft arcs, rounded masks, and coral/lilac accents) kept strictly hidden
 * from screen readers and bounded inside parent containers.
 *
 * @param {{
 *   kind?: 'arc' | 'pill' | 'badge',
 *   tone?: 'coral' | 'lilac' | 'mint' | 'cobalt' | 'coral-solid' | 'lilac-solid',
 *   position?: 'inline' | 'hero-top-right' | 'hero-bottom-left' | 'about-top-right' | 'pricing-top-right',
 *   className?: string,
 * }} props
 */
export function MarketingGraphic({
  kind = 'arc',
  tone = 'lilac',
  position = 'inline',
  className = '',
}) {
  return <div aria-hidden="true" className={cn(shapeVariants({ kind, tone, position }), className)} />;
}

export default MarketingGraphic;
