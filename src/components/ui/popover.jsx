import * as React from "react"
import * as PopoverPrimitive from "@radix-ui/react-popover"

import { cn } from "@/lib/utils"

const Popover = PopoverPrimitive.Root

const PopoverTrigger = PopoverPrimitive.Trigger

const PopoverAnchor = PopoverPrimitive.Anchor

/**
 * @typedef {Omit<React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>, 'asChild' | 'style'> & {
 *   padding?: 'default' | 'none';
 * }} PopoverContentProps
 */

/**
 * @type {React.ForwardRefExoticComponent<PopoverContentProps & React.RefAttributes<React.ElementRef<typeof PopoverPrimitive.Content>>>}
 */
const PopoverContent = React.forwardRef(({ className, align = "center", sideOffset = 4, padding = "default", ...props }, ref) => {
  const { asChild: _ignoredAsChild, style: _ignoredStyle, ...safeProps } = /** @type {Record<string, any>} */ (props);
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        ref={ref}
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-50 w-72 rounded-md border border-line-subtle bg-surface-raised p-4 text-ink-primary shadow-md outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
          padding === "none" && "p-0",
          className
        )}
        {...safeProps}
        asChild={false} />
    </PopoverPrimitive.Portal>
  );
})
PopoverContent.displayName = PopoverPrimitive.Content.displayName

export { Popover, PopoverTrigger, PopoverContent, PopoverAnchor }
