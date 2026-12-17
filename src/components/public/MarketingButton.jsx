import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const marketingButtonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-control transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      intent: {
        primary: 'bg-brand text-brand-foreground shadow-raised hover:bg-brand/90',
        secondary:
          'border border-line-control bg-surface-panel text-ink-primary shadow-control hover:bg-brand-soft hover:text-brand-soft-foreground',
        quiet: 'bg-transparent text-ink-primary hover:bg-brand-soft hover:text-brand-soft-foreground',
      },
      size: {
        md: 'h-12 min-h-12 px-6 type-label font-bold gap-2 [&_svg]:icon-sm',
        cta: 'h-14 min-h-14 px-8 type-body font-bold gap-2.5 [&_svg]:icon-md',
      },
    },
    defaultVariants: {
      intent: 'primary',
      size: 'md',
    },
  }
);

/**
 * MarketingButton — Dedicated conversion & public header button for Yueora's Marketing Shell.
 * Visually distinct from App Shell's compact control buttons (Button md=36px / lg=40px):
 * aligns with Margin's spacious marketing button proportions (md=48px / cta=56px).
 *
 * @typedef {React.ButtonHTMLAttributes<HTMLButtonElement> & {
 *   intent?: 'primary' | 'secondary' | 'quiet',
 *   size?: 'md' | 'cta',
 *   asChild?: boolean,
 *   children?: React.ReactNode,
 * }} MarketingButtonProps
 */

/** @type {React.ForwardRefExoticComponent<MarketingButtonProps & React.RefAttributes<HTMLButtonElement>>} */
export const MarketingButton = React.forwardRef(
  ({ className = '', intent = 'primary', size = 'md', asChild = false, children, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(marketingButtonVariants({ intent, size, className }))}
        ref={ref}
        {...props}
      >
        {children}
      </Comp>
    );
  }
);
MarketingButton.displayName = 'MarketingButton';

export default MarketingButton;
