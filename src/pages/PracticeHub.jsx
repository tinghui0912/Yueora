import { Link } from 'react-router-dom';
import { Play, Clock, Sparkles, Music } from 'lucide-react';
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

      {/* State A: No Scores & No Practice History */}
      {!hasPracticeHistory && activeScores.length === 0 ? (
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
      ) : !hasPracticeHistory ? (
        starterPieces.length > 0 ? (
          /* State B: Has Playable Scores, No Practice History — Guide first practice without empty analytics */
          <div className="space-y-6">
            <Notice tone="muted" padding="lg" data-qa="practice-first-session-notice">
              <h2 className="type-section-title text-ink-primary">Ready for your first session</h2>
              <p className="mt-1 type-body-small text-ink-secondary">
                Choose any score from your Repertoire below to start practicing. Your 7-day rhythm and session log will appear once you complete a session.
              </p>
            </Notice>

            <Surface tone="panel" padding="md" className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="type-panel-title text-ink-primary" data-qa="practice-recent-heading">
                  From your Repertoire
                </h2>
                <Link
                  to="/library"
                  data-qa="practice-recent-context-link"
                  className="type-body-small text-brand font-medium hover:underline"
                >
                  View all
                </Link>
              </div>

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
            </Surface>
          </div>
        ) : (
          /* Existing Repertoire, Non-Playable Only & No Practice History — Single clear explanation, zero empty charts */
          <Surface tone="panel" padding="md" className="space-y-4" data-qa="practice-no-playable-notice">
            <div className="flex items-center justify-between">
              <h2 className="type-panel-title text-ink-primary" data-qa="practice-recent-heading">
                From your Repertoire
              </h2>
              <Link
                to="/library"
                data-qa="practice-recent-context-link"
                className="type-body-small text-brand font-medium hover:underline"
              >
                View all
              </Link>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-1">
              <div>
                <h3 className="type-section-title text-ink-primary">No playable scores available yet</h3>
                <p className="mt-1 type-body-small text-ink-secondary">
                  None of the scores in your Repertoire include practice permission. Add a score of your own or ask a score owner for practice access to begin.
                </p>
              </div>
              <Button intent="primary" size="md" asChild className="shrink-0">
                <Link to="/add-score">
                  <span>Add score</span>
                </Link>
              </Button>
            </div>
          </Surface>
        )
      ) : (
        /* State C: Has Practice History — Full analytics, Recently Practiced, Weekly Rhythm, and Progress & insights */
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Surface tone="panel" padding="md" className="space-y-4" data-qa="practice-recent-panel">
              <div className="flex flex-wrap items-center justify-between gap-2" data-qa="practice-recent-header">
                <h2 className="type-panel-title text-ink-primary" data-qa="practice-recent-heading">
                  Recently Practiced
                </h2>
                <Link
                  to="/practice/history"
                  data-qa="practice-history-link"
                  className="shrink-0 type-body-small text-brand font-medium hover:underline"
                >
                  Practice history
                </Link>
              </div>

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
            </Surface>

            <Surface tone="panel" padding="md" className="space-y-5" data-qa="practice-weekly-rhythm-panel">
              <div className="flex flex-wrap items-baseline justify-between gap-2" data-qa="practice-weekly-rhythm-header">
                <div className="min-w-0">
                  <h2 className="type-panel-title text-ink-primary" data-qa="practice-weekly-rhythm-heading">
                    Weekly Rhythm
                  </h2>
                  <p className="type-caption text-ink-tertiary">Last 7 days</p>
                </div>
                <Link
                  to="/practice/progress"
                  data-qa="practice-progress-link"
                  className="shrink-0 type-body-small text-brand font-medium hover:underline"
                >
                  Progress &amp; insights
                </Link>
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
                {thisWeekSessions > 0 ? (
                  <>
                    You have spent <span className="font-semibold text-ink-primary">{thisWeekMinutes} practice minutes</span> across{' '}
                    <span className="font-semibold text-ink-primary">{thisWeekSessions} {thisWeekSessions === 1 ? 'session' : 'sessions'}</span> in the last 7 days.
                  </>
                ) : (
                  'No sessions logged in the last 7 days — your earlier sessions remain saved in Practice history.'
                )}
              </p>
            </Surface>
          </div>
        </>
      )}
    </AppPage>
  );
}
