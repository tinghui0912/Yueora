import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * @typedef {React.InputHTMLAttributes<HTMLInputElement> & {
 *   hasError?: boolean;
 * }} InputProps
 */

/** @type {React.ForwardRefExoticComponent<InputProps & React.RefAttributes<HTMLInputElement>>} */
const Input = React.forwardRef(({ className = '', type, hasError = false, 'aria-invalid': ariaInvalid, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-control-xl min-h-control-xl md:h-control-md md:min-h-control-md w-full rounded-control border bg-surface-panel px-3 py-1 type-body-small text-ink-primary shadow-control transition-colors file:border-0 file:bg-transparent file:type-body-small file:font-medium file:text-ink-primary placeholder:text-ink-tertiary focus-visible:outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-50",
        hasError
          ? "border-danger enabled:hover:border-danger focus-visible:border-danger focus-visible:ring-danger"
          : "border-line-control enabled:hover:border-ink-tertiary focus-visible:border-brand focus-visible:ring-brand",
        className
      )}
      ref={ref}
      {...props}
      aria-invalid={hasError ? true : ariaInvalid}
    />
  );
})
Input.displayName = "Input"

export { Input }
