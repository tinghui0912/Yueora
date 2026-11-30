import { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Check, Pencil, ChevronUp, ChevronDown, ScanLine } from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { generateNotes } from '@/lib/mockData';
import ScoreCanvas from '@/components/editor/ScoreCanvas';
import MockScanPage from '@/components/visuals/MockScanPage';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import BackLink from '@/components/patterns/BackLink';
import Surface from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import StateMessage from '@/components/patterns/StateMessage';
import { useToast } from '@/components/ui/use-toast';
import { ReviewIssueRow, ReviewMobileTrigger } from '@/components/recognition/ReviewIssueRow';

export default function RecognitionReview() {
  const { importId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const imp = usePrototypeStore((s) => s.imports.find((i) => i.id === importId));
  const issues = usePrototypeStore((s) => s.recognitionIssues[importId] || []);
  const resolveIssue = usePrototypeStore((s) => s.resolveRecognitionIssue);
  const completeImport = usePrototypeStore((s) => s.completeImport);

  const [activeIssue, setActiveIssue] = useState(issues[0]?.id ?? null);
  const [notes] = useState(() => generateNotes(imp?.scoreId || importId));
  const [mobileView, setMobileView] = useState('recognized'); // 'original' | 'recognized'
  const [mobileIssuesOpen, setMobileIssuesOpen] = useState(false);

  if (!imp) {
    return (
      <Surface tone="canvas" radius="none" border={false} className="flex h-dvh items-center justify-center">
        <StateMessage
          tone="neutral"
          title="Import not found"
          description="This import may have been removed, or the link may be incorrect."
          primaryAction={<Button onClick={() => navigate('/imports')}>Back to imports</Button>}
        />
      </Surface>
    );
  }

  const active = issues.find((i) => i.id === activeIssue);
  const reviewed = issues.filter((i) => i.resolved).length;

  const goPrev = () => { if (!active) return; const idx = issues.findIndex((i) => i.id === active.id); if (idx > 0) setActiveIssue(issues[idx - 1].id); };
  const goNext = () => { if (!active) return; const idx = issues.findIndex((i) => i.id === active.id); if (idx < issues.length - 1) setActiveIssue(issues[idx + 1].id); };

  const handleMarkFixed = () => { if (active) resolveIssue(importId, active.id); };
  const handleLooksGood = () => {
    completeImport(importId);
    toast({ title: 'Import complete', description: `${imp.title} is ready in your library.` });
    navigate(`/score/${imp.scoreId}`);
  };

  return (
    <div className="flex h-dvh flex-col">
      {/* Top bar */}
      <Surface tone="panel" radius="none" border={false} className="flex items-center justify-between px-4 py-2.5">
        <BackLink to={`/imports/${importId}`} label={imp.title} />
        <div className="flex items-center gap-3">
          {active && (
            <div className="hidden items-center gap-1 sm:flex">
              <IconButton
                icon={ChevronUp}
                label="Previous issue"
                tone="quiet"
                size="xs"
                onClick={goPrev}
                disabled={issues.findIndex((i) => i.id === active.id) === 0}
              />
              <IconButton
                icon={ChevronDown}
                label="Next issue"
                tone="quiet"
                size="xs"
                onClick={goNext}
                disabled={issues.findIndex((i) => i.id === active.id) === issues.length - 1}
              />
            </div>
          )}
          <span className="type-body-small text-ink-secondary">Recognition review</span>
        </div>
      </Surface>
      <Separator />

      {/* Mobile view toggle */}
      <Surface tone="panel" radius="none" border={false} className="md:hidden p-1">
        <Tabs value={mobileView} onValueChange={setMobileView} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="original" className="flex items-center gap-1.5">
              <ScanLine className="icon-xs" /> Original
            </TabsTrigger>
            <TabsTrigger value="recognized" className="flex items-center gap-1.5">
              <Pencil className="icon-xs" /> Recognized
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </Surface>
      <Separator className="md:hidden" />

      <div className="flex min-h-0 flex-1">
        {/* Original scan — desktop */}
        <div className="hidden w-1/3 shrink-0 flex-col md:flex">
          <p className="px-4 py-2 type-caption text-ink-tertiary">Original scan</p>
          <Separator />
          <Surface tone="canvas" radius="none" border={false} className="flex-1 overflow-auto p-4">
            <Surface padding="sm" className="mx-auto max-w-sm p-3">
              <MockScanPage seed={importId + '-scan'} className="aspect-[3/4] w-full" showHighlight={!!active} highlightMeasure={active?.measure} />
              <p className="mt-2 text-center type-metadata text-ink-tertiary">Page 1 (scan)</p>
              {active && <p className="mt-1 text-center type-metadata text-brand">Highlight near measure {active.measure}</p>}
            </Surface>
          </Surface>
        </div>
        <Separator orientation="vertical" className="hidden md:block" />

        {/* Original scan — mobile */}
        {mobileView === 'original' && (
          <Surface tone="canvas" radius="none" border={false} className="flex-1 overflow-auto p-4 md:hidden">
            <Surface padding="sm" className="mx-auto max-w-sm p-3">
              <MockScanPage seed={importId + '-scan'} className="aspect-[3/4] w-full" showHighlight={!!active} highlightMeasure={active?.measure} />
              <p className="mt-2 text-center type-metadata text-ink-tertiary">Page 1 (scan)</p>
              {active && <p className="mt-1 text-center type-metadata text-brand">Highlight near measure {active.measure}</p>}
            </Surface>
          </Surface>
        )}

        {/* Recognized score */}
        {(mobileView === 'recognized' || typeof window !== 'undefined') && (
          <Surface tone="canvas" radius="none" border={false} className={mobileView === 'original' ? 'min-w-0 flex-1 overflow-auto p-6 hidden md:block' : 'min-w-0 flex-1 overflow-auto p-6'}>
            <p className="mb-3 type-caption text-ink-tertiary">Recognized score</p>
            <Surface padding="lg" className="mx-auto max-w-3xl">
              <ScoreCanvas notes={notes} selectedIds={new Set()} onSelect={() => {}} zoom={1} activeIssueMeasure={active?.measure} />
              {active && (
                <Notice tone="muted" padding="sm" className="mt-3 px-3 py-2">
                  <p className="type-body-small font-medium">Measure {active.measure}: {active.type}</p>
                  <p className="type-metadata text-ink-secondary">{active.detail}</p>
                </Notice>
              )}
            </Surface>
          </Surface>
        )}

        {/* Issues panel — desktop */}
        <Separator orientation="vertical" className="hidden md:block" />
        <div className="hidden w-72 shrink-0 overflow-y-auto p-4 md:block">
          <IssuesPanel issues={issues} activeIssue={activeIssue} setActiveIssue={setActiveIssue} active={active} onMarkFixed={handleMarkFixed} onFixInEditor={() => navigate(`/score/${imp.scoreId}/edit`, { state: { importId, activeIssueId: active?.id } })} />
        </div>
      </div>

      {/* Mobile issues button */}
      <ReviewMobileTrigger
        count={issues.length}
        reviewed={reviewed}
        onClick={() => setMobileIssuesOpen(true)}
      />

      {/* Mobile issues sheet */}
      <Sheet open={mobileIssuesOpen} onOpenChange={setMobileIssuesOpen}>
        <SheetContent side="bottom" className="max-h-[70dvh] overflow-y-auto">
          <SheetHeader><SheetTitle>Issues to review</SheetTitle></SheetHeader>
          <div className="mt-3 space-y-2">
            {issues.map((iss) => (
              <ReviewIssueRow
                key={iss.id}
                issue={iss}
                active={activeIssue === iss.id}
                compact
                onClick={() => { setActiveIssue(iss.id); setMobileIssuesOpen(false); }}
              />
            ))}
          </div>
          {active && (
            <div className="mt-3 pt-3">
              <Separator className="mb-3" />
              <Button intent="secondary" size="sm" className="w-full" onClick={handleMarkFixed}>{active.resolved ? 'Mark as unresolved' : 'Mark as fixed'}</Button>
              <Button intent="secondary" size="sm" className="mt-2 w-full" onClick={() => navigate(`/score/${imp.scoreId}/edit`, { state: { importId, activeIssueId: active?.id } })}><Pencil className="mr-1.5 h-3.5 w-3.5" /> Fix in editor</Button>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Bottom actions — desktop */}
      <Separator className="hidden md:block" />
      <Surface tone="panel" radius="none" border={false} className="hidden items-center justify-between px-4 py-3 md:flex">
        <span className="type-body-small text-ink-secondary">{reviewed} of {issues.length} reviewed</span>
        <div className="flex gap-2">
          <Link to={`/score/${imp.scoreId}/edit`} state={{ importId, activeIssueId: active?.id }}>
            <Button intent="secondary"><Pencil className="mr-1.5 icon-sm" /> Fix in editor</Button>
          </Link>
          <Button intent="primary" onClick={handleLooksGood}><Check className="mr-1.5 icon-sm" /> Looks good</Button>
        </div>
      </Surface>

      {/* Mobile bottom actions */}
      <Separator className="md:hidden" />
      <Surface tone="panel" radius="none" border={false} className="flex items-center justify-between px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        <span className="type-body-small text-ink-secondary">{reviewed}/{issues.length}</span>
        <div className="flex gap-2">
          <Link to={`/score/${imp.scoreId}/edit`} state={{ importId, activeIssueId: active?.id }}><Button intent="secondary" size="sm"><Pencil className="mr-1 icon-xs" /> Editor</Button></Link>
          <Button intent="primary" size="sm" onClick={handleLooksGood}><Check className="mr-1 icon-xs" /> Looks good</Button>
        </div>
      </Surface>
    </div>
  );
}

function IssuesPanel({ issues, activeIssue, setActiveIssue, active, onMarkFixed, onFixInEditor }) {
  return (
    <>
      <p className="type-caption text-ink-tertiary">Issues to review</p>
      <div className="mt-3 space-y-2">
        {issues.length === 0 && <p className="type-body-small text-ink-secondary">No issues detected.</p>}
        {issues.map((iss) => (
          <ReviewIssueRow
            key={iss.id}
            issue={iss}
            active={activeIssue === iss.id}
            onClick={() => setActiveIssue(iss.id)}
          />
        ))}
      </div>
      {active && (
        <div className="mt-4 pt-3 space-y-2">
          <Separator className="mb-3" />
          <Button intent="secondary" size="sm" className="w-full" onClick={onMarkFixed}>{active.resolved ? 'Mark as unresolved' : 'Mark as fixed'}</Button>
          <Button intent="secondary" size="sm" className="w-full" onClick={onFixInEditor}><Pencil className="mr-1.5 icon-xs" /> Fix in editor</Button>
        </div>
      )}
    </>
  );
}