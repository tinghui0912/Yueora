import { useEffect, useState } from 'react';
import { useNavigate, useParams, useLocation, useSearchParams, Link } from 'react-router-dom';
import { Check, Pencil, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, ScanLine } from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { getScoreNotation } from '@/lib/scoreNotation';
import { resolveOriginalSource } from '@/lib/editorOriginalSource';
import ScoreCanvas from '@/components/editor/ScoreCanvas';
import OriginalScanViewer from '@/components/editor/OriginalScanViewer';
import MockScanPage from '@/components/visuals/MockScanPage';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import BackLink from '@/components/patterns/BackLink';
import Surface from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import StateMessage from '@/components/patterns/StateMessage';
import { useToast } from '@/components/ui/use-toast';
import { ReviewIssueRow, ReviewMobileTrigger } from '@/components/recognition/ReviewIssueRow';

function getIssueState(issue) {
  if (!issue) return 'unreviewed';
  if (issue.status) return issue.status;
  return issue.resolved ? 'confirmed' : 'unreviewed';
}

export default function RecognitionReview() {
  const { importId } = useParams();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const imp = usePrototypeStore((s) => s.imports.find((i) => i.id === importId));
  const score = usePrototypeStore((s) => s.getScoreOrDraft(imp?.scoreId));
  const savedDoc = usePrototypeStore((s) => (imp?.scoreId ? s.editorDocuments?.[imp.scoreId] : null));
  const savedNotes = usePrototypeStore((s) => (imp?.scoreId ? s.scoreNotes?.[imp.scoreId] : null));
  const originalSource = resolveOriginalSource({ score, importRecord: imp });
  const issues = usePrototypeStore((s) => s.recognitionIssues[importId] || []);
  const setIssueStatus = usePrototypeStore((s) => s.setRecognitionIssueStatus);
  const markRemainingIssuesSkipped = usePrototypeStore((s) => s.markRemainingIssuesSkipped);
  const completeImport = usePrototypeStore((s) => s.completeImport);

  const requestedIssueId = searchParams.get('issue') || location.state?.activeIssueId;
  const [activeIssue, setActiveIssue] = useState(() => {
    if (requestedIssueId && issues.some((i) => i.id === requestedIssueId)) return requestedIssueId;
    return issues[0]?.id ?? null;
  });

  useEffect(() => {
    if (requestedIssueId && issues.some((i) => i.id === requestedIssueId)) {
      setActiveIssue(requestedIssueId);
    } else if (!issues.some((i) => i.id === activeIssue)) {
      setActiveIssue(issues[0]?.id ?? null);
    }
  }, [requestedIssueId, issues, activeIssue]);

  const active = issues.find((i) => i.id === activeIssue) || null;
  const totalPages = Math.max(1, imp?.pages || 1);
  const [scanPage, setScanPage] = useState(() => Math.min(totalPages, active?.page || 1));
  const [mobileView, setMobileView] = useState('recognized');
  const [mobileIssuesOpen, setMobileIssuesOpen] = useState(false);
  const [confirmSkipOpen, setConfirmSkipOpen] = useState(false);

  useEffect(() => {
    if (active?.page) {
      setScanPage(Math.min(totalPages, Math.max(1, active.page)));
    }
  }, [active?.id, active?.page, totalPages]);

  const effectiveNotes = savedDoc?.notes || savedNotes;
  const { notes } = effectiveNotes
    ? { notes: effectiveNotes }
    : getScoreNotation(score, imp?.scoreId || importId);

  if (!imp) {
    return (
      <Surface tone="canvas" radius="none" border="none" className="flex h-dvh items-center justify-center">
        <StateMessage
          tone="neutral"
          title="Import not found"
          description="This import may have been removed, or the link may be incorrect."
          primaryAction={<Button onClick={() => navigate('/imports')}>Back to imports</Button>}
        />
      </Surface>
    );
  }

  const selectIssue = (id) => {
    setActiveIssue(id);
    const next = new URLSearchParams(searchParams);
    if (id) next.set('issue', id);
    else next.delete('issue');
    setSearchParams(next, { replace: true });
  };

  const unreviewedIssues = issues.filter((i) => getIssueState(i) === 'unreviewed');
  const reviewedCount = issues.length - unreviewedIssues.length;

  const goPrev = () => {
    if (!active) return;
    const idx = issues.findIndex((i) => i.id === active.id);
    if (idx > 0) selectIssue(issues[idx - 1].id);
  };
  const goNext = () => {
    if (!active) return;
    const idx = issues.findIndex((i) => i.id === active.id);
    if (idx < issues.length - 1) selectIssue(issues[idx + 1].id);
  };

  const activeStatus = getIssueState(active);
  const handleToggleConfirm = () => {
    if (!active) return;
    const nextStatus = activeStatus === 'unreviewed' ? 'confirmed' : 'unreviewed';
    setIssueStatus(importId, active.id, nextStatus);
  };

  const openInEditor = () => {
    const issueQuery = active ? `&issue=${encodeURIComponent(active.id)}` : '';
    const returnUrl = `/review/${importId}${active ? `?issue=${encodeURIComponent(active.id)}` : ''}`;
    navigate(`/score/${imp.scoreId}/edit?import=${encodeURIComponent(importId)}${issueQuery}&returnTo=${encodeURIComponent(returnUrl)}`, {
      state: { importId, activeIssueId: active?.id, returnTo: returnUrl },
    });
  };

  const finalizeImport = () => {
    completeImport(importId);
    toast({ title: 'Import complete', description: `${imp.title} is ready in your Repertoire.` });
    navigate(`/score/${imp.scoreId}`);
  };

  const handleCompleteClick = () => {
    if (unreviewedIssues.length > 0) {
      setConfirmSkipOpen(true);
      return;
    }
    finalizeImport();
  };

  const handleSkipRemainingAndComplete = () => {
    markRemainingIssuesSkipped(importId);
    setConfirmSkipOpen(false);
    finalizeImport();
  };

  const editorPath = `/score/${imp.scoreId}/edit?import=${encodeURIComponent(importId)}${active ? `&issue=${encodeURIComponent(active.id)}` : ''}&returnTo=${encodeURIComponent(`/review/${importId}${active ? `?issue=${encodeURIComponent(active.id)}` : ''}`)}`;

  return (
    <div className="flex h-dvh flex-col">
      {/* Top bar */}
      <Surface tone="panel" radius="none" border="none" className="flex items-center justify-between px-4 py-2.5">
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
      <Surface tone="panel" radius="none" border="none" className="md:hidden p-1">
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
          <div className="flex items-center justify-between px-4 py-2">
            <p className="type-caption text-ink-tertiary">Original scan (preview)</p>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <IconButton
                  icon={ChevronLeft}
                  label="Previous scan page"
                  tone="quiet"
                  size="xs"
                  disabled={scanPage <= 1}
                  onClick={() => setScanPage((p) => Math.max(1, p - 1))}
                />
                <span className="type-metadata text-ink-secondary">
                  {scanPage}/{totalPages}
                </span>
                <IconButton
                  icon={ChevronRight}
                  label="Next scan page"
                  tone="quiet"
                  size="xs"
                  disabled={scanPage >= totalPages}
                  onClick={() => setScanPage((p) => Math.min(totalPages, p + 1))}
                />
              </div>
            )}
          </div>
          <Separator />
          <Surface tone="canvas" radius="none" border="none" className="flex-1 overflow-auto p-4">
            {originalSource.hasOriginalSource ? (
              <OriginalScanViewer
                entries={originalSource.entries}
                page={scanPage}
                onPageChange={setScanPage}
                activeIssue={active}
                compact
              />
            ) : (
              <Surface padding="sm" className="mx-auto max-w-sm p-3">
                <MockScanPage
                  seed={importId + '-scan'}
                  page={scanPage}
                  className="aspect-[3/4] w-full"
                  showHighlight={!!active && scanPage === (active.page || 1)}
                  highlightMeasure={active?.measure}
                />
                <p className="mt-2 text-center type-metadata text-ink-tertiary">
                  Sample preview page {scanPage} of {totalPages}
                </p>
                {active && scanPage === (active.page || 1) && (
                  <p className="mt-1 text-center type-metadata text-brand">
                    Issue region · Measure {active.measure}
                  </p>
                )}
              </Surface>
            )}
          </Surface>
        </div>
        <Separator orientation="vertical" className="hidden md:block" />

        {/* Original scan — mobile */}
        {mobileView === 'original' && (
          <Surface tone="canvas" radius="none" border="none" className="flex-1 overflow-auto p-4 md:hidden">
            {originalSource.hasOriginalSource ? (
              <OriginalScanViewer
                entries={originalSource.entries}
                page={scanPage}
                onPageChange={setScanPage}
                activeIssue={active}
                compact
              />
            ) : (
              <Surface padding="sm" className="mx-auto max-w-sm p-3">
                <MockScanPage
                  seed={importId + '-scan'}
                  page={scanPage}
                  className="aspect-[3/4] w-full"
                  showHighlight={!!active && scanPage === (active.page || 1)}
                  highlightMeasure={active?.measure}
                />
                <div className="mt-2 flex items-center justify-between">
                  <IconButton
                    icon={ChevronLeft}
                    label="Previous scan page"
                    tone="outline"
                    size="xs"
                    disabled={scanPage <= 1}
                    onClick={() => setScanPage((p) => Math.max(1, p - 1))}
                  />
                  <span className="type-metadata text-ink-tertiary">
                    Sample page {scanPage} of {totalPages}
                  </span>
                  <IconButton
                    icon={ChevronRight}
                    label="Next scan page"
                    tone="outline"
                    size="xs"
                    disabled={scanPage >= totalPages}
                    onClick={() => setScanPage((p) => Math.min(totalPages, p + 1))}
                  />
                </div>
                {active && scanPage === (active.page || 1) && (
                  <p className="mt-1 text-center type-metadata text-brand">
                    Issue region · Measure {active.measure}
                  </p>
                )}
              </Surface>
            )}
          </Surface>
        )}

        {/* Recognized score */}
        <Surface
          tone="canvas"
          radius="none"
          border="none"
          className={mobileView === 'original' ? 'min-w-0 flex-1 overflow-auto p-6 hidden md:block' : 'min-w-0 flex-1 overflow-auto p-6'}
        >
          <p className="mb-3 type-caption text-ink-tertiary">Recognized score</p>
          <Surface padding="lg" className="mx-auto max-w-3xl">
            <ScoreCanvas notes={notes} selectedIds={new Set()} onSelect={() => {}} zoom={1} activeIssueMeasure={active?.measure} />
            {active && (
              <Notice tone="muted" padding="sm" className="mt-3 px-3 py-2">
                <p className="type-body-small font-medium">
                  Page {active.page || 1} · Measure {active.measure}: {active.type}
                </p>
                <p className="type-metadata text-ink-secondary">{active.detail}</p>
              </Notice>
            )}
          </Surface>
        </Surface>

        {/* Issues panel — desktop */}
        <Separator orientation="vertical" className="hidden md:block" />
        <div className="hidden w-72 shrink-0 overflow-y-auto p-4 md:block">
          <IssuesPanel
            issues={issues}
            activeIssue={activeIssue}
            setActiveIssue={selectIssue}
            active={active}
            activeStatus={activeStatus}
            onToggleConfirm={handleToggleConfirm}
            onFixInEditor={openInEditor}
          />
        </div>
      </div>

      {/* Mobile issues button */}
      <ReviewMobileTrigger
        count={issues.length}
        reviewed={reviewedCount}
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
                onClick={() => { selectIssue(iss.id); setMobileIssuesOpen(false); }}
              />
            ))}
          </div>
          {active && (
            <div className="mt-3 pt-3 space-y-2">
              <Separator className="mb-3" />
              <Button intent="secondary" size="sm" className="w-full" onClick={handleToggleConfirm}>
                {activeStatus === 'unreviewed' ? 'Confirm looks right' : 'Mark as unreviewed'}
              </Button>
              <Button intent="secondary" size="sm" className="w-full" onClick={openInEditor}>
                <Pencil className="icon-xs" /> Fix in editor
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Bottom actions — desktop */}
      <Separator className="hidden md:block" />
      <Surface tone="panel" radius="none" border="none" className="hidden items-center justify-between px-4 py-3 md:flex">
        <span className="type-body-small text-ink-secondary">
          {reviewedCount} of {issues.length} reviewed
          {unreviewedIssues.length > 0 && ` · ${unreviewedIssues.length} unreviewed`}
        </span>
        <div className="flex gap-2">
          <Button intent="secondary" asChild>
            <Link to={editorPath} state={{ importId, activeIssueId: active?.id, returnTo: `/review/${importId}${active ? `?issue=${active.id}` : ''}` }}>
              <Pencil className="icon-sm" /> Fix in editor
            </Link>
          </Button>
          <Button intent="primary" onClick={handleCompleteClick}>
            <Check className="icon-sm" /> Complete import
          </Button>
        </div>
      </Surface>

      {/* Mobile bottom actions */}
      <Separator className="md:hidden" />
      <Surface tone="panel" radius="none" border="none" className="flex items-center justify-between px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        <span className="type-body-small text-ink-secondary">{reviewedCount}/{issues.length} reviewed</span>
        <div className="flex gap-2">
          <Button intent="secondary" size="sm" asChild>
            <Link to={editorPath} state={{ importId, activeIssueId: active?.id, returnTo: `/review/${importId}${active ? `?issue=${active.id}` : ''}` }}>
              <Pencil className="icon-xs" /> Editor
            </Link>
          </Button>
          <Button intent="primary" size="sm" onClick={handleCompleteClick}>
            <Check className="icon-xs" /> Complete
          </Button>
        </div>
      </Surface>

      {/* Explicit Unreviewed Issues Confirmation */}
      <Dialog open={confirmSkipOpen} onOpenChange={setConfirmSkipOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {unreviewedIssues.length} unreviewed {unreviewedIssues.length === 1 ? 'issue' : 'issues'} remaining
            </DialogTitle>
          </DialogHeader>
          <p className="type-body-small text-ink-secondary mt-1">
            Some flagged spots have not been confirmed or corrected yet. You can review them now or skip remaining unreviewed spots to add this score to your Repertoire.
          </p>
          <DialogFooter className="mt-4">
            <Button
              intent="secondary"
              size="sm"
              onClick={() => {
                setConfirmSkipOpen(false);
                if (unreviewedIssues[0]) selectIssue(unreviewedIssues[0].id);
              }}
            >
              Review remaining
            </Button>
            <Button intent="primary" size="sm" onClick={handleSkipRemainingAndComplete}>
              Skip remaining &amp; complete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function IssuesPanel({ issues, activeIssue, setActiveIssue, active, activeStatus, onToggleConfirm, onFixInEditor }) {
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
          <Button intent="secondary" size="sm" className="w-full" onClick={onToggleConfirm}>
            {activeStatus === 'unreviewed' ? 'Confirm looks right' : 'Mark as unreviewed'}
          </Button>
          <Button intent="secondary" size="sm" className="w-full" onClick={onFixInEditor}>
            <Pencil className="icon-xs" /> Fix in editor
          </Button>
        </div>
      )}
    </>
  );
}
