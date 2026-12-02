import { Link } from 'react-router-dom';
import { Play, Clock, Sparkles, Music, BarChart2 } from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import {
  practiceWeek,
  getContinuePracticingEntry,
  getRecentlyPracticed,
  getFromRepertoire,
} from '@/lib/practiceStats';
import { dayLabel } from '@/lib/practiceUtils';
import ScorePreview from '@/components/library/ScorePreview';
import AppPage from '@/components/patterns/AppPage';
import PageHeader from '@/components/patterns/PageHeader';
import EmptyState from '@/components/patterns/EmptyState';
import { Surface, StretchedSurfaceLink } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import StatusIndicator from '@/components/patterns/StatusIndicator';
import PracticeStatCard from '@/components/practice/PracticeStatCard';
import PracticeQuickLink from '@/components/practice/PracticeQuickLink';
import { Button } from '@/components/ui/button';
import { PracticeGlyph } from '@/components/brand/MusicalGlyphs';

export default function PracticeHub() {
  const scores = usePrototypeStore((s) => s.scores);
  const activities = usePrototypeStore((s) => s.practiceActivities) || [];
  const activeScores = scores.filter((s) => s.ownership !== 'trash');

  // Continue practicing — latest completed session on a live, playable score
  const continueEntry = getContinuePracticingEntry({ activities, scores });
  const continueScore = continueEntry?.score || null;

  // Dynamic dashboard list: State A (Recently Practiced from activities) vs State B (From your Repertoire)
  const recentlyPracticed = getRecentlyPracticed({
    activities,
    scores,
    excludeScoreId: continueScore?.id || null,
    limit: 4,
  });
  const starterPieces = getFromRepertoire({ scores, limit: 4 });
  const hasPracticeHistory = recentlyPracticed.hasHistory;

  // Last 7 days — consistent timeframe across all summary metrics
  const week = practiceWeek(activities);
  const thisWeekMinutes = week.totalMinutes;
  const thisWeekSessions = week.sessions;
  const thisWeekPieces = week.pieces;
  const thisWeekMarks = week.days.map((d) => d.sessions > 0);

  return (
    <AppPage size="wide" className="space-y-8" data-qa="practice-dashboard">
      {/* 1. Page Header */}
      <PageHeader
        title="Practice"
        description="A calm workspace to play, reflect, and care for your repertoire."
      />

      {/* Empty State A: 0-Score Onboarding */}
      {activeScores.length === 0 ? (
        <Surface tone="panel" padding="none">
          <EmptyState
            icon={PracticeGlyph}
            title="Welcome to Practice"
            description="Bring the sheet music you already love. Add your first score to begin playing at your own pace."
            action={
              <Button intent="primary" size="md" asChild>
                <Link to="/add-score">
                  <span>Add your first score</span>
                </Link>
              </Button>
            }
          />
        </Surface>
      ) : (
        <>
          {/* 2. Continue Practicing (Moved before stats; shown only for real played history) */}
          {continueScore && (
            <section className="space-y-3" data-qa="practice-resume-section">
              <p className="type-body-small text-ink-secondary">Continue practicing</p>
              <Surface
                interactive
                padding="md"
                className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                data-qa="practice-resume-module"
              >
                <StretchedSurfaceLink
                  to={`/score/${continueScore.id}/setup`}
                  data-qa="practice-resume-link"
                  aria-label={`Continue practicing ${continueScore.title} by ${continueScore.composer}`}
                />

                <div className="flex items-center gap-4 min-w-0 pointer-events-none">
                  <Surface radius="control" className="hidden h-16 w-24 shrink-0 overflow-hidden sm:block">
                    <ScorePreview id={continueScore.id} className="h-full w-full object-contain" />
                  </Surface>
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1.5 type-detail text-brand">
                      <Sparkles className="icon-xs" />
                      <span>Ready to continue</span>
                    </span>
                    <h2 className="truncate type-panel-title text-ink-primary mt-0.5">
                      {continueScore.title}
                    </h2>
                    <p className="truncate type-body-small text-ink-secondary mt-0.5">
                      {continueScore.composer} · Bar {continueScore.lastMeasure} · {dayLabel(continueEntry.completedAt)}
                    </p>
                  </div>
                </div>

                <div className="relative z-10 flex shrink-0 items-center gap-2 pointer-events-none">
                  <div className="pointer-events-none" aria-hidden="true">
                    <Button intent="primary" size="md" asChild tabIndex={-1}>
                      <span className="select-none">
                        <Play className="icon-sm fill-current" />
                        <span>Continue practicing</span>
                      </span>
                    </Button>
                  </div>
                  <div className="pointer-events-auto">
                    <Button intent="secondary" size="md" asChild>
                      <Link to={`/score/${continueScore.id}`}>
                        <span>Score details</span>
                      </Link>
                    </Button>
                  </div>
                </div>
              </Surface>
            </section>
          )}

          {/* 3. Practice Statistics OR First-Session Empty State */}
          {hasPracticeHistory ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-qa="practice-stat-cards">
              <PracticeStatCard
                title="Minutes Played"
                value={thisWeekMinutes}
                unit="min"
                subtitle="Last 7 days"
                icon={Clock}
              />
              <PracticeStatCard
                title="Practice Sessions"
                value={thisWeekSessions}
                subtitle="Last 7 days"
                icon={Play}
                iconFilled
              />
              <PracticeStatCard
                title="Pieces Practiced"
                value={thisWeekPieces}
                subtitle={`Last 7 days · ${activeScores.length} in repertoire`}
                icon={Music}
              />
              <PracticeStatCard
                title="Days Active"
                value={thisWeekMarks.filter(Boolean).length}
                unit="/ 7"
                subtitle="Last 7 days"
                icon={Sparkles}
              />
            </div>
          ) : (
            <Notice tone="muted" padding="lg" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="type-section-title text-ink-primary">Ready for your first session</h2>
                <p className="mt-1 type-body-small text-ink-secondary">
                  Pick any piece from your repertoire below to start practicing. Your 7-day rhythm and session log will appear once you complete a session.
                </p>
              </div>
              {starterPieces[0] && (
                <Button intent="primary" size="md" asChild className="shrink-0">
                  <Link to={`/score/${starterPieces[0].id}/setup`}>
                    <Play className="icon-sm fill-current" />
                    <span>Practice {starterPieces[0].title}</span>
                  </Link>
                </Button>
              )}
            </Notice>
          )}

          {/* 4. 2-column Content Grid: Recently Practiced (or From your Repertoire) + Weekly Rhythm */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Surface tone="panel" padding="md" className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="type-panel-title text-ink-primary" data-qa="practice-recent-heading">
                  {hasPracticeHistory ? 'Recently Practiced' : 'From your Repertoire'}
                </h2>
                {hasPracticeHistory ? (
                  <Link
                    to="/practice/history"
                    data-qa="practice-recent-context-link"
                    className="type-body-small text-brand font-medium hover:underline"
                  >
                    Practice history
                  </Link>
                ) : (
                  <Link
                    to="/library"
                    data-qa="practice-recent-context-link"
                    className="type-body-small text-brand font-medium hover:underline"
                  >
                    View all
                  </Link>
                )}
              </div>

              {hasPracticeHistory ? (
                recentlyPracticed.items.length === 0 ? (
                  <Notice tone="muted" padding="md">
                    <p className="type-body-small text-ink-secondary">
                      Your most recent session is highlighted above in Continue practicing. Other pieces you practice will appear here.
                    </p>
                  </Notice>
                ) : (
                  <Surface asChild divided border="none">
                    <div>
                      {recentlyPracticed.items.map((item) => {
                        const timeText = dayLabel(item.completedAt);
                        const metaText = item.scoreExists
                          ? item.canPractice
                            ? [item.composer, timeText].filter(Boolean).join(' · ')
                            : [item.composer, 'View only', timeText].filter(Boolean).join(' · ')
                          : ['No longer in Repertoire', timeText].filter(Boolean).join(' · ');

                        return (
                          <div key={item.activityId} className="flex items-center justify-between py-3 gap-3" data-qa="practice-recent-row">
                            <div className="flex items-center gap-3 min-w-0">
                              {item.scoreExists && item.canView ? (
                                <Surface radius="control" className="h-10 w-14 shrink-0 overflow-hidden">
                                  <ScorePreview id={item.scoreId} className="h-full w-full object-contain" />
                                </Surface>
                              ) : (
                                <Surface tone="canvas" radius="control" className="flex h-10 w-14 shrink-0 items-center justify-center">
                                  <Music className="icon-sm text-ink-tertiary" />
                                </Surface>
                              )}
                              <div className="min-w-0">
                                {item.scoreExists && item.canView ? (
                                  <Link to={`/score/${item.scoreId}`} className="block truncate type-subsection text-ink-primary hover:text-brand">
                                    {item.title}
                                  </Link>
                                ) : (
                                  <p className="truncate type-subsection text-ink-primary">{item.title}</p>
                                )}
                                <p className="truncate type-body-small text-ink-secondary">{metaText}</p>
                              </div>
                            </div>

                            {item.canPractice ? (
                              <Button intent="subtle" size="xs" asChild className="shrink-0">
                                <Link to={`/score/${item.scoreId}/setup`}>
                                  <Play className="icon-xs fill-current" />
                                  <span>Practice</span>
                                </Link>
                              </Button>
                            ) : (
                              <span className="shrink-0 type-metadata text-ink-tertiary">
                                {item.scoreExists ? 'View only' : 'Removed'}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </Surface>
                )
              ) : starterPieces.length === 0 ? (
                <Notice tone="muted" padding="md">
                  <p className="type-body-small text-ink-secondary">
                    Shared view-only scores in your Repertoire cannot be practiced directly. Add a score you own to start a session.
                  </p>
                </Notice>
              ) : (
                <Surface asChild divided border="none">
                  <div>
                    {starterPieces.map((s) => (
                      <div key={s.id} className="flex items-center justify-between py-3 gap-3" data-qa="practice-recent-row">
                        <div className="flex items-center gap-3 min-w-0">
                          <Surface radius="control" className="h-10 w-14 shrink-0 overflow-hidden">
                            <ScorePreview id={s.id} className="h-full w-full object-contain" />
                          </Surface>
                          <div className="min-w-0">
                            <Link to={`/score/${s.id}`} className="block truncate type-subsection text-ink-primary hover:text-brand">
                              {s.title}
                            </Link>
                            <p className="truncate type-body-small text-ink-secondary">{s.composer}</p>
                          </div>
                        </div>

                        <Button intent="subtle" size="xs" asChild className="shrink-0">
                          <Link to={`/score/${s.id}/setup`}>
                            <Play className="icon-xs fill-current" />
                            <span>Practice</span>
                          </Link>
                        </Button>
                      </div>
                    ))}
                  </div>
                </Surface>
              )}
            </Surface>

            <Surface tone="panel" padding="md" className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="type-panel-title text-ink-primary">Weekly Rhythm</h2>
                <span className="type-body-small text-ink-secondary">Last 7 days</span>
              </div>

              <Notice tone="muted" padding="md" className="flex justify-between items-center p-4">
                {week.days.map((d, i) => (
                  <div key={d.key} className="flex flex-col items-center gap-2">
                    <StatusIndicator
                      dot
                      tone={thisWeekMarks[i] ? 'brand' : 'muted'}
                      className="h-3 w-3"
                    />
                    <span className="type-metadata font-medium text-ink-secondary">{d.label}</span>
                  </div>
                ))}
              </Notice>

              <p className="type-body-small text-ink-secondary">
                {hasPracticeHistory ? (
                  <>
                    You have spent <span className="font-semibold text-ink-primary">{thisWeekMinutes} practice minutes</span> across{' '}
                    <span className="font-semibold text-ink-primary">{thisWeekSessions} {thisWeekSessions === 1 ? 'session' : 'sessions'}</span> in the last 7 days.
                  </>
                ) : (
                  'Your daily cadence across the last 7 days will fill in calmly as you complete sessions.'
                )}
              </p>
            </Surface>
          </div>

          {/* 5. Practice History & Progress Quick Links */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" data-qa="practice-quick-links">
            <PracticeQuickLink
              to="/practice/history"
              icon={Clock}
              title="Practice history"
              description="Review past sessions and practice notes."
            />
            <PracticeQuickLink
              to="/practice/progress"
              icon={BarChart2}
              title="Progress & insights"
              description="See trends across your playing over time."
            />
          </div>
        </>
      )}
    </AppPage>
  );
}
