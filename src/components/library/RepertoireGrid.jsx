import React from 'react';
import { cn } from '@/lib/utils';

/**
 * RepertoireGrid — Container-query driven responsive grid for music score collections.
 * Adapts column count from 1 to 4 based on actual container width (500px / 760px / 1020px)
 * rather than raw browser viewport breakpoints.
 */
export function RepertoireGrid({ className = '', children = null, ...props }) {
  return (
    <div className="repertoire-grid-container w-full">
      <div
        className={cn('repertoire-grid', className)}
        data-qa="repertoire-grid"
        {...props}
      >
        {children}
      </div>
    </div>
  );
}

export default RepertoireGrid;
