import { Link } from 'react-router-dom';
import { Play, Clock, Sparkles, Music, BarChart2 } from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { practiceWeek } from '@/lib/practiceStats';
import ScorePreview from '@/components/library/ScorePreview';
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

  // Pick up where you left off — most recently played score
  const playedScores = activeScores.filter((s) => s.lastPlayed && s.lastPlayed !== 'never');
  const continueScore = playedScores.length > 0
    ? [...playedScores].sort((a, b) => {
        const order = { today: -1, yesterday: 0, '2 days ago': 1, '3 days ago': 2, '4 days ago': 3, '5 days ago': 4, 'last week': 5 };
        return (order[a.lastPlayed] ?? 50) - (order[b.lastPlayed] ?? 50);
      })[0]
    : null;

  // Recent active pieces for quick dashboard access
  const recentPieces = activeScores.slice(0, 4);

  // This week — reflective practice stats
  const week = practiceWeek(activities);
  const thisWeekMinutes = week.totalMinutes;
  const thisWeekSessions = week.sessions;
  const thisWeekPieces = week.pieces;
  const thisWeekMarks = week.days.map((d) => d.sessions > 0);

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-8" data-qa="practice-dashboard">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="type-page-title text-ink-primary">Practice Dashboard</h1>
          <p className="mt-1 type-body text-ink-tertiary">
            A calm space to play, reflect, and maintain your repertoire
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button intent="secondary" size="md" asChild>
            <Link to="/library">
              <span>Browse Repertoire</span>
            </Link>
          </Button>
          <Button intent="primary" size="md" asChild>
            <Link to="/add-score">
              <span>Add score</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* 4-column StatCards row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-qa="practice-stat-cards">
        <PracticeStatCard
          title="Minutes Played"
          value={thisWeekMinutes}
          unit="min"
          subtitle="This week in music"
          icon={Clock}
        />
        <PracticeStatCard
          title="Calm Sessions"
          value={thisWeekSessions}
          subtitle="Across 7 days"
          icon={Play}
          iconClassName="fill-current"
        />
        <PracticeStatCard
          title="Active Pieces"
          value={thisWeekPieces}
          subtitle={`${activeScores.length} total in repertoire`}
          icon={Music}
        />
        <PracticeStatCard
          title="Days Active"
          value={thisWeekMarks.filter(Boolean).length}
          unit="/ 7"
          subtitle="Weekly playing rhythm"
          icon={Sparkles}
        />
      </div>

      {/* Hero Resume Module */}
      {continueScore && (
        <section className="space-y-3" data-qa="practice-resume-section">
          <p className="type-body-small text-ink-secondary">Pick up where you left off</p>
          <Surface
            interactive
            padding="md"
            className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
            data-qa="practice-resume-module"
          >
            {/* Semantic Stretched Link so clicking the resume module anywhere launches practice setup */}
            <StretchedSurfaceLink
              to={`/score/${continueScore.id}/setup`}
              data-qa="practice-resume-link"
              aria-label={`Resume playing ${continueScore.title} by ${continueScore.composer}`}
            />

            <div className="flex items-center gap-4 min-w-0 pointer-events-none">
              <Surface radius="control" className="hidden h-16 w-24 shrink-0 overflow-hidden sm:block">
                <ScorePreview id={continueScore.id} className="h-full w-full object-cover" />
              </Surface>
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 type-detail text-brand">
                  <Sparkles className="icon-xs" />
                  <span>Ready to play</span>
                </span>
                <h2 className="truncate type-panel-title text-ink-primary mt-0.5">
                  {continueScore.title}
                </h2>
                <p className="truncate type-body-small text-ink-secondary mt-0.5">
                  {continueScore.composer} · Continue from bar {continueScore.lastMeasure} · Played {continueScore.lastPlayed}
                </p>
              </div>
            </div>

            <div className="relative z-10 flex shrink-0 items-center gap-2 pointer-events-none">
              <div className="pointer-events-none" aria-hidden="true">
                <Button intent="primary" size="md" asChild tabIndex={-1}>
                  <span className="select-none">
                    <Play className="icon-sm fill-current" />
                    <span>Resume playing</span>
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

      {/* 2-column Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Recent Pieces */}
        <Surface tone="panel" padding="md" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="type-panel-title text-ink-primary" data-qa="practice-recent-heading">Recent Repertoire</h2>
            <Link to="/library" className="type-body-small text-brand font-medium hover:underline">
              View all ({activeScores.length})
            </Link>
          </div>

          <Surface asChild divided border={false}>
            <div>
              {recentPieces.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-3 gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Surface radius="control" className="h-10 w-14 shrink-0 overflow-hidden">
                      <ScorePreview id={s.id} className="h-full w-full object-cover" />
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
                      <span>Play</span>
                    </Link>
                  </Button>
                </div>
              ))}
              {recentPieces.length === 0 && (
                <p className="py-6 text-center type-body-small text-ink-tertiary">
                  No scores in repertoire yet.
                </p>
              )}
            </div>
          </Surface>
        </Surface>

        {/* Right Column: Weekly Rhythm & Reflective Stats */}
        <Surface tone="panel" padding="md" className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="type-panel-title text-ink-primary">Weekly Rhythm</h2>
            <span className="type-body-small text-ink-secondary">7-day view</span>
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

          <div className="space-y-2">
            <p className="type-body-small text-ink-secondary">
              Music is a sanctuary, not an assignment. You have spent <span className="font-semibold text-ink-primary">{thisWeekMinutes} calm minutes</span> with your instruments this week.
            </p>
          </div>
        </Surface>
      </div>

      {/* 2-column Quick Links Section */}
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

      {/* 0-Score Welcome */}
      {activeScores.length === 0 && (
        <Surface tone="panel" padding="lg" className="flex flex-col items-center gap-3 text-center">
          <PracticeGlyph className="h-8 w-8 text-brand" />
          <h2 className="type-section-title text-ink-primary">Welcome to Practice</h2>
          <p className="max-w-sm type-body-small text-ink-secondary">
            Bring the sheet music you already care about. Add your first piece to begin playing without pressure.
          </p>
          <Button intent="primary" size="md" className="mt-3" asChild>
            <Link to="/add-score">
              <span>Add your first score</span>
            </Link>
          </Button>
        </Surface>
      )}
    </div>
  );
}
