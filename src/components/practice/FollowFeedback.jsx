import { SkipForward } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Presentation language mapping for listening / recognition state.
 * Yueora separates internal engine signals from user-facing language:
 * No red 'wrong', no grading, no judgement.
 */
const STATUS_PRESENTATION = {
  waiting: {
    label: 'Listening for note…',
    tone: 'text-ink-secondary',
    dot: 'bg-ink-tertiary',
  },
  matched: {
    label: 'Following your phrasing',
    tone: 'text-brand',
    dot: 'bg-brand',
  },
  wrong: {
    label: 'Take your time — Yueora is waiting here',
    tone: 'text-ink-secondary',
    dot: 'bg-ink-tertiary',
  },
  skipped: {
    label: 'Advancing phrase',
    tone: 'text-ink-secondary',
    dot: 'bg-ink-tertiary',
  },
};

/**
 * FollowFeedback: Non-judgmental practice companion.
 * Follows the musician's pace without evaluation, grading, or red/green correction cues.
 * Internal recognition telemetry is kept out of normal musician UI.
 */
export default function FollowFeedback({
  current,
  status,
  matched: _matched = 0,
  skipped: _skipped = 0,
  paused = false,
  showSimulator = false,
  onResolve,
}) {
  const currentPresentation = STATUS_PRESENTATION[status] || STATUS_PRESENTATION.waiting;

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-3 text-center sm:flex-row sm:justify-between sm:text-left">
      {/* Current note & calm state */}
      <div className="flex items-center gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-container border border-line-subtle bg-surface-panel">
          <span className="type-section-title font-medium text-ink-primary">{current}</span>
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${paused ? 'bg-ink-tertiary' : currentPresentation.dot}`}
              aria-hidden="true"
            />
            <p className={`type-label font-medium ${paused ? 'text-ink-secondary' : currentPresentation.tone}`}>
              {paused ? 'Session paused' : currentPresentation.label}
            </p>
          </div>
          <p className="mt-0.5 type-detail text-ink-secondary">
            {paused ? 'Press Space or Resume when ready' : 'Listening quietly at your natural tempo'}
          </p>
        </div>
      </div>

      {/* Developer / verification controls — hidden in normal musician view */}
      {showSimulator && onResolve && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 opacity-60 hover:opacity-100 transition-opacity">
          <span className="type-caption text-ink-tertiary mr-1 font-mono">Dev:</span>
          <Button
            type="button"
            intent="secondary"
            size="xs"
            onClick={() => onResolve('matched')}
            disabled={paused}
          >
            Play ({current})
          </Button>
          <Button
            type="button"
            intent="secondary"
            size="xs"
            onClick={() => onResolve('wrong')}
            disabled={paused}
          >
            Different pitch
          </Button>
          <Button
            type="button"
            intent="quiet"
            size="xs"
            onClick={() => onResolve('skipped')}
            disabled={paused}
          >
            <SkipForward className="icon-xs" />
            <span>Advance</span>
          </Button>
        </div>
      )}
    </div>
  );
}
