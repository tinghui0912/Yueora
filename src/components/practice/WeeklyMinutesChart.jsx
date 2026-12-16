import React from 'react';

/**
 * WeeklyMinutesChart — practice duration histogram using canonical brand and neutral bars.
 * Accepts either 7-day `days` or multi-week `items` buckets with `minutes` and `isCurrent`/`isToday`.
 */
export default function WeeklyMinutesChart({ days = [], items, max = 1 }) {
  const entries = items || days;
  return (
    <div className="mt-3 border-y border-line-subtle py-5" data-qa="practice-minutes-chart">
      <div className="flex h-40 items-end justify-between gap-2">
        {entries.map((d, i) => (
          <div key={d.key ?? i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className="type-metadata tabular-nums text-ink-tertiary">
              {d.minutes > 0 ? d.minutes : ''}
            </span>
            <div
              className={`w-full rounded-t-control transition-colors ${
                (d.isCurrent ?? d.isToday) ? 'bg-brand' : 'bg-neutral-muted hover:bg-neutral-hover'
              }`}
              style={{ height: `${(d.minutes / max) * 100}%`, minHeight: d.minutes > 0 ? 3 : 0 }}
            />
            <span
              className="type-metadata font-medium text-ink-secondary text-center"
              title={d.rangeLabel || d.label}
              data-qa="practice-minutes-chart-label"
            >
              {d.shortLabel ? (
                <>
                  <span className="hidden sm:inline">{d.label}</span>
                  <span className="sm:hidden">{d.shortLabel}</span>
                </>
              ) : (
                d.label
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
