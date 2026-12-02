import { Link } from 'react-router-dom';
import { Play, Clock, Sparkles, Music, BarChart2 } from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import {
  practiceWeek,
  getRecentlyPracticed,
  getFromRepertoire,
} from '@/lib/practiceStats';
import { dayLabel } from '@/lib/practiceUtils';
import ScorePreview from '@/components/library/ScorePreview';
import AppPage from '@/components/patterns/AppPage';
import PageHeader from '@/components/patterns/PageHeader';
import EmptyState from '@/components/patterns/EmptyState';
import { Surface } from '@/components/patterns/Surface';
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

  // Dynamic dashboard list: Recently Practiced (from activities) vs From your Repertoire
  const recentlyPracticed = getRecentlyPracticed({
    activities,
    scores,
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

      {/* Empty State A: 0 Active Scores AND 0 Practice History */}
      {activeScores.length === 0 && !hasPracticeHistory ? (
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
          {/* 2. Practice Statistics (when history exists) OR Contextual Guidance */}
          {hasPracticeHistory ? (
            <>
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

              {activeScores.length === 0 && (
                <Notice tone="muted" padding="lg" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" data-qa="practice-no-scores-with-history-notice">
                  <div>
                    <h2 className="type-section-title text-ink-primary">Your repertoire is currently empty</h2>
                    <p className="mt-1 type-body-small text-ink-secondary">
                      Your past practice history stays visible below. Add a score whenever you are ready to play again.
                    </p>
                  </div>
                  <Button intent="primary" size="md" asChild className="shrink-0">
                    <Link to="/add-score">
                      <span>Add your first score</span>
                    </Link>
                  </Button>
                </Notice>
              )}
            </>
          ) : starterPieces.length > 0 ? (
            <Notice tone="muted" padding="lg" data-qa="practice-first-session-notice">
              <h2 className="type-section-title text-ink-primary">Ready for your first session</h2>
              <p className="mt-1 type-body-small text-ink-secondary">
                Choose any score from your Repertoire below to start practicing. Your 7-day rhythm and session log will fill in once you finish a session.
              </p>
            </Notice>
          ) : (
            <Notice tone="muted" padding="lg" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" data-qa="practice-no-playable-notice">
              <div>
                <h2 className="type-section-title text-ink-primary">No playable scores available yet</h2>
                <p className="mt-1 type-body-small text-ink-secondary">
                  None of the scores currently in your Repertoire include practice permission. Add a score of your own or ask a score owner for practice access to begin.
                </p>
              </div>
              <Button intent="primary" size="md" asChild className="shrink-0">
                <Link to="/add-score">
                  <span>Add score</span>
                </Link>
              </Button>
            </Notice>
          )}

          {/* 3. 2-column Content Grid: Recently Practiced (or From your Repertoire) + Weekly Rhythm */}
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
              ) : starterPieces.length === 0 ? (
                <Notice tone="muted" padding="md">
                  <p className="type-body-small text-ink-secondary">
                    No playable scores are available in your Repertoire yet. Add a score of your own or request practice access from an owner.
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
