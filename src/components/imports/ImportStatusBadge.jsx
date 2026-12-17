import React from 'react';
import { cva } from 'class-variance-authority';

const importStatusVariants = cva('type-label', {
  variants: {
    status: {
      processing: 'text-brand',
      needs_review: 'text-warning',
      failed: 'text-danger',
      completed: 'text-success',
    },
    shrink: {
      on: 'shrink-0',
      off: '',
    },
  },
  defaultVariants: {
    status: 'processing',
    shrink: 'off',
  },
});

const STATUS_LABELS = {
  processing: 'Processing',
  needs_review: 'Needs review',
  failed: 'Import failed',
  completed: 'Completed',
};

/**
 * ImportStatusBadge — Plain colored status text indicator shared across Imports list and detail views.
 */
export default function ImportStatusBadge({ status, shrink = false }) {
  const safeStatus = STATUS_LABELS[status] ? status : 'processing';
  return (
    <span
      data-qa="import-status-text"
      data-status={safeStatus}
      className={importStatusVariants({ status: safeStatus, shrink: shrink ? 'on' : 'off' })}
    >
      {STATUS_LABELS[safeStatus]}
    </span>
  );
}
