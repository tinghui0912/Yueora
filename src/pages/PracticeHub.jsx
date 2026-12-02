import { Link } from 'react-router-dom';
import { Play, Clock, Sparkles, Music, BarChart2 } from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { practiceWeek } from '@/lib/practiceStats';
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
  const myActivities = activities.filter((a) => a.ownerId === 'you');

  // Continue practicing — most recently played piece with bar progress
  const playedScores = activeScores.filter((s) => s.lastPlayed && s.lastPlayed !== 'never');
  const continueScore = playedScores.length > 0
    ? [...playedScores].sort((a, b) => {
        const order = { today: -1, yesterday: 0, '2 days ago': 1, '3 days ago': 2, '4 days ago': 3, '5 days ago': 4, 'last week': 5 };
        return (order[a.lastPlayed] ?? 50) - (order[b.lastPlayed] ?? 50);
      })[0]
    : null;

  // Recent repertoire pieces for quick session launch
  const recentPieces = activeScores.slice(0, 4);

  // Last 7 days — consistent timeframe across all summary metrics
  const week = practiceWeek(activities);
  const thisWeekMinutes = week.totalMinutes;
  const thisWeekSessions = week.sessions;
  const thisWeekPieces = week.pieces;
  const thisWeekMarks = week.days.map((d) => d.sessions > 0);
  const hasPracticeHistory = myActivities.length > 0;

  return (
    <AppPage size="wide" className="space-y-8" data-qa="practice-dashboard">
      {/* 1. Page Header */}
      <PageHeader
        title="Practice"
        description="A calm workspace to play, reflect, and care for your repertoire."
        secondaryAction={
          <Button intent="secondary" size="md" asChild>
            <Link to="/library">
              <span>Browse Repertoire</span>
            </Link>
          </Button>
        }
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/add-score">
              <span>Add score</span>
            </Link>
          </Button>
        }
      />

      {/* Empty State A: 0-Score Onboarding */}
      {activeScores.length === 0 ? (
        <Surface tone="panel" padding="none">
          <EmptyState
            icon={PracticeGlyph}
            title="Welcome to Practice"
            description="Bring the sheet music you already love. Add your first score to begin playing at your own pace."
            action={
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button intent="primary" size="md" asChild>
                  <Link to="/add-score">
                    <span>Add your first score</span>
                  </Link>
                </Button>
                <Button intent="secondary" size="md" asChild>
                  <Link to="/library">
                    <span>Browse Repertoire</span>
                  </Link>
                </Button>
              </div>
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
                      {continueScore.composer} · Bar {continueScore.lastMeasure} · Last played {continueScore.lastPlayed}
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
              {recentPieces[0] && (
                <Button intent="primary" size="md" asChild className="shrink-0">
                  <Link to={`/score/${recentPieces[0].id}/setup`}>
                    <Play className="icon-sm fill-current" />
                    <span>Practice {recentPieces[0].title}</span>
                  </Link>
                </Button>
              )}
            </Notice>
          )}

          {/* 4. 2-column Content Grid: Recent Repertoire + Weekly Rhythm */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Surface tone="panel" padding="md" className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="type-panel-title text-ink-primary" data-qa="practice-recent-heading">Recent Repertoire</h2>
                <Link to="/library" className="type-body-small text-brand font-medium hover:underline">
                  View all ({activeScores.length})
                </Link>
              </div>

              <Surface asChild divided border="none">
                <div>
                  {recentPieces.map((s) => (
                    <div key={s.id} className="flex items-center justify-between py-3 gap-3">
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
