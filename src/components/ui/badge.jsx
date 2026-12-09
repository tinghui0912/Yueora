import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center shrink-0 whitespace-nowrap border transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-brand text-brand-foreground shadow hover:bg-brand/80", /* ds-allow: badge hover softened opacity matching Numis reference softened hover */
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-danger text-danger-foreground shadow hover:bg-danger/80",
        outline: "border-line-subtle text-ink-primary",
      },
      shape: {
        default:
          "rounded-md px-2.5 py-0.5 text-xs font-semibold normal-case tracking-normal",
        pill:
          "gap-1.5 rounded-full px-2.5 py-0.5 type-body-small font-medium",
        counter:
          "h-5 min-w-5 justify-center rounded-full px-1.5 py-0 type-caption normal-case tracking-normal leading-none tabular-nums select-none",
      },
    },
    defaultVariants: {
      variant: "default",
      shape: "default",
    },
  }
)

/**
 * @typedef {React.HTMLAttributes<HTMLDivElement> & {
 *   variant?: 'default' | 'secondary' | 'destructive' | 'outline';
 *   shape?: 'default' | 'pill' | 'counter';
 *   asChild?: boolean;
 * }} BadgeProps
 */

/**
 * @param {BadgeProps} props
 */
function Badge({
  className = '',
  variant = 'default',
  shape = 'default',
  asChild = false,
  ...props
}) {
  const Comp = asChild ? Slot : 'div';
  return (<Comp className={cn(badgeVariants({ variant, shape }), className)} {...props} />);
}

export { Badge, badgeVariants }
export { CountBadge } from '@/components/patterns/CountBadge';
