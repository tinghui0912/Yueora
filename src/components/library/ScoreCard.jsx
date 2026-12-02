import { Link } from 'react-router-dom';
import { Play, Star, Lock } from 'lucide-react';
import ScorePreview from './ScorePreview';
import { getPermissions } from '@/stores/prototypeStore';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const getProvenanceLabel = (score, showSavedBadge) => {
  if (!score) return null;
  if (score.ownership === 'shared') {
    return score.sharedBy ? `Shared by ${score.sharedBy}` : 'Shared score';
  }
  if (score.ownership === 'saved' && showSavedBadge) {
    return 'Saved';
  }
  return null;
};

/**
 * ScoreProvenanceBadge — Low-saturation warm brand-tinted neutral badge for Saved / Shared provenance.
 * Keeps provenance compact and secondary across both Grid and List Repertoire views.
 */
export function ScoreProvenanceBadge({ score, showSaved = true }) {
  const provenanceText = getProvenanceLabel(score, showSaved);
  if (!provenanceText) return null;

  return (
    <span
      data-qa="score-card-provenance-badge"
      className="inline-flex max-w-full items-center truncate rounded-control border border-brand/20 bg-brand-soft px-2 py-0.5 type-detail font-medium text-brand-soft-foreground"
    >
      {provenanceText}
    </span>
  );
}

/**
 * ScoreCard — Repertoire grid item with distinct score details navigation and quick Practice action.
 * Enforces minimum 44x44px touch wrappers for checkboxes on touch devices while preserving planar Design System framing.
 */
export default function ScoreCard({
  score,
  selected = false,
  onToggleSelect,
  selectionMode = false,
  showSavedBadge = true,
}) {
  if (!score) return null;

  const isPlayed = score.lastPlayed && score.lastPlayed !== 'never';
  const perms = getPermissions(score);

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

        {/* Top Left Ownership / Provenance Badge */}
        <div className="absolute top-3 left-3 right-14 flex flex-wrap gap-1.5 z-20 pointer-events-none">
          <ScoreProvenanceBadge score={score} showSaved={showSavedBadge} />
        </div>

        {/* Top Right Area — reserved exclusively for explicit selection mode Checkbox */}
        {selectionMode && onToggleSelect && (
          <div className="absolute top-1.5 right-1.5 flex items-center z-20 pointer-events-none">
            <div
              onClick={(e) => {
                e.stopPropagation();
              }}
              className="flex min-h-control-xl min-w-control-xl md:min-h-0 md:min-w-0 md:p-1.5 items-center justify-center pointer-events-auto"
            >
              <Checkbox
                checked={selected}
                onCheckedChange={() => onToggleSelect(score.id)}
                aria-label={`Select ${score.title}`}
                data-qa="score-card-checkbox"
                className="bg-surface-panel"
              />
            </div>
          </div>
        )}
      </div>

      {/* Card Content & Musical Metadata */}
      <div className="flex flex-1 flex-col justify-between p-4 space-y-3 pointer-events-none">
        <div>
          <div className="flex items-center gap-1.5 min-w-0">
            <h3
              data-qa="score-card-title"
              className="min-w-0 truncate type-panel-title text-ink-primary transition-colors group-hover:text-brand"
            >
              {score.title}
            </h3>
            {score.favorite && (
              <Star
                data-qa="score-card-favorite"
                className="icon-xs fill-brand text-brand shrink-0"
                role="img"
                aria-label="Favorited"
              />
            )}
          </div>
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
              <Button intent="secondary" size="xs" asChild data-qa="score-card-play">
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
