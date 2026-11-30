import React from 'react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

/**
 * StatusIndicator — canonical status badge or dot indicator.
 * Reuses Badge variants for pill tones ('neutral' | 'brand' | 'danger')
 * and supports compact dot mode ('brand' | 'neutral' | 'muted' | 'danger').
 */
const PILL_VARIANT = /** @type {const} */ ({
  neutral: 'secondary',
  brand: 'brand',
  danger: 'danger',
});

const DOT_TONES = {
  brand: 'bg-brand',
  neutral: 'bg-ink-primary',
  muted: 'bg-line-strong',
  danger: 'bg-danger',
};

export default function StatusIndicator({
  tone = 'neutral',
  label = '',
  className = '',
  pulse = false,
  dot = false,
}) {
  if (dot) {
    return (
      <span
        aria-hidden={!label ? 'true' : undefined}
        aria-label={label || undefined}
        className={cn(
          'inline-block h-2 w-2 shrink-0 rounded-full',
          DOT_TONES[tone] || DOT_TONES.brand,
          pulse && 'animate-pulse',
          className
        )}
      />
    );
  }

  return (
    <Badge
      asChild
      variant={PILL_VARIANT[tone] || 'secondary'}
      className={cn('gap-1.5 rounded-full type-body-small font-medium', className)}
    >
      <span>
        {pulse && <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />}
        {label}
      </span>
    </Badge>
  );
}