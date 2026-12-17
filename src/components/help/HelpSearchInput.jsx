import * as React from 'react';
import { Search, X } from 'lucide-react';
import { IconButton } from '@/components/ui/icon-button';
import { cn } from '@/lib/utils';

/**
 * HelpSearchInput — Dedicated spacious search input for Yueora's HelpCenter Shell.
 * Visually distinct from App Shell's compact 36px form <Input> (h-12 / sm:h-14 = 48px/56px,
 * Margin input/CTA proportions, elevated panel surface, and type-body 16px text).
 *
 * @typedef {Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
 *   value: string,
 *   onChange: React.ChangeEventHandler<HTMLInputElement>,
 *   onClear?: () => void,
 *   clearLabel?: string,
 * }} HelpSearchInputProps
 */

/** @type {React.ForwardRefExoticComponent<HelpSearchInputProps & React.RefAttributes<HTMLInputElement>>} */
export const HelpSearchInput = React.forwardRef(
  (
    {
      value,
      onChange,
      onClear,
      clearLabel = 'Clear search',
      className = '',
      type = 'search',
      ...props
    },
    ref
  ) => {
    return (
      <div className="relative w-full">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-4 inset-y-0 my-auto icon-md text-brand"
        />
        <input
          ref={ref}
          type={type}
          value={value}
          onChange={onChange}
          className={cn(
            'flex h-12 sm:h-14 min-h-12 w-full rounded-control border border-line-control bg-surface-panel pl-12 type-body text-ink-primary shadow-raised transition-colors placeholder:text-ink-tertiary enabled:hover:border-ink-tertiary focus-visible:outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-50',
            value ? 'pr-12' : 'pr-4',
            className
          )}
          {...props}
        />
        {value && onClear && (
          <div className="absolute right-2 inset-y-0 flex items-center">
            <IconButton
              type="button"
              icon={X}
              label={clearLabel}
              tone="quiet"
              size="sm"
              onClick={onClear}
              data-qa="help-search-clear"
            />
          </div>
        )}
      </div>
    );
  }
);
HelpSearchInput.displayName = 'HelpSearchInput';

export default HelpSearchInput;
