import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * @type {React.ForwardRefExoticComponent<React.ComponentPropsWithoutRef<"textarea"> & { hasError?: boolean } & React.RefAttributes<HTMLTextAreaElement>>}
 */
const Textarea = React.forwardRef(({ className = '', hasError = false, 'aria-invalid': ariaInvalid, ...props }, ref) => {
  return (
    (<textarea
      className={cn(
        "flex min-h-[60px] w-full rounded-control border bg-surface-panel px-3 py-2 type-body-small text-ink-primary shadow-control transition-colors placeholder:text-ink-tertiary focus-visible:outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-50",
        hasError
          ? "border-danger enabled:hover:border-danger focus-visible:border-danger focus-visible:ring-danger"
          : "border-line-control enabled:hover:border-ink-tertiary focus-visible:border-brand focus-visible:ring-brand",
        className
      )}
      ref={ref}
      {...props}
      aria-invalid={hasError ? true : ariaInvalid}
    />)
  );
})
Textarea.displayName = "Textarea"

export { Textarea }
