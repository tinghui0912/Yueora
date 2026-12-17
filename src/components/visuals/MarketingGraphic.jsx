import React, { useId } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const ROUNDED_TRIANGLE_PATH =
  'M232.16 108.54 76.5 357.6c-33.3 53.28 5 122.4 67.84 122.4h311.32c62.83 0 101.14-69.12 67.84-122.4L367.84 108.54c-31.33-50.13-104.35-50.13-135.68 0Z';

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
      'section-top-right': 'hidden lg:block absolute -right-24 -top-8 h-72 w-72',
      'section-bottom-left': 'hidden lg:block absolute -left-24 bottom-6 h-64 w-64',
    },
  },
  defaultVariants: {
    kind: 'arc',
    tone: 'lilac',
    position: 'inline',
  },
});

const trianglePositionVariants = cva('pointer-events-none select-none', {
  variants: {
    position: {
      inline: 'relative w-full',
      'hero-top-right': 'hidden lg:block absolute -right-24 top-6 h-[27rem] w-[31rem]',
      'hero-triangle-right':
        'hidden lg:block absolute -right-[1040px] xl:-right-[930px] min-[1400px]:-right-[810px] -top-[900px] w-[1920px] z-0',
      'hero-bottom-left': 'hidden md:block absolute -left-24 bottom-4 h-72 w-80',
      'about-top-right': 'hidden lg:block absolute -right-20 top-10 h-72 w-80',
      'pricing-top-right': 'hidden lg:block absolute -right-24 -top-10 h-72 w-80',
      'section-top-right': 'hidden lg:block absolute -right-28 top-6 h-80 w-96',
      'section-bottom-left': 'hidden lg:block absolute -left-28 bottom-4 h-72 w-80',
      'section-left-edge': 'hidden lg:flex absolute inset-y-0 lg:-left-[260px] xl:-left-[250px] items-center',
      'promo-span':
        'hidden lg:block absolute lg:-left-[1320px] xl:-left-[1210px] min-[1400px]:-left-[1120px] -top-[720px] w-[1920px] z-0',
    },
  },
  defaultVariants: {
    position: 'inline',
  },
});

const triangleToneClass = {
  coral: 'text-accent-coral',
  lilac: 'text-accent-lilac',
  mint: 'text-accent-mint',
  cobalt: 'text-brand',
  'coral-solid': 'text-accent-coral',
  'lilac-solid': 'text-accent-lilac',
};

/**
 * MarketingGraphic — reusable musical asymmetric decorative geometry block
 * (oversized soft arcs, Margin-scale 1920px rounded triangles, masked photography frames,
 * and coral/lilac/mint accents) kept bounded inside parent containers.
 *
 * @param {{
 *   kind?: 'arc' | 'pill' | 'badge' | 'triangle' | 'photo-triangle',
 *   tone?: 'coral' | 'lilac' | 'mint' | 'cobalt' | 'coral-solid' | 'lilac-solid',
 *   position?: 'inline' | 'hero-top-right' | 'hero-triangle-right' | 'hero-bottom-left' | 'about-top-right' | 'pricing-top-right' | 'section-top-right' | 'section-bottom-left' | 'section-left-edge' | 'promo-span',
 *   rotation?: number,
 *   imageSrc?: string,
 *   imageAlt?: string,
 *   className?: string,
 * }} props
 */
export function MarketingGraphic({
  kind = 'arc',
  tone = 'lilac',
  position = 'inline',
  rotation = -16,
  imageSrc = '',
  imageAlt = '',
  className = '',
}) {
  const clipId = useId();
  const gradientId = useId();
  const colorClass = triangleToneClass[tone] || triangleToneClass.lilac;

  if (kind === 'photo-triangle') {
    if (!imageSrc) return null;
    const isSpan = position === 'promo-span';
    const isEdge = position === 'section-left-edge';
    return (
      <div
        role={imageAlt ? 'img' : undefined}
        aria-label={imageAlt || undefined}
        aria-hidden={imageAlt ? undefined : true}
        className={cn(trianglePositionVariants({ position }), className)}
      >
        <svg
          viewBox={isSpan ? '0 0 600 480' : '-120 -120 840 720'}
          overflow="visible"
          fill="none"
          className={
            isSpan
              ? 'h-auto w-full'
              : isEdge
                ? 'h-auto w-[740px] xl:w-[920px]'
                : 'h-auto w-full'
          }
        >
          <defs>
            <clipPath id={clipId}>
              <path
                d={ROUNDED_TRIANGLE_PATH}
                transform={`rotate(${rotation} 300 240)`}
              />
            </clipPath>
          </defs>
          <image
            href={imageSrc}
            x={isSpan ? '230' : '50'}
            y={isSpan ? '90' : '45'}
            width={isSpan ? '390' : '560'}
            height={isSpan ? '420' : '500'}
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${clipId})`}
          />
          <path
            d={ROUNDED_TRIANGLE_PATH}
            transform={`rotate(${rotation} 300 240)`}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.22}
            strokeWidth={isSpan ? 1.25 : 1.5}
            className={colorClass}
          />
        </svg>
      </div>
    );
  }

  if (kind === 'triangle') {
    const isHeroLarge = position === 'hero-triangle-right';
    return (
      <div
        aria-hidden="true"
        className={cn(trianglePositionVariants({ position }), colorClass, className)}
      >
        <svg
          viewBox={isHeroLarge ? '0 0 600 480' : '-120 -120 840 720'}
          overflow="visible"
          fill="none"
          className="h-full w-full"
        >
          {isHeroLarge && (
            <defs>
              <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="hsl(var(--brand))" stopOpacity="0.14" />
                <stop offset="55%" stopColor="hsl(var(--accent-lilac))" stopOpacity="0.28" />
                <stop offset="100%" stopColor="hsl(var(--accent-coral))" stopOpacity="0.22" />
              </linearGradient>
            </defs>
          )}
          <path
            d={ROUNDED_TRIANGLE_PATH}
            transform={`rotate(${rotation} 300 240)`}
            fill={isHeroLarge ? `url(#${gradientId})` : 'currentColor'}
            fillOpacity={isHeroLarge ? 1 : 0.16}
            stroke="currentColor"
            strokeOpacity={0.32}
            strokeWidth={isHeroLarge ? 1.25 : 1.5}
          />
        </svg>
      </div>
    );
  }

  const arcPosition =
    position === 'section-left-edge' || position === 'promo-span' || position === 'hero-triangle-right'
      ? 'inline'
      : position;
  return <div aria-hidden="true" className={cn(shapeVariants({ kind, tone, position: arcPosition }), className)} />;
}

export default MarketingGraphic;
