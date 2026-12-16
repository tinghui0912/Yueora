import React, { createContext, useContext } from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const SEGMENTED_CONTROL_SIZES = /** @type {const} */ (['regular', 'compact']);
const VALID_SEGMENTED_SIZES = new Set(SEGMENTED_CONTROL_SIZES);

const segmentedItemSizeVariants = cva('', {
  variants: {
    size: {
      regular: 'min-h-control-md gap-2 px-4 py-2 text-sm [&_svg]:icon-sm',
      compact: 'min-h-6 gap-1.5 px-3 py-1 text-xs [&_svg]:icon-xs',
    },
  },
  defaultVariants: {
    size: 'regular',
  },
});

/** @type {React.Context<{ value?: string; onValueChange?: (value: string) => void; size: 'regular' | 'compact' } | null>} */
const SegmentedControlContext = createContext(null);

/**
 * @typedef {{
 *   value?: string;
 *   onValueChange?: (value: string) => void;
 *   size?: 'regular' | 'compact';
 *   children?: React.ReactNode;
 *   className?: string;
 *   'aria-label'?: string;
 *   [key: string]: any;
 * }} SegmentedControlProps
 */

/**
 * SegmentedControl
 * Unified view/mode switcher supporting two canonical frozen NumisCollection densities:
 * - "regular": Primary page/mode switch (Numis Estimation.jsx — 44px track / 36px item, px-4 py-2, 14px text, 16px icon)
 * - "compact": Secondary/local view toggle (Numis Dashboard.jsx — 32px track / 24px item, px-3 py-1, 12px text, 14px icon)
 *
 * Shared frozen Numis visual truth: 12px overlay track (bg-neutral-muted, p-1, gap-1),
 * 10px item radius, bg-surface-panel + shadow + text-ink-primary active surface,
 * text-ink-tertiary -> hover:text-ink-primary inactive state, 150ms transition-colors.
 * Implements pressed button group semantics (role="group" + aria-pressed).
 * @param {SegmentedControlProps} props
 */
export function SegmentedControl({
  value,
  onValueChange,
  size = 'regular',
  children,
  className = '',
  'aria-label': ariaLabel = '',
  ...props
}) {
  if (!VALID_SEGMENTED_SIZES.has(size)) {
    throw new Error(
      `Invalid SegmentedControl size "${String(size)}". Allowed sizes: "regular" | "compact".`
    );
  }

  return (
    <SegmentedControlContext.Provider value={{ value, onValueChange, size }}>
      <div
        role="group"
        aria-label={ariaLabel}
        className={cn(
          'inline-flex items-center gap-1 rounded-overlay bg-neutral-muted p-1 w-fit select-none',
          className
        )}
        data-qa="segmented-control"
        data-size={size}
        {...props}
      >
        {children}
      </div>
    </SegmentedControlContext.Provider>
  );
}

/**
 * @typedef {{
 *   value: string;
 *   children?: React.ReactNode;
 *   className?: string;
 *   onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
 *   disabled?: boolean;
 *   [key: string]: any;
 * }} SegmentedControlItemProps
 */

/**
 * @param {SegmentedControlItemProps} props
 */
export function SegmentedControlItem({
  value,
  children,
  className = '',
  onClick = undefined,
  disabled = false,
  ...props
}) {
  const context = useContext(SegmentedControlContext);
  const isSelected = context ? context.value === value : false;
  const size = context?.size || 'regular';

  const handleClick = (e) => {
    if (disabled) return;
    onClick?.(e);
    context?.onValueChange?.(value);
  };

  return (
    <button
      type="button"
      aria-pressed={isSelected}
      disabled={disabled}
      onClick={handleClick}
      data-state={isSelected ? 'active' : 'inactive'}
      data-size={size}
      data-qa="segmented-control-item"
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-control font-medium transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
        isSelected
          ? 'bg-surface-panel text-ink-primary shadow'
          : 'text-ink-tertiary hover:text-ink-primary',
        segmentedItemSizeVariants({ size }),
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export default SegmentedControl;
