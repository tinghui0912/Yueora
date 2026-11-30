import React from 'react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

const TONE_VARIANT = /** @type {const} */ ({
  informational: 'secondary',
  attention: 'brand',
  danger: 'danger',
});

/**
 * @typedef {React.HTMLAttributes<HTMLSpanElement> & {
 *   tone?: 'informational' | 'attention' | 'danger';
 *   children: React.ReactNode;
 * }} CountBadgeProps
 */

/** @type {React.ForwardRefExoticComponent<CountBadgeProps & React.RefAttributes<HTMLSpanElement>>} */
export const CountBadge = React.forwardRef(function CountBadge(
  { className = '', tone = 'informational', children, ...props },
  ref
) {
  return (
    <Badge
      asChild
      variant={TONE_VARIANT[tone] || 'secondary'}
      className={cn(
        'h-5 min-w-5 justify-center rounded-full px-1.5 py-0 type-caption normal-case tracking-normal leading-none tabular-nums select-none',
        className
      )}
    >
      <span ref={ref} data-qa="count-badge" data-tone={tone} {...props}>
        {children}
      </span>
    </Badge>
  );
});

export default CountBadge;
