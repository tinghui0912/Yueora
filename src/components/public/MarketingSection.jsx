import React from 'react';
import { motion } from 'framer-motion';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const bandVariants = cva('', {
  variants: {
    tone: {
      canvas: 'bg-surface-canvas',
      panel: 'bg-surface-panel',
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
 * MarketingSection — semantic alternating full-width marketing band wrapper.
 * @param {{ id?: string, tone?: 'canvas' | 'panel', border?: 'none' | 'y' | 't' | 'b', className?: string, children?: React.ReactNode }} props
 */
export function MarketingSection({ id = undefined, tone = 'canvas', border = 'none', className = '', children = null }) {
  return (
    <section id={id} className={cn(bandVariants({ tone, border }), className)}>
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
      transition={{ delay: 1.1 }}
      className="absolute bottom-8 left-1/2 -translate-x-1/2 hidden md:flex flex-col items-center gap-2 text-ink-tertiary"
    >
      <span className="type-eyebrow">Scroll</span>
      <span className="w-px h-8 bg-line-subtle overflow-hidden relative">
        <motion.span
          className="absolute inset-x-0 top-0 h-1/2 bg-ink-primary"
          animate={{ y: [-16, 32] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        />
      </span>
    </motion.a>
  );
}

/**
 * HeroMediaBadge — floating translucent label pill over the hero score visual.
 */
export function HeroMediaBadge({ children = null }) {
  return (
    <span className="px-3.5 py-1.5 rounded-full bg-surface-panel/90 text-ink-primary type-eyebrow backdrop-blur border border-line-subtle">
      {children}
    </span>
  );
}

/**
 * MarketingStatStrip — 4-column hairline-divided trust metrics grid.
 */
export function MarketingStatStrip({ stats = [] }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-line-subtle rounded-container overflow-hidden border border-line-subtle">
      {stats.map((s) => (
        <div key={s.label} className="bg-surface-canvas px-6 py-8 text-center">
          <div className="type-display text-brand">{s.value}</div>
          <div className="mt-2 type-eyebrow text-ink-secondary">{s.label}</div>
        </div>
      ))}
    </div>
  );
}

/**
 * MarketingFaqList — archival editorial FAQ disclosure list.
 */
export function MarketingFaqList({ faqs = [] }) {
  return (
    <div className="mt-14 divide-y divide-line-subtle border-y border-line-subtle">
      {faqs.map((f) => (
        <details key={f.q} className="group py-6 transition-colors">
          <summary className="flex cursor-pointer items-center justify-between type-subsection text-ink-primary focus:outline-hidden">
            <span>{f.q}</span>
            <span className="ml-4 font-mono text-ink-tertiary group-open:rotate-45 transition-transform duration-300">
              +
            </span>
          </summary>
          <p className="mt-4 type-body text-ink-secondary">
            {f.a}
          </p>
        </details>
      ))}
    </div>
  );
}

export default MarketingSection;
