import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * HelpInput — Dedicated spacious single-line input for HelpCenter Shell (/contact).
 * Visually distinct from App Shell's compact 36px form <Input> (48px h-12 height,
 * px-4 padding, type-body 16px text matching Margin's Contact page input proportions).
 *
 * @typedef {React.InputHTMLAttributes<HTMLInputElement> & {
 *   hasError?: boolean,
 * }} HelpInputProps
 */

/** @type {React.ForwardRefExoticComponent<HelpInputProps & React.RefAttributes<HTMLInputElement>>} */
export const HelpInput = React.forwardRef(
  ({ className = '', type = 'text', hasError = false, 'aria-invalid': ariaInvalid, ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        aria-invalid={hasError ? true : ariaInvalid}
        className={cn(
          'flex h-12 min-h-12 w-full rounded-control border bg-surface-panel px-4 py-2.5 type-body text-ink-primary shadow-control transition-colors placeholder:text-ink-tertiary focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
          hasError
            ? 'border-danger enabled:hover:border-danger focus-visible:border-danger focus-visible:ring-danger'
            : 'border-line-control enabled:hover:border-ink-tertiary focus-visible:border-brand focus-visible:ring-brand',
          className
        )}
        {...props}
      />
    );
  }
);
HelpInput.displayName = 'HelpInput';

/**
 * HelpSelect — Dedicated 48px native select control aligned beside HelpInput in HelpCenter forms.
 *
 * @typedef {React.SelectHTMLAttributes<HTMLSelectElement> & {
 *   hasError?: boolean,
 * }} HelpSelectProps
 */

/** @type {React.ForwardRefExoticComponent<HelpSelectProps & React.RefAttributes<HTMLSelectElement>>} */
export const HelpSelect = React.forwardRef(
  ({ className = '', children, hasError = false, 'aria-invalid': ariaInvalid, ...props }, ref) => {
    return (
      <div className="relative w-full">
        <select
          ref={ref}
          aria-invalid={hasError ? true : ariaInvalid}
          className={cn(
            'peer flex h-12 min-h-12 w-full appearance-none rounded-control border bg-surface-panel pl-4 pr-10 py-2.5 type-body text-ink-primary shadow-control transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
            hasError
              ? 'border-danger enabled:hover:border-danger focus-visible:border-danger focus-visible:ring-danger'
              : 'border-line-control enabled:hover:border-ink-tertiary focus-visible:border-brand focus-visible:ring-brand',
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 icon-sm text-ink-secondary peer-disabled:opacity-40"
        />
      </div>
    );
  }
);
HelpSelect.displayName = 'HelpSelect';

/**
 * HelpTextarea — Dedicated spacious multi-line message textarea for HelpCenter Shell (/contact).
 * Visually distinct from App Shell's compact 60px <Textarea> (min-h-40 160px baseline height,
 * px-4 py-3 padding, type-body 16px text matching Margin's Contact form proportions).
 *
 * @typedef {React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
 *   hasError?: boolean,
 * }} HelpTextareaProps
 */

/** @type {React.ForwardRefExoticComponent<HelpTextareaProps & React.RefAttributes<HTMLTextAreaElement>>} */
export const HelpTextarea = React.forwardRef(
  ({ className = '', hasError = false, 'aria-invalid': ariaInvalid, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        aria-invalid={hasError ? true : ariaInvalid}
        className={cn(
          'flex min-h-40 w-full rounded-control border bg-surface-panel px-4 py-3 type-body text-ink-primary shadow-control transition-colors placeholder:text-ink-tertiary focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
          hasError
            ? 'border-danger enabled:hover:border-danger focus-visible:border-danger focus-visible:ring-danger'
            : 'border-line-control enabled:hover:border-ink-tertiary focus-visible:border-brand focus-visible:ring-brand',
          className
        )}
        {...props}
      />
    );
  }
);
HelpTextarea.displayName = 'HelpTextarea';

export default { HelpInput, HelpSelect, HelpTextarea };
