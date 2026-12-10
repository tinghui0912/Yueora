import { Link, useLocation } from 'react-router-dom';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { canUsePracticeInsights } from '@/lib/commercialEntitlements';
import { checkoutPath } from '@/lib/commercial';
import { getCurrentInternalLocation } from '@/lib/commercialNavigation';
import { dayLabel, minutesLabel } from '@/lib/practiceUtils';
import { practiceFourWeeks, getSortedCompletedPracticeActivities } from '@/lib/practiceStats';
import { getPermissions } from '@/lib/permissions';
import AppPage from '@/components/patterns/AppPage';
import PageHeader from '@/components/patterns/PageHeader';
import SectionHeader from '@/components/patterns/SectionHeader';
import Metric from '@/components/patterns/Metric';
import EmptyState from '@/components/patterns/EmptyState';
import { Surface } from '@/components/patterns/Surface';
import { Badge } from '@/components/ui/badge';
import { InteractiveRow } from '@/components/patterns/InteractiveRow';
import WeeklyMinutesChart from '@/components/practice/WeeklyMinutesChart';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { Sparkles, BarChart2, Calendar, Music } from 'lucide-react';

/**
 * Progress is read from lightweight activity only — time, pieces and how often.
 * Enforces commercial entitlement matrix: Free gets upgrade preview ("Available with Plus").
 */
export default function PracticeProgress() {
  const location = useLocation();
  const returnTo = getCurrentInternalLocation(location);
  const subscription = usePrototypeStore((s) => s.subscription);
  const scores = usePrototypeStore((s) => s.scores) || [];
  const activities = getSortedCompletedPracticeActivities(usePrototypeStore((s) => s.practiceActivities) || []);

  const searchParams = new URLSearchParams(window.location.search);
  const planOverride = import.meta.env.DEV ? searchParams.get('plan') : null;
  const effectivePlan = planOverride || subscription?.plan;
  const hasInsights = canUsePracticeInsights(effectivePlan);

  if (!hasInsights) {
    return (
      <AppPage size="standard">
        <Link to="/practice" className="type-body-small text-ink-secondary hover:text-ink-primary">← Practice</Link>
        <div className="mt-3">
          <PageHeader
            title="Progress & insights"
            description="Available with Plus · Track practice time and repertoire return patterns without pressure."
          />
        </div>

        <Surface className="mt-8" padding="lg">
          <div className="max-w-xl">
            <Badge variant="secondary" className="gap-1.5 type-caption">
              <Sparkles className="icon-xs text-brand" /> Plus Feature
            </Badge>
            <h2 className="mt-4 type-section-title text-ink-primary">
              See how your playing unfolds over time.
            </h2>
            <p className="mt-3 type-body text-ink-secondary">
              Practice insights offer calm, reflective visibility into your music: time spent playing, pieces you keep returning to, and your weekly playing rhythms — never grades or streaks.
            </p>

            <Separator className="mt-6" />
            <div className="grid gap-4 sm:grid-cols-3 py-5">
              <div className="flex items-start gap-2.5">
                <BarChart2 className="icon-sm text-ink-secondary shrink-0 mt-0.5" />
                <div>
                  <p className="type-body-small font-medium text-ink-primary">Total time</p>
                  <p className="type-caption text-ink-tertiary">Minutes spent playing</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Music className="icon-sm text-ink-secondary shrink-0 mt-0.5" />
                <div>
                  <p className="type-body-small font-medium text-ink-primary">Pieces played</p>
                  <p className="type-caption text-ink-tertiary">Return frequency</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Calendar className="icon-sm text-ink-secondary shrink-0 mt-0.5" />
                <div>
                  <p className="type-body-small font-medium text-ink-primary">Four-week trends</p>
                  <p className="type-caption text-ink-tertiary">28-day visual summary</p>
                </div>
              </div>
            </div>
            <Separator />

            <div className="mt-6 flex flex-wrap gap-3">
              <Button intent="primary" asChild>
                <Link to={checkoutPath('plus', 'monthly')} state={{ returnTo }}>
                  Upgrade to Plus · $3 / mo
                </Link>
              </Button>
              <Button intent="secondary" asChild>
                <Link to="/pricing">
                  Compare plans
                </Link>
              </Button>
            </div>
          </div>
        </Surface>
      </AppPage>
    );
  }

  const totalSeconds = activities.reduce((sum, a) => sum + (a.durationSeconds || 0), 0);
  const totalMinutes = Math.round(totalSeconds / 60);
  const pieceIds = [...new Set(activities.map((a) => a.scoreId).filter(Boolean))];
  const scoreMap = new Map(scores.filter(Boolean).map((s) => [s.id, s]));

  // Four consecutive 7-day intervals ending today (28 days total), distinct from Practice's 7-day rhythm.
  const fourWeeks = practiceFourWeeks(activities);
  const max = Math.max(1, ...fourWeeks.buckets.map((w) => w.minutes));

  const pieces = pieceIds.map((id) => {
    const items = activities.filter((a) => a.scoreId === id);
    const latest = items[0] || null;
    const score = scoreMap.get(id) || null;
    const scoreExists = Boolean(score && score.ownership !== 'trash');
    const canView = Boolean(scoreExists && getPermissions(score).canView);
    return {
      id,
      title: (scoreExists && score.title) || latest?.scoreTitleSnapshot || 'Untitled score',
      sessions: items.length,
      minutes: Math.round(items.reduce((sum, a) => sum + (a.durationSeconds || 0), 0) / 60),
      lastLabel: dayLabel(latest?.completedAt),
      scoreExists,
      canView,
    };
  }).sort((a, b) => b.minutes - a.minutes);

  return (
    <AppPage size="standard">
      <Link to="/practice" className="type-body-small text-ink-secondary hover:text-ink-primary">← Practice</Link>
      <div className="mt-3">
        <PageHeader
          title="Progress & insights"
          description="Time spent and pieces played — nothing graded."
        />
      </div>

      {activities.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={Sparkles}
            title="Nothing to look back on yet"
            description="Once you practise, this page shows how much time you've spent and which pieces you keep returning to."
            action={(
              <Button asChild intent="primary" size="md">
                <Link to="/practice">Go to Practice</Link>
              </Button>
            )}
          />
        </div>
      ) : (
        <>
          <dl className="mt-6 grid grid-cols-3 gap-4 sm:gap-0">
            <div className="sm:pr-5"><Metric label="Practice time" value={`${totalMinutes}`} context="minutes" /></div>
            <div className="sm:px-5"><Metric label="Pieces played" value={`${pieces.length}`} /></div>
            <div className="sm:px-5"><Metric label="Sessions" value={`${activities.length}`} /></div>
          </dl>

          <section className="mt-8" data-qa="practice-progress-four-weeks">
            <SectionHeader
              title="Last four weeks"
              description={`${fourWeeks.rangeSummary} · Four 7-day intervals`}
            />
            <WeeklyMinutesChart items={fourWeeks.buckets} max={max} />
            <p className="mt-2 type-caption text-ink-tertiary sm:hidden" data-qa="practice-progress-week-legend">
              {fourWeeks.buckets.map((w) => `${w.shortLabel}: ${w.label}`).join(' · ')}
            </p>
          </section>

          <section className="mt-8">
            <SectionHeader title="Pieces you return to" />
            <Surface divided className="mt-3">
              {pieces.map((p) => (
                <InteractiveRow key={p.id} className="flex items-center justify-between gap-3 p-4" data-qa="practice-progress-piece-row">
                  <div className="min-w-0">
                    <p className="font-medium text-ink-primary truncate">{p.title}</p>
                    <p className="type-metadata text-ink-tertiary">{p.sessions} {p.sessions === 1 ? 'session' : 'sessions'} · {minutesLabel(p.minutes * 60)} total · last {p.lastLabel}</p>
                  </div>
                  {p.canView ? (
                    <Link to={`/score/${p.id}`} className="shrink-0 type-body-small font-medium text-brand hover:underline" data-qa="practice-progress-piece-open">
                      Open
                    </Link>
                  ) : (
                    <span className="shrink-0 type-metadata text-ink-tertiary" data-qa="practice-progress-piece-unavailable">
                      {p.scoreExists ? 'Unavailable' : 'Removed'}
                    </span>
                  )}
                </InteractiveRow>
              ))}
            </Surface>
          </section>
        </>
      )}
    </AppPage>
  );
}
