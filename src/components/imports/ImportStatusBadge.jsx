import React from 'react';
import StatusIndicator from '@/components/patterns/StatusIndicator';

const STATUS_META = {
  processing: { tone: 'brand', label: 'Processing', pulse: true },
  needs_review: { tone: 'neutral', label: 'Needs review', pulse: false },
  failed: { tone: 'danger', label: 'Import failed', pulse: false },
  completed: { tone: 'brand', label: 'Completed', pulse: false },
};

/**
 * ImportStatusBadge — Canonical import/recognition status pill shared across Imports list and detail views.
 */
export default function ImportStatusBadge({ status, shrink = false }) {
  const meta = STATUS_META[status] || STATUS_META.processing;
  return (
    <StatusIndicator
      tone={meta.tone}
      label={meta.label}
      pulse={meta.pulse}
      className={shrink ? 'shrink-0' : ''}
    />
  );
}
