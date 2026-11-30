import React from 'react';

/**
 * WeeklyMinutesChart — 7-day practice duration histogram using canonical brand and neutral bars.
 */
export default function WeeklyMinutesChart({ days = [], max = 1 }) {
  return (
    <div className="mt-3 border-y border-line-subtle py-5">
      <div className="flex h-40 items-end justify-between gap-2">
        {days.map((d, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-1">
            <span className="type-metadata tabular-nums text-ink-secondary/70">
              {d.minutes > 0 ? d.minutes : ''}
            </span>
            <div
              className={`w-full rounded-t-control transition-colors ${
                d.isToday ? 'bg-brand' : 'bg-neutral-muted hover:bg-neutral-hover'
              }`}
              style={{ height: `${(d.minutes / max) * 100}%`, minHeight: d.minutes > 0 ? 3 : 0 }}
            />
            <span className="type-metadata font-medium text-ink-secondary">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
