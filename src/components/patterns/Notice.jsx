import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const noticeVariants = cva('', {
  variants: {
    tone: {
      neutral: 'rounded-control border border-line-subtle bg-neutral-muted text-ink-primary',
      muted: 'rounded-control border border-line-subtle bg-neutral-muted/50 text-ink-primary',
      dashed: 'rounded-control border border-dashed border-line-subtle bg-surface-canvas text-ink-secondary',
      danger: 'rounded-control bg-danger/10 text-danger',
    },
    padding: {
      none: '',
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
 * Notice — canonical bordered callout/guide primitive.
 * Tones are strictly limited to 4 distinct recipes:
 * - `neutral` / `muted`: compact bordered status & informational banners
 * - `dashed`: optical camera viewfinder alignment guide (AddScore) and placeholder upload/replace dropzone surface (ImportDetail)
 * - `danger`: error alert container
 *
 * @typedef {React.HTMLAttributes<HTMLDivElement> & {
 *   tone?: 'neutral' | 'muted' | 'dashed' | 'danger';
 *   padding?: 'none' | 'sm' | 'md' | 'lg';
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
