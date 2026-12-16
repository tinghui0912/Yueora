import React from 'react';
import { motion } from 'framer-motion';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const bandVariants = cva('relative overflow-x-clip', {
  variants: {
    tone: {
      canvas: 'bg-surface-canvas text-ink-primary',
      panel: 'bg-surface-panel text-ink-primary',
      brand: 'bg-brand text-brand-foreground',
      coral: 'bg-accent-coral text-ink-primary',
      lilac: 'bg-accent-lilac text-ink-primary',
      mint: 'bg-accent-mint text-ink-primary',
    },
    border: {
      none: '',
      y: 'border-y border-line-subtle',
      t: 'border-t border-line-subtle',
      b: 'border-b border-line-subtle',
    },
  },
  defaultVariants: {
    tone: 'canvas',
    border: 'none',
  },
});

/**
 * MarketingSection — semantic full-width marketing band wrapper supporting
 * neutral archive bands (canvas/panel) and approved brand/accent sections
 * (brand, coral, lilac, mint) with paired accessible foreground colors.
 *
 * @param {{
 *   id?: string,
 *   tone?: 'canvas' | 'panel' | 'brand' | 'coral' | 'lilac' | 'mint',
 *   border?: 'none' | 'y' | 't' | 'b',
 *   className?: string,
 *   'data-qa'?: string,
 *   children?: React.ReactNode,
 * }} props
 */
export function MarketingSection({
  id = undefined,
  tone = 'canvas',
  border = 'none',
  className = '',
  'data-qa': dataQa = undefined,
  children = null,
}) {
  return (
    <section id={id} data-qa={dataQa} className={cn(bandVariants({ tone, border }), className)}>
      {children}
    </section>
  );
}

/**
 * HeroScrollIndicator — minimal centered scroll prompt for the marketing hero.
 */
export function HeroScrollIndicator({ href = '#trust' }) {
  return (
    <motion.a
      href={href}
      aria-label="Scroll to content"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.9 }}
      className="absolute bottom-8 left-1/2 -translate-x-1/2 hidden md:flex flex-col items-center gap-2 text-ink-tertiary hover:text-ink-primary transition-colors"
    >
      <span className="type-eyebrow">Scroll</span>
      <span className="w-px h-8 bg-line-subtle overflow-hidden relative">
        <motion.span
          className="absolute inset-x-0 top-0 h-1/2 bg-brand"
          animate={{ y: [-16, 32] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        />
      </span>
    </motion.a>
  );
}

/**
 * HeroMediaBadge — floating badge pill over a marketing product preview.
 */
export function HeroMediaBadge({ children = null }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-panel/95 text-ink-primary type-caption shadow-control border border-line-subtle">
      {children}
    </span>
  );
}

/**
 * MarketingStatStrip — 4-column hairline-divided trust capabilities grid.
 */
export function MarketingStatStrip({ stats = [] }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-line-subtle rounded-container overflow-hidden border border-line-subtle">
      {stats.map((s) => (
        <div key={s.label} className="bg-surface-panel px-6 py-7 text-center">
          <div className="type-display text-brand">{s.value}</div>
          <div className="mt-2 type-eyebrow text-ink-secondary">{s.label}</div>
        </div>
      ))}
    </div>
  );
}

/**
 * MarketingFaqList — clean FAQ disclosure list with accessible focus rings.
 */
export function MarketingFaqList({ faqs = [] }) {
  return (
    <div className="mt-12 divide-y divide-line-subtle border-y border-line-subtle">
      {faqs.map((f) => (
        <details key={f.q} className="group py-5 sm:py-6 transition-colors">
          <summary className="flex cursor-pointer items-center justify-between gap-4 rounded-control py-1 type-subsection text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
            <span>{f.q}</span>
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-muted font-mono text-ink-primary transition-transform duration-base group-open:rotate-45 group-open:bg-brand group-open:text-brand-foreground"
            >
              +
            </span>
          </summary>
          <p className="mt-3.5 pr-8 type-body text-ink-secondary">
            {f.a}
          </p>
        </details>
      ))}
    </div>
  );
}

export default MarketingSection;
