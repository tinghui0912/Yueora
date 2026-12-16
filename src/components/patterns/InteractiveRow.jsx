import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/lib/utils';

/**
 * InteractiveRow — canonical planar hoverable list row inside a Surface or divider stack.
 *
 * @typedef {React.HTMLAttributes<HTMLDivElement> & {
 *   selected?: boolean;
 *   asChild?: boolean;
 *   children?: React.ReactNode;
 * }} InteractiveRowProps
 */

/** @type {React.ForwardRefExoticComponent<InteractiveRowProps & React.RefAttributes<HTMLDivElement>>} */
export const InteractiveRow = React.forwardRef(
  ({ className = '', selected = false, asChild = false, children = null, ...props }, ref) => {
    const Comp = asChild ? Slot : 'div';
    return (
      <Comp
        ref={ref}
        className={cn(
          'transition-colors hover:bg-neutral-hover',
          selected && 'bg-neutral-muted/50',
          className
        )}
        {...props}
      >
        {children}
      </Comp>
    );
  }
);

InteractiveRow.displayName = 'InteractiveRow';

export default InteractiveRow;
