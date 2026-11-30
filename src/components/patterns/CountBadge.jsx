import React from 'react';
import { Badge } from '@/components/ui/badge';

const TONE_VARIANT = /** @type {const} */ ({
  informational: 'secondary',
  attention: 'default',
  danger: 'destructive',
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
      shape="counter"
    >
      <span ref={ref} data-qa="count-badge" data-tone={tone} className={className} {...props}>
        {children}
      </span>
    </Badge>
  );
});

export default CountBadge;
