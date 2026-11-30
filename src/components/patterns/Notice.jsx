import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const noticeVariants = cva('', {
  variants: {
    tone: {
      danger: 'rounded-control bg-danger/10 text-danger',
      neutral: 'rounded-control border border-line-subtle bg-neutral-muted text-ink-primary',
      muted: 'rounded-control border border-line-subtle bg-neutral-muted/50 text-ink-primary',
      canvas: 'rounded-control border border-line-subtle bg-surface-canvas text-ink-primary',
      dashed: 'rounded-control border border-dashed border-line-subtle bg-surface-canvas text-ink-secondary',
      'icon-box': 'flex items-center justify-center rounded-control bg-neutral-muted text-ink-primary',
      chip: 'inline-flex items-center rounded-control bg-neutral-muted text-ink-primary',
      pill: 'inline-flex items-center rounded-full bg-neutral-muted text-ink-primary',
      'canvas-pill': 'inline-flex items-center rounded-full border border-line-subtle bg-surface-canvas text-ink-primary',
      'brand-pill': 'inline-flex items-center rounded-full bg-brand-soft text-brand-soft-foreground',
      circle: 'inline-flex items-center justify-center rounded-full border border-line-subtle bg-surface-canvas text-brand',
      'brand-dot': 'inline-block rounded-full bg-brand',
      'ink-dot': 'inline-block rounded-full bg-ink-primary',
      'muted-dot': 'inline-block rounded-full bg-line-strong',
      'table-header': 'rounded-none border-0 border-b border-line-subtle bg-neutral-muted/40 text-ink-tertiary type-caption',
    },
    padding: {
      none: '',
      xs: 'px-2 py-0.5',
      sm: 'p-2.5',
      md: 'p-3.5',
      lg: 'p-6',
    },
  },
  defaultVariants: {
    tone: 'neutral',
    padding: 'none',
  },
});

/**
 * @typedef {React.HTMLAttributes<HTMLDivElement> & {
 *   tone?: 'danger' | 'neutral' | 'muted' | 'canvas' | 'dashed' | 'icon-box' | 'chip' | 'pill' | 'canvas-pill' | 'brand-pill' | 'circle' | 'brand-dot' | 'ink-dot' | 'muted-dot' | 'table-header';
 *   padding?: 'none' | 'xs' | 'sm' | 'md' | 'lg';
 *   asChild?: boolean;
 *   children?: React.ReactNode;
 * }} NoticeProps
 */

/** @type {React.ForwardRefExoticComponent<NoticeProps & React.RefAttributes<HTMLDivElement>>} */
export const Notice = React.forwardRef(
  ({ className = '', tone = 'neutral', padding = 'none', asChild = false, children = null, ...props }, ref) => {
    const Comp = asChild ? Slot : 'div';
    return (
      <Comp ref={ref} className={cn(noticeVariants({ tone, padding, className }))} {...props}>
        {children}
      </Comp>
    );
  }
);

Notice.displayName = 'Notice';

export default Notice;
