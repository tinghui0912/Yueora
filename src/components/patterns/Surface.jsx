import * as React from 'react';
import { Link } from 'react-router-dom';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const surfaceVariants = cva(
  '',
  {
    variants: {
      tone: {
        panel: 'bg-surface-panel',
        canvas: 'bg-surface-canvas',
        raised: 'bg-surface-raised',
      },
      radius: {
        container: 'rounded-container',
        control: 'rounded-control',
        none: '',
      },
      elevation: {
        none: '',
        raised: 'shadow-raised',
        overlay: 'shadow-overlay',
      },
      border: {
        subtle: 'border border-line-subtle/50',
        brand: 'border-2 border-brand',
        none: 'border-0',
      },
      divided: {
        true: 'divide-y divide-line-subtle overflow-hidden',
        false: '',
      },
      padding: {
        none: 'p-0',
        sm: 'p-3 sm:p-4',
        md: 'p-4 sm:p-5 md:p-6',
        lg: 'p-6 sm:p-8',
      },
      interactive: {
        false: '',
        true: 'hover:border-brand/30 hover:shadow-lg hover:shadow-brand/5 transition-all duration-300',
      },
    },
    defaultVariants: {
      tone: 'panel',
      radius: 'container',
      elevation: 'none',
      border: 'subtle',
      divided: false,
      padding: 'none',
      interactive: false,
    },
  }
);

/**
 * @typedef {React.HTMLAttributes<HTMLDivElement> & {
 *   tone?: 'panel' | 'canvas' | 'raised';
 *   radius?: 'container' | 'control' | 'none';
 *   elevation?: 'none' | 'raised' | 'overlay';
 *   border?: 'subtle' | 'brand' | 'none' | boolean;
 *   divided?: boolean;
 *   padding?: 'none' | 'sm' | 'md' | 'lg';
 *   interactive?: boolean;
 *   asChild?: boolean;
 *   children?: React.ReactNode;
 * }} SurfaceProps
 */

/** @type {React.ForwardRefExoticComponent<SurfaceProps & React.RefAttributes<HTMLDivElement>>} */
export const Surface = React.forwardRef(
  (
    {
      className = '',
      tone = 'panel',
      radius = 'container',
      elevation = 'none',
      border = 'subtle',
      divided = false,
      padding = 'none',
      interactive = false,
      asChild = false,
      children = null,
      ...props
    },
    ref
  ) => {
    const Comp = asChild ? Slot : 'div';
    const isInteractive = Boolean(interactive);
    const resolvedBorder = border === false ? 'none' : border === true ? 'subtle' : border;

    return (
      <Comp
        ref={ref}
        className={cn(
          surfaceVariants({ tone, radius, elevation, border: resolvedBorder, divided, padding, interactive: isInteractive, className })
        )}
        {...props}
      >
        {children}
      </Comp>
    );
  }
);

Surface.displayName = 'Surface';

/**
 * StretchedSurfaceLink — accessible keyboard-focusable stretched link inside interactive Surface panels.
 * @param {import('react-router-dom').LinkProps} props
 */
export function StretchedSurfaceLink({ className = '', to, ...props }) {
  return (
    <Link
      to={to}
      className={cn(
        'absolute inset-0 z-0 rounded-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
        className
      )}
      {...props}
    />
  );
}

export default Surface;
