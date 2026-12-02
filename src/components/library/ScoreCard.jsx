import { Link } from 'react-router-dom';
import { Play, Star, Lock } from 'lucide-react';
import ScorePreview from './ScorePreview';
import { getPermissions } from '@/stores/prototypeStore';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const ownershipLabel = {
  shared: (s) => `Shared by ${s.sharedBy}`,
  saved: () => 'Saved',
  mine: () => null,
};

/**
 * ScoreCard — Repertoire grid item with distinct score details navigation and quick Practice action.
 * Enforces minimum 44x44px touch wrappers for checkboxes on touch devices while preserving planar Design System framing.
 */
export default function ScoreCard({ score, selected = false, onToggleSelect, selectionMode = false }) {
  if (!score) return null;

  const isPlayed = score.lastPlayed && score.lastPlayed !== 'never';
  const sharedText = ownershipLabel[score.ownership]?.(score);
  const perms = getPermissions(score);
  const showCheckboxAlways = Boolean(selectionMode || selected);

  return (
    <div
      data-qa="score-card"
      data-score-id={score.id}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-container border border-line-subtle/50 bg-surface-panel transition-all duration-300 hover:border-brand/40 hover:shadow-xl hover:shadow-brand/5 select-none',
        selected && 'border-brand ring-2 ring-brand'
      )}
    >
      {/* Primary Card Navigation Link or Selection Surface */}
      {selectionMode && onToggleSelect ? (
        <button
          type="button"
          onClick={() => onToggleSelect(score.id)}
          data-qa="score-card-select-surface"
          aria-pressed={Boolean(selected)}
          aria-label={`${selected ? 'Deselect' : 'Select'} ${score.title} by ${score.composer}`}
          className="absolute inset-0 z-10 rounded-container cursor-pointer focus:outline-none focus:ring-1 focus:ring-brand focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand"
        />
      ) : (
        <Link
          to={`/score/${score.id}`}
          data-qa="score-card-link"
          className="absolute inset-0 z-0 rounded-container focus:outline-none focus:ring-1 focus:ring-brand focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand"
          aria-label={`Open score details: ${score.title} by ${score.composer}`}
        />
      )}

      {/* Safe Non-Cropping Notation Preview Zone */}
      <div
        data-qa="score-card-visual"
        className="relative aspect-[4/3] w-full overflow-hidden border-b border-line-subtle/50 bg-surface-canvas p-2 pointer-events-none"
      >
        <ScorePreview
          id={score.id}
          className="h-full w-full object-contain rounded-control border border-line-subtle/40"
        />

        {/* Top Left Ownership Badge */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 z-20 pointer-events-none">
          {sharedText && (
            <span className="rounded-control bg-surface-panel px-2 py-0.5 type-metadata text-ink-secondary border border-line-subtle">
              {sharedText}
            </span>
          )}
        </div>

        {/* Top Right Favorite & Progressive-Disclosure Checkbox */}
        <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5 z-20 pointer-events-none">
          {score.favorite && (
            <span
              data-qa="score-card-favorite"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-panel border border-line-subtle"
              aria-label="Favorited"
            >
              <Star className="icon-xs fill-brand text-brand" />
            </span>
          )}
          {onToggleSelect && (
            <div
              onClick={(e) => {
                e.stopPropagation();
              }}
              className={cn(
                'items-center justify-center min-h-control-xl min-w-control-xl md:min-h-0 md:min-w-0 md:p-1.5 transition-opacity duration-150',
                showCheckboxAlways
                  ? 'flex opacity-100 pointer-events-auto'
                  : 'hidden md:flex md:opacity-0 md:pointer-events-none md:group-hover:opacity-100 md:group-hover:pointer-events-auto md:group-focus-within:opacity-100 md:group-focus-within:pointer-events-auto'
              )}
            >
              <Checkbox
                checked={selected}
                onCheckedChange={() => onToggleSelect(score.id)}
                aria-label={`Select ${score.title}`}
                data-qa="score-card-checkbox"
                className="bg-surface-panel"
              />
            </div>
          )}
        </div>
      </div>

      {/* Card Content & Musical Metadata */}
      <div className="flex flex-1 flex-col justify-between p-4 space-y-3 pointer-events-none">
        <div>
          <h3
            data-qa="score-card-title"
            className="truncate type-panel-title text-ink-primary transition-colors group-hover:text-brand"
          >
            {score.title}
          </h3>
          <p
            data-qa="score-card-composer"
            className="truncate type-body-small text-ink-secondary mt-0.5"
          >
            {score.composer}
          </p>
        </div>

        {/* Practice Status & Explicit Practice CTA */}
        <div
          data-qa="score-card-status"
          className="pt-2.5 border-t border-line-subtle/50 flex items-center justify-between gap-2"
        >
          <div className="min-w-0 flex-1">
            <p data-qa="score-card-value-label" className="type-detail text-ink-tertiary">
              {isPlayed ? 'Last practiced' : 'Status'}
            </p>
            <p data-qa="score-card-value" className="type-body-small font-medium text-ink-primary truncate mt-0.5">
              {isPlayed
                ? `Played ${score.lastPlayed}${score.lastMeasure > 1 ? ` · Bar ${score.lastMeasure}` : ''}`
                : 'Not played yet'}
            </p>
          </div>

          <div
            className={cn(
              'relative shrink-0',
              selectionMode ? 'z-0 pointer-events-none' : 'z-10 pointer-events-auto'
            )}
          >
            {perms.canPractice ? (
              <Button intent="subtle" size="xs" asChild data-qa="score-card-play">
                <Link
                  to={`/score/${score.id}/setup`}
                  aria-label={`Practice ${score.title}`}
                  tabIndex={selectionMode ? -1 : undefined}
                  aria-hidden={selectionMode ? true : undefined}
                >
                  <Play className="icon-xs fill-current" />
                  <span>Practice</span>
                </Link>
              </Button>
            ) : (
              <span className="inline-flex items-center gap-1 type-metadata text-ink-tertiary">
                <Lock className="icon-xs" />
                <span>View only</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
