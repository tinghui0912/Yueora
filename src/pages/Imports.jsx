import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Inbox } from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import AppPage from '@/components/patterns/AppPage';
import PageHeader from '@/components/patterns/PageHeader';
import EmptyState from '@/components/patterns/EmptyState';
import StatusIndicator from '@/components/patterns/StatusIndicator';
import { Surface } from '@/components/patterns/Surface';
import { InteractiveRow } from '@/components/patterns/InteractiveRow';
import { FilterTabs, FilterTab } from '@/components/patterns/FilterTabs';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';

const tabs = [
  { key: 'all', label: 'All' },
  { key: 'processing', label: 'Processing' },
  { key: 'needs_review', label: 'Needs review' },
  { key: 'failed', label: 'Failed' },
  { key: 'completed', label: 'Completed' },
];

const statusTone = {
  processing: 'brand',
  needs_review: 'warning',
  failed: 'danger',
  completed: 'success',
};
const statusLabel = {
  processing: 'Processing',
  needs_review: 'Needs review',
  failed: 'Recognition failed',
  completed: 'Completed',
};
const nextAction = {
  processing: 'Processing your score…',
  needs_review: 'Review recognition',
  failed: 'See what happened',
  completed: 'Open score',
};

export default function Imports() {
  const items = usePrototypeStore((s) => s.imports);
  const advanceImportProgress = usePrototypeStore((s) => s.advanceImportProgress);
  const [tab, setTab] = useState('all');
  const timer = useRef(null);

  useEffect(() => {
    timer.current = setInterval(() => advanceImportProgress(), 1200);
    return () => clearInterval(timer.current);
  }, [advanceImportProgress]);

  const list = tab === 'all' ? items : items.filter((i) => i.status === tab);

  return (
    <AppPage size="standard">
      <PageHeader
        title="Imports"
        description="How are your recently added scores doing? Add new scores from the Add score button."
      />

      <FilterTabs className="mt-5" aria-label="Import status filters">
        {tabs.map((t) => (
          <FilterTab
            key={t.key}
            active={tab === t.key}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </FilterTab>
        ))}
      </FilterTabs>

      {list.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={Inbox}
            title="No imports yet"
            description="Scores you add will show recognition progress here."
            action={
              <Button asChild intent="primary" size="md">
                <Link to="/add-score">
                  Add a score
                </Link>
              </Button>
            }
          />
        </div>
      ) : (
        <Surface divided className="mt-4">
          {list.map((imp) => (
            <InteractiveRow asChild key={imp.id}>
              <Link to={`/imports/${imp.id}`} className="block p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink-primary">{imp.title}</p>
                    <p className="type-body-small text-ink-tertiary">Started {imp.started} · {imp.pages} pages · {imp.source}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <StatusIndicator tone={statusTone[imp.status]} label={statusLabel[imp.status]} pulse={imp.status === 'processing'} />
                    <ChevronRight className="h-4 w-4 text-ink-tertiary" />
                  </div>
                </div>
                {imp.status === 'processing' && (
                  <div className="mt-3">
                    <div className="mb-1 flex justify-between type-metadata text-ink-tertiary"><span>Recognizing notation…</span><span>{imp.progress}%</span></div>
                    <Progress value={imp.progress} className="h-1.5" />
                  </div>
                )}
                {imp.status === 'failed' && <p className="mt-2 type-body-small text-danger">{imp.failure}</p>}
                <p className="mt-2 type-body-small text-brand">{nextAction[imp.status]}</p>
              </Link>
            </InteractiveRow>
          ))}
        </Surface>
      )}
    </AppPage>
  );
}