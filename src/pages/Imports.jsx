import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Inbox, Plus } from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import AppPage from '@/components/patterns/AppPage';
import PageHeader from '@/components/patterns/PageHeader';
import EmptyState from '@/components/patterns/EmptyState';
import ImportStatusBadge from '@/components/imports/ImportStatusBadge';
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

const nextAction = {
  processing: 'Processing your score…',
  needs_review: 'Review recognition',
  failed: 'See what happened',
  completed: 'Open score',
};

const emptyCopyByTab = {
  all: {
    title: 'No imports yet',
    description: 'Scores you upload or capture will show background recognition progress here.',
    ctaLabel: 'Add score',
    ctaTo: '/add-score',
  },
  processing: {
    title: 'No imports currently processing',
    description: 'Active uploads run in the background so you can navigate anywhere without waiting.',
    ctaLabel: 'Add score',
    ctaTo: '/add-score',
  },
  needs_review: {
    title: 'No scores need review',
    description: 'Scores with uncertain notation spots appear here once processing finishes.',
    ctaLabel: 'Browse Repertoire',
    ctaTo: '/library',
  },
  failed: {
    title: 'No failed imports',
    description: 'Any file that could not be recognized will appear here with troubleshooting guidance.',
    ctaLabel: 'Browse Repertoire',
    ctaTo: '/library',
  },
  completed: {
    title: 'No completed imports',
    description: 'Finished imports ready to play appear here and in your Repertoire.',
    ctaLabel: 'Browse Repertoire',
    ctaTo: '/library',
  },
};

export default function Imports() {
  const items = usePrototypeStore((s) => s.imports);
  const [tab, setTab] = useState('all');

  const list = tab === 'all' ? items : items.filter((i) => i.status === tab);
  const emptyState = emptyCopyByTab[tab] || emptyCopyByTab.all;

  return (
    <AppPage size="standard">
      <PageHeader
        title="Imports"
        description="Track score uploads, background recognition progress, and items awaiting your review."
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/add-score" data-qa="imports-add-score">
              <Plus className="icon-sm" />
              <span>Add score</span>
            </Link>
          </Button>
        }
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
          <Surface tone="panel" padding="none">
            <EmptyState
              icon={Inbox}
              title={emptyState.title}
              description={emptyState.description}
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button asChild intent="primary" size="md">
                    <Link to={emptyState.ctaTo}>{emptyState.ctaLabel}</Link>
                  </Button>
                  {tab !== 'all' && items.length > 0 && (
                    <Button intent="secondary" size="md" onClick={() => setTab('all')}>
                      View all imports
                    </Button>
                  )}
                </div>
              }
            />
          </Surface>
        </div>
      ) : (
        <Surface divided className="mt-4">
          {list.map((imp) => (
            <InteractiveRow asChild key={imp.id}>
              <Link to={`/imports/${imp.id}`} className="block p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink-primary">{imp.title}</p>
                    <p className="type-body-small text-ink-tertiary">
                      Started {imp.started} · {imp.pages} {imp.pages === 1 ? 'page' : 'pages'} · {imp.source}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <ImportStatusBadge status={imp.status} />
                    <ChevronRight className="h-4 w-4 text-ink-tertiary" />
                  </div>
                </div>
                {imp.status === 'processing' && (
                  <div className="mt-3">
                    <div className="mb-1 flex justify-between type-metadata text-ink-tertiary">
                      <span>Recognizing notation…</span>
                      <span>{imp.progress}%</span>
                    </div>
                    <Progress value={imp.progress} className="h-1.5" />
                  </div>
                )}
                {imp.status === 'failed' && (
                  <p className="mt-2 type-body-small text-danger">{imp.failure}</p>
                )}
                <p className="mt-2 type-body-small text-brand">{nextAction[imp.status]}</p>
              </Link>
            </InteractiveRow>
          ))}
        </Surface>
      )}
    </AppPage>
  );
}
