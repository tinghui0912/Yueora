import { useMemo, useState, useRef, useEffect } from 'react';
import { Link, useParams, useLocation, useSearchParams, useNavigate } from 'react-router-dom';
import {
  Music2,
  ChevronLeft,
  ChevronRight,
  Check,
  AlertCircle,
  ScanLine,
  ArrowLeft,
  PanelLeft,
} from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { getScoreNotation } from '@/lib/scoreNotation';
import { buildInitialEditorScore } from '@/lib/editorScoreMock';
import { NOTE_DURATIONS } from '@/lib/editorConfig';
import ProfessionalScoreCanvas from '@/components/editor/ProfessionalScoreCanvas';
import MockScanPage from '@/components/visuals/MockScanPage';
import EditorHeader from '@/components/editor/EditorHeader';
import NoteInputToolbar from '@/components/editor/NoteInputToolbar';
import EditorToolbox from '@/components/editor/EditorToolbox';
import EditorInspector from '@/components/editor/EditorInspector';
import EditorTransportBar from '@/components/editor/EditorTransportBar';
import EditorContextMenu from '@/components/editor/EditorContextMenu';
import {
  ScoreInformationDialog,
  InstrumentPickerDialog,
  CommandPaletteDialog,
  KeyboardShortcutsDialog,
  ExportPrototypeDialog,
  DeleteMeasureDialog,
} from '@/components/editor/EditorDialogs';
import { InspectorMobileTrigger } from '@/components/editor/EditorToolButton';
import SharingDialog from '@/components/sharing/SharingDialog';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Separator } from '@/components/ui/separator';
import { Surface } from '@/components/patterns/Surface';
import { Badge } from '@/components/ui/badge';
import { SegmentedControl, SegmentedControlItem } from '@/components/patterns/SegmentedControl';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';

const BEAM_CYCLE = ['auto', 'start', 'continue', 'end'];

export default function Editor() {
  const { scoreId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const score = usePrototypeStore((s) => s.getScoreOrDraft(scoreId));
  const storedScoreNotes = usePrototypeStore((s) => s.scoreNotes?.[scoreId] ?? null);

  // Recognition review return context
  const importId = searchParams.get('import') || location.state?.importId || null;
  const activeIssueId = searchParams.get('issue') || location.state?.activeIssueId || null;
  const returnTo =
    searchParams.get('returnTo') ||
    location.state?.returnTo ||
    (importId ? `/review/${importId}${activeIssueId ? `?issue=${encodeURIComponent(activeIssueId)}` : ''}` : null);

  const issues = usePrototypeStore((s) => (importId ? s.recognitionIssues[importId] || [] : []));
  const setIssueStatus = usePrototypeStore((s) => s.setRecognitionIssueStatus);
  const activeIssue = useMemo(() => issues.find((i) => i.id === activeIssueId) || null, [issues, activeIssueId]);

  const [initialDoc] = useState(() => {
    const base = getScoreNotation(score, scoreId);
    const seedNotes = Array.isArray(storedScoreNotes) && storedScoreNotes.length > 0
      ? storedScoreNotes
      : (scoreId === 'interstellar' ? null : base.notes);
    return buildInitialEditorScore(score, scoreId, seedNotes);
  });

  // Document state + undo/redo stack
  const [doc, setDoc] = useState(initialDoc);
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const [hasEdited, setHasEdited] = useState(false);

  // Editor interaction & UI state
  const [selection, setSelection] = useState(/** @type {Record<string, any>} */ ({ kind: 'none', ids: [] }));
  const [activeTool, setActiveTool] = useState('select');
  const [activeDuration, setActiveDuration] = useState('4');
  const [activeRhythm, setActiveRhythm] = useState(null);
  const [activeAccidental, setActiveAccidental] = useState(null);
  const [activeBeam, setActiveBeam] = useState('auto');
  const [chordMode, setChordMode] = useState(false);
  const [graceMode, setGraceMode] = useState(false);
  const [activeVoice, setActiveVoice] = useState(1);
  const [activeToolboxTool, setActiveToolboxTool] = useState(null);

  const [view, setView] = useState('score');
  const [zoom, setZoom] = useState(1);
  const [showMargins, setShowMargins] = useState(true);
  const [highlightVoices, setHighlightVoices] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackMeasure, setPlaybackMeasure] = useState(1);
  const [statusFeedback, setStatusFeedback] = useState('');

  // Pending connection helpers (Tie / Slur)
  const [tiePending, setTiePending] = useState(null);
  const [slurPending, setSlurPending] = useState(null);
  const [clipboard, setClipboard] = useState([]);
  const noteCounter = useRef(0);

  // Dialogs, sheets & context menu state
  const [scoreInfoOpen, setScoreInfoOpen] = useState(false);
  const [instrumentPickerOpen, setInstrumentPickerOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [sharingOpen, setSharingOpen] = useState(false);
  const [deleteMeasureIdx, setDeleteMeasureIdx] = useState(null);
  const [toolboxSheetOpen, setToolboxSheetOpen] = useState(false);
  const [inspectorSheetOpen, setInspectorSheetOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);

  // Simulated playback cursor interval
  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = window.setInterval(() => {
      setPlaybackMeasure((curr) => (curr >= doc.measures.length ? 1 : curr + 1));
    }, 950);
    return () => window.clearInterval(timer);
  }, [isPlaying, doc.measures.length]);

  const commitDoc = (updater, feedbackText = '') => {
    setDoc((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      setPast((p) => [...p.slice(-24), prev]);
      setFuture([]);
      return next;
    });
    setHasEdited(true);
    if (feedbackText) setStatusFeedback(feedbackText);
  };

  const handleUndo = () => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [doc, ...f]);
    setDoc(previous);
    setSelection({ kind: 'none', ids: [] });
    setStatusFeedback('Undid last prototype action');
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, doc]);
    setDoc(next);
    setSelection({ kind: 'none', ids: [] });
    setStatusFeedback('Redid prototype action');
  };

  const selectedNoteIds = useMemo(() => new Set(selection.ids || []), [selection.ids]);
  const selectedNotes = useMemo(
    () => doc.notes.filter((n) => selectedNoteIds.has(n.id)),
    [doc.notes, selectedNoteIds]
  );

  // Selection handler
  const handleSelectEntity = (nextSel, shiftKey = false) => {
    if (!nextSel || nextSel.kind === 'none') {
      setSelection({ kind: 'none', ids: [] });
      return;
    }

    if ((nextSel.kind === 'note' || nextSel.kind === 'rest') && nextSel.id) {
      if (activeTool === 'tie') {
        if (tiePending && tiePending !== nextSel.id) {
          commitDoc(
            (prev) => ({
              ...prev,
              notes: prev.notes.map((n) => (n.id === tiePending ? { ...n, tieTo: nextSel.id } : n)),
            }),
            'Connected tie between selected notes'
          );
          setTiePending(null);
        } else {
          setTiePending(nextSel.id);
          setStatusFeedback('Select a second note to complete tie');
        }
        return;
      }

      if (activeTool === 'slur') {
        if (slurPending && slurPending !== nextSel.id) {
          commitDoc(
            (prev) => ({
              ...prev,
              notes: prev.notes.map((n) => (n.id === slurPending ? { ...n, slurTo: nextSel.id } : n)),
            }),
            'Connected slur across selected phrase'
          );
          setSlurPending(null);
        } else {
          setSlurPending(nextSel.id);
          setStatusFeedback('Select destination note to complete slur');
        }
        return;
      }

      if (shiftKey && (selection.kind === 'note' || selection.kind === 'rest' || selection.kind === 'multi')) {
        const nextIds = new Set(selection.ids || []);
        if (nextIds.has(nextSel.id)) nextIds.delete(nextSel.id);
        else nextIds.add(nextSel.id);
        const idsArr = Array.from(nextIds);
        if (idsArr.length === 0) {
          setSelection({ kind: 'none', ids: [] });
        } else if (idsArr.length === 1) {
          const only = doc.notes.find((n) => n.id === idsArr[0]);
          setSelection({ kind: only?.type === 'rest' ? 'rest' : 'note', ids: idsArr });
        } else {
          setSelection({ kind: 'multi', ids: idsArr });
        }
        return;
      }

      setSelection({ kind: nextSel.kind, ids: [nextSel.id] });
      const clickedNote = doc.notes.find((n) => n.id === nextSel.id);
      if (clickedNote) {
        setPlaybackMeasure(clickedNote.measure + 1);
      }
      return;
    }

    if (nextSel.kind === 'measure') {
      setPlaybackMeasure((nextSel.measureIndex ?? 0) + 1);
    }
    setSelection(nextSel);
  };

  // Add note or rest on canvas
  const handleCanvasAddElement = (pos) => {
    const id = `ed-${Date.now()}-${noteCounter.current++}`;
    const nextEl = {
      id,
      staff: pos.staff,
      measure: pos.measure,
      x: chordMode && selectedNotes[0]?.measure === pos.measure ? selectedNotes[0].x : pos.x,
      step: pos.step,
      octave: pos.staff === 0 ? 5 : 3,
      duration: activeDuration,
      dotted: activeRhythm === 'dot1' || undefined,
      doubleDotted: activeRhythm === 'dot2' || undefined,
      tuplet: activeRhythm === 'tuplet' || activeRhythm === 'triplet' || activeRhythm === 'quintuplet' || undefined,
      accidental: pos.type === 'note' ? activeAccidental || undefined : undefined,
      grace: pos.type === 'note' && graceMode ? true : undefined,
      beam: activeBeam !== 'auto' ? activeBeam : undefined,
      voice: activeVoice,
      type: pos.type,
      stem: pos.step >= 5 ? 'down' : 'up',
    };
    commitDoc(
      (prev) => ({ ...prev, notes: [...prev.notes, nextEl] }),
      `Inserted ${pos.type === 'rest' ? 'rest' : 'note'} in Measure ${pos.measure + 1}`
    );
    setSelection({ kind: pos.type === 'rest' ? 'rest' : 'note', ids: [id] });
  };

  const handleUpdateNote = (updated) => {
    commitDoc(
      (prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (n.id === updated.id ? updated : n)),
      }),
      'Updated note properties'
    );
  };

  const handleDeleteNote = (id) => {
    commitDoc(
      (prev) => ({ ...prev, notes: prev.notes.filter((n) => n.id !== id) }),
      'Removed element from preview'
    );
    setSelection({ kind: 'none', ids: [] });
  };

  const handleDeleteSelection = () => {
    if (selectedNoteIds.size > 0) {
      commitDoc(
        (prev) => ({ ...prev, notes: prev.notes.filter((n) => !selectedNoteIds.has(n.id)) }),
        `Deleted ${selectedNoteIds.size} selected item(s)`
      );
      setSelection({ kind: 'none', ids: [] });
    } else if (selection.kind === 'measure') {
      setDeleteMeasureIdx(selection.measureIndex);
    }
  };

  const handleCopy = () => {
    if (selectedNotes.length === 0) return;
    setClipboard(selectedNotes.map((n) => ({ ...n, id: undefined })));
    setStatusFeedback(`Copied ${selectedNotes.length} element(s) to prototype clipboard`);
  };

  const handlePaste = () => {
    if (clipboard.length === 0) return;
    const inserted = clipboard.map((item, idx) => ({
      ...item,
      id: `paste-${Date.now()}-${noteCounter.current++}-${idx}`,
      x: Math.min(148, (item.x || 30) + 16),
    }));
    commitDoc(
      (prev) => ({ ...prev, notes: [...prev.notes, ...inserted] }),
      `Pasted ${inserted.length} element(s)`
    );
    setSelection({
      kind: inserted.length > 1 ? 'multi' : inserted[0].type === 'rest' ? 'rest' : 'note',
      ids: inserted.map((n) => n.id),
    });
  };

  // Measure operations
  const activeMeasureIdx = selection.kind === 'measure'
    ? selection.measureIndex
    : Math.max(0, Math.min(doc.measures.length - 1, playbackMeasure - 1));

  const reindexMeasures = (measuresArr) =>
    measuresArr.map((m, idx) => ({ ...m, index: idx, number: idx + 1 }));

  const handleMeasureAction = (actionId, explicitIdx = activeMeasureIdx) => {
    const targetIdx = Math.max(0, Math.min(doc.measures.length - 1, explicitIdx));
    if (actionId === 'measure-properties') {
      setSelection({ kind: 'measure', measureIndex: targetIdx });
      return;
    }
    if (actionId === 'delete') {
      if (doc.measures.length <= 1) {
        setStatusFeedback('Cannot delete the only remaining measure');
        return;
      }
      setDeleteMeasureIdx(targetIdx);
      return;
    }
    if (actionId === 'add-before' || actionId === 'add-after') {
      const insertAt = actionId === 'add-before' ? targetIdx : targetIdx + 1;
      commitDoc((prev) => {
        const nextMeasures = [...prev.measures];
        nextMeasures.splice(insertAt, 0, {
          index: insertAt,
          number: insertAt + 1,
          timeSignature: null,
          barline: 'single',
          repeat: null,
          widthWeight: 1,
          dynamic: null,
          tempoMark: null,
          rehearsalMark: null,
          chordSymbol: null,
        });
        const shiftedNotes = prev.notes.map((n) =>
          n.measure >= insertAt ? { ...n, measure: n.measure + 1 } : n
        );
        return {
          ...prev,
          measures: reindexMeasures(nextMeasures),
          notes: shiftedNotes,
        };
      }, `Inserted measure ${insertAt + 1} (${doc.measures.length + 1} measures total)`);
      setSelection({ kind: 'measure', measureIndex: insertAt });
      setPlaybackMeasure(insertAt + 1);
      return;
    }
    if (actionId === 'insert-multiple') {
      commitDoc((prev) => {
        const nextMeasures = [...prev.measures];
        const added = [0, 1].map((offset) => ({
          index: targetIdx + 1 + offset,
          number: targetIdx + 2 + offset,
          timeSignature: null,
          barline: 'single',
          repeat: null,
          widthWeight: 1,
          dynamic: null,
          tempoMark: null,
          rehearsalMark: null,
          chordSymbol: null,
        }));
        nextMeasures.splice(targetIdx + 1, 0, ...added);
        const shiftedNotes = prev.notes.map((n) =>
          n.measure > targetIdx ? { ...n, measure: n.measure + 2 } : n
        );
        return { ...prev, measures: reindexMeasures(nextMeasures), notes: shiftedNotes };
      }, `Inserted 2 measures (${doc.measures.length + 2} measures total)`);
      return;
    }
    if (actionId === 'duplicate') {
      commitDoc((prev) => {
        const sourceMeasure = prev.measures[targetIdx];
        const nextMeasures = [...prev.measures];
        nextMeasures.splice(targetIdx + 1, 0, { ...sourceMeasure, barline: 'single' });
        const shifted = prev.notes.map((n) =>
          n.measure > targetIdx ? { ...n, measure: n.measure + 1 } : n
        );
        const cloned = prev.notes
          .filter((n) => n.measure === targetIdx)
          .map((n, idx) => ({
            ...n,
            id: `dup-${Date.now()}-${noteCounter.current++}-${idx}`,
            measure: targetIdx + 1,
          }));
        return {
          ...prev,
          measures: reindexMeasures(nextMeasures),
          notes: [...shifted, ...cloned],
        };
      }, `Duplicated Measure ${targetIdx + 1}`);
      return;
    }
    if (actionId === 'clear') {
      commitDoc(
        (prev) => ({
          ...prev,
          notes: prev.notes.filter((n) => n.measure !== targetIdx),
        }),
        `Cleared notes in Measure ${targetIdx + 1}`
      );
    }
  };

  const confirmDeleteMeasure = () => {
    if (deleteMeasureIdx === null || doc.measures.length <= 1) return;
    const idxToRemove = deleteMeasureIdx;
    commitDoc((prev) => {
      const nextMeasures = prev.measures.filter((_, idx) => idx !== idxToRemove);
      const nextNotes = prev.notes
        .filter((n) => n.measure !== idxToRemove)
        .map((n) => (n.measure > idxToRemove ? { ...n, measure: n.measure - 1 } : n));
      return {
        ...prev,
        measures: reindexMeasures(nextMeasures),
        notes: nextNotes,
      };
    }, `Deleted Measure ${idxToRemove + 1}`);
    setSelection({ kind: 'none', ids: [] });
    setPlaybackMeasure(Math.max(1, Math.min(doc.measures.length - 1, playbackMeasure)));
    setDeleteMeasureIdx(null);
  };

  // Toolbox handlers
  const handleApplyClef = (clefId, staffIndex = 0, target = 'staff') => {
    setActiveToolboxTool(`clef:${clefId}`);
    commitDoc((prev) => ({
      ...prev,
      parts: prev.parts.map((part, pIdx) =>
        pIdx === 0
          ? {
              ...part,
              staves: part.staves.map((st, sIdx) =>
                sIdx === staffIndex ? { ...st, clef: clefId } : st
              ),
            }
          : part
      ),
    }), `Applied ${clefId} clef (${target})`);
  };

  const handleApplyAccidental = (accId) => {
    setActiveAccidental((curr) => (curr === accId ? null : accId));
    setActiveToolboxTool(`acc:${accId}`);
    if (selectedNoteIds.size > 0) {
      commitDoc((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          selectedNoteIds.has(n.id) && n.type !== 'rest'
            ? { ...n, accidental: n.accidental === accId ? undefined : accId }
            : n
        ),
      }), `Toggled ${accId} accidental on selection`);
    }
  };

  const handleApplyArticulation = (artId) => {
    setActiveToolboxTool(`art:${artId}`);
    if (selectedNoteIds.size > 0) {
      commitDoc((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          selectedNoteIds.has(n.id) && n.type !== 'rest'
            ? { ...n, articulation: n.articulation === artId ? undefined : artId }
            : n
        ),
      }), `Applied ${artId} articulation`);
    } else {
      setStatusFeedback(`Selected ${artId} tool (click a note to apply)`);
    }
  };

  const handleApplyVoice = (voiceNum) => {
    setActiveVoice(voiceNum);
    if (selectedNoteIds.size > 0) {
      commitDoc((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          selectedNoteIds.has(n.id) ? { ...n, voice: voiceNum } : n
        ),
      }), `Assigned selection to Voice ${voiceNum}`);
    } else {
      setStatusFeedback(`Active input layer: Voice ${voiceNum}`);
    }
  };

  const handleExecuteCommand = (cmd) => {
    switch (cmd.id) {
      case 'cmd-add-measure':
        handleMeasureAction('add-after');
        break;
      case 'cmd-change-clef':
        handleApplyClef('alto', 0, 'staff');
        break;
      case 'cmd-key-sig':
        commitDoc((prev) => ({ ...prev, metadata: { ...prev.metadata, initialKey: 'G / Em (1♯)' } }), 'Changed key signature to G / Em (1♯)');
        break;
      case 'cmd-time-sig':
        commitDoc((prev) => ({ ...prev, metadata: { ...prev.metadata, initialTime: '4/4' } }), 'Changed initial time signature to 4/4');
        break;
      case 'cmd-add-tempo':
        commitDoc((prev) => ({
          ...prev,
          measures: prev.measures.map((m, i) => (i === activeMeasureIdx ? { ...m, tempoMark: 'Allegro' } : m)),
        }), `Added tempo mark in Measure ${activeMeasureIdx + 1}`);
        break;
      case 'cmd-add-staccato':
        handleApplyArticulation('staccato');
        break;
      case 'cmd-change-voice':
        handleApplyVoice(activeVoice >= 4 ? 1 : activeVoice + 1);
        break;
      case 'cmd-add-repeat':
        commitDoc((prev) => ({
          ...prev,
          measures: prev.measures.map((m, i) => (i === activeMeasureIdx ? { ...m, barline: 'repeat-end' } : m)),
        }), `Added end repeat to Measure ${activeMeasureIdx + 1}`);
        break;
      case 'cmd-score-info':
        setScoreInfoOpen(true);
        break;
      case 'cmd-add-instrument':
        setInstrumentPickerOpen(true);
        break;
      case 'cmd-fit-page':
        setZoom(0.85);
        setStatusFeedback('Zoom set to Fit Page (85%)');
        break;
      case 'cmd-toggle-margins':
        setShowMargins((v) => !v);
        break;
      default:
        break;
    }
  };

  const handleContextMenuAction = (actionId, ctx) => {
    if (ctx.kind === 'measure') {
      if (actionId === 'insert-before') handleMeasureAction('add-before', ctx.measureIndex);
      else if (actionId === 'insert-after') handleMeasureAction('add-after', ctx.measureIndex);
      else if (actionId === 'duplicate') handleMeasureAction('duplicate', ctx.measureIndex);
      else if (actionId === 'delete-measure') handleMeasureAction('delete', ctx.measureIndex);
      else if (actionId === 'add-repeat') {
        commitDoc((prev) => ({
          ...prev,
          measures: prev.measures.map((m, i) => (i === ctx.measureIndex ? { ...m, barline: 'repeat-end' } : m)),
        }), `Added repeat barline on Measure ${ctx.measureIndex + 1}`);
      } else if (actionId === 'measure-properties') {
        setSelection({ kind: 'measure', measureIndex: ctx.measureIndex });
      }
      return;
    }

    const noteId = ctx.id;
    if (actionId === 'edit-note') {
      setSelection({ kind: 'note', ids: [noteId] });
      setInspectorSheetOpen(true);
    } else if (actionId === 'change-duration') {
      commitDoc((prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (n.id === noteId ? { ...n, duration: '4' } : n)),
      }), 'Changed duration to Quarter Note');
    } else if (actionId === 'add-accidental') {
      commitDoc((prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (n.id === noteId ? { ...n, accidental: 'sharp' } : n)),
      }), 'Added sharp accidental');
    } else if (actionId === 'add-fingering') {
      commitDoc((prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (n.id === noteId ? { ...n, finger: '3' } : n)),
      }), 'Added fingering (3)');
    } else if (actionId === 'add-articulation') {
      commitDoc((prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (n.id === noteId ? { ...n, articulation: 'staccato' } : n)),
      }), 'Added staccato articulation');
    } else if (actionId === 'copy') {
      const target = doc.notes.find((n) => n.id === noteId);
      if (target) setClipboard([{ ...target, id: undefined }]);
    } else if (actionId === 'delete-note') {
      handleDeleteNote(noteId);
    }
  };

  // Recognition issue controls
  const issueIdx = activeIssue ? issues.findIndex((i) => i.id === activeIssue.id) : -1;
  const switchIssue = (nextIssue) => {
    const next = new URLSearchParams(searchParams);
    next.set('issue', nextIssue.id);
    if (importId) {
      next.set('import', importId);
      next.set('returnTo', `/review/${importId}?issue=${nextIssue.id}`);
    }
    setSearchParams(next, { replace: true });
  };
  const activeIssueState = activeIssue?.status || (activeIssue?.resolved ? 'corrected' : 'unreviewed');
  const toggleIssueCorrected = () => {
    if (!activeIssue || !importId) return;
    setIssueStatus(importId, activeIssue.id, activeIssueState === 'unreviewed' ? 'corrected' : 'unreviewed');
  };

  if (!score) {
    return (
      <div className="px-8 py-16 text-center">
        <p className="type-body text-ink-primary">Score not found.</p>
        <Link to="/library" className="type-body-small text-brand hover:underline">Back to Repertoire</Link>
      </div>
    );
  }

  const backTarget = returnTo || (score?._pending && importId ? `/review/${importId}` : `/score/${scoreId}`);
  const backLabel = importId ? `Back to review · ${doc.metadata.title}` : 'Back';
  const scanPageNumber = activeIssue?.page || 1;
  const prototypeStatus = previewMode ? 'preview' : hasEdited ? 'unsaved' : 'editing';
  const modeLabel = previewMode
    ? 'Preview'
    : activeTool === 'note'
      ? 'Note Input'
      : activeTool === 'rest'
        ? 'Rest Input'
        : activeTool === 'delete'
          ? 'Delete'
          : 'Selection';

  const renderToolbox = () => (
    <EditorToolbox
      metadata={doc.metadata}
      parts={doc.parts}
      activeStaffIndex={selection.kind === 'staff' ? selection.staffIndex ?? 0 : 0}
      activeToolboxTool={activeToolboxTool}
      onOpenScoreInfo={() => setScoreInfoOpen(true)}
      onOpenInstrumentPicker={() => setInstrumentPickerOpen(true)}
      onRemoveInstrument={(partId) =>
        commitDoc((prev) => ({ ...prev, parts: prev.parts.filter((p) => p.id !== partId) }), 'Removed instrument')
      }
      onAddStaffToPart={(partId, clefKind) =>
        commitDoc((prev) => ({
          ...prev,
          parts: prev.parts.map((p) => {
            if (p.id !== partId) return p;
            if (clefKind === 'grand') {
              return {
                ...p,
                staves: [
                  { id: `staff-${Date.now()}-0`, index: 0, name: 'Treble Staff', clef: 'treble', visible: true, voices: [1, 2, 3, 4], transposition: 'Concert pitch' },
                  { id: `staff-${Date.now()}-1`, index: 1, name: 'Bass Staff', clef: 'bass', visible: true, voices: [1, 2, 3, 4], transposition: 'Concert pitch' },
                ],
              };
            }
            const idx = p.staves.length;
            return {
              ...p,
              staves: [...p.staves, { id: `staff-${Date.now()}`, index: idx, name: `Staff ${idx + 1}`, clef: clefKind, visible: true, voices: [1, 2, 3, 4], transposition: 'Concert pitch' }],
            };
          }),
        }), 'Updated part staves')
      }
      onRemoveStaffFromPart={(partId) =>
        commitDoc((prev) => ({
          ...prev,
          parts: prev.parts.map((p) => (p.id === partId && p.staves.length > 1 ? { ...p, staves: p.staves.slice(0, -1) } : p)),
        }), 'Removed staff')
      }
      onToggleStaffVisibility={(partId, staffId) =>
        commitDoc((prev) => ({
          ...prev,
          parts: prev.parts.map((p) =>
            p.id === partId
              ? { ...p, staves: p.staves.map((s) => (s.id === staffId ? { ...s, visible: s.visible === false } : s)) }
              : p
          ),
        }), 'Toggled staff visibility')
      }
      onReorderParts={(idx, dir) =>
        commitDoc((prev) => {
          const nextParts = [...prev.parts];
          const swap = idx + dir;
          if (swap < 0 || swap >= nextParts.length) return prev;
          [nextParts[idx], nextParts[swap]] = [nextParts[swap], nextParts[idx]];
          return { ...prev, parts: nextParts };
        }, 'Reordered instruments')
      }
      onSelectPart={(partId) => setSelection({ kind: 'part', id: partId })}
      onApplyClef={handleApplyClef}
      onSelectKeySignature={(keyId) => {
        setActiveToolboxTool(`key:${keyId}`);
        if (keyId === 'custom-key' || keyId === 'change-key') {
          setScoreInfoOpen(true);
          return;
        }
        commitDoc((prev) => ({ ...prev, metadata: { ...prev.metadata, initialKey: keyId } }), `Set key signature: ${keyId}`);
      }}
      onSelectTimeSignature={(timeId) => {
        setActiveToolboxTool(`time:${timeId}`);
        if (timeId === 'custom-time') {
          setScoreInfoOpen(true);
          return;
        }
        commitDoc((prev) => ({ ...prev, metadata: { ...prev.metadata, initialTime: timeId } }), `Set time signature: ${timeId}`);
      }}
      onSelectAccidental={handleApplyAccidental}
      onMeasureAction={handleMeasureAction}
      onApplyBarline={(barId) => {
        setActiveToolboxTool(`bar:${barId}`);
        commitDoc((prev) => ({
          ...prev,
          measures: prev.measures.map((m, i) => (i === activeMeasureIdx ? { ...m, barline: barId } : m)),
        }), `Applied ${barId} barline on Measure ${activeMeasureIdx + 1}`);
      }}
      onApplyRepeat={(repId) => {
        setActiveToolboxTool(`repeat:${repId}`);
        if (repId === 'repeat-start' || repId === 'repeat-end' || repId === 'repeat-both') {
          const bar = repId === 'repeat-both' ? 'repeat-end' : repId;
          commitDoc((prev) => ({
            ...prev,
            measures: prev.measures.map((m, i) => (i === activeMeasureIdx ? { ...m, barline: bar } : m)),
          }), `Applied repeat barline on Measure ${activeMeasureIdx + 1}`);
        } else {
          commitDoc((prev) => ({
            ...prev,
            measures: prev.measures.map((m, i) => (i === activeMeasureIdx ? { ...m, repeat: repId } : m)),
          }), `Applied ${repId} mark on Measure ${activeMeasureIdx + 1}`);
        }
      }}
      onApplyDynamic={(dynId) => {
        setActiveToolboxTool(`dyn:${dynId}`);
        commitDoc((prev) => ({
          ...prev,
          measures: prev.measures.map((m, i) => (i === activeMeasureIdx ? { ...m, dynamic: dynId } : m)),
        }), `Placed dynamic "${dynId}" on Measure ${activeMeasureIdx + 1}`);
      }}
      onApplyTempo={(tempoObj) => {
        setActiveToolboxTool(`tempo:${tempoObj.id}`);
        if (tempoObj.id === 'bpm' || tempoObj.id === 'metronome') {
          setScoreInfoOpen(true);
          return;
        }
        commitDoc((prev) => ({
          ...prev,
          measures: prev.measures.map((m, i) => (i === activeMeasureIdx ? { ...m, tempoMark: tempoObj.label } : m)),
        }), `Placed mid-score tempo "${tempoObj.label}" on Measure ${activeMeasureIdx + 1}`);
      }}
      onApplyArticulation={handleApplyArticulation}
      onApplyOrnament={(ornId) => {
        setActiveToolboxTool(`orn:${ornId}`);
        if (ornId === 'grace') {
          setGraceMode((v) => !v);
          setStatusFeedback('Toggled Grace Note mode');
          return;
        }
        if (selectedNoteIds.size > 0) {
          commitDoc((prev) => ({
            ...prev,
            notes: prev.notes.map((n) => (selectedNoteIds.has(n.id) ? { ...n, ornament: n.ornament === ornId ? undefined : ornId } : n)),
          }), `Applied ${ornId} ornament`);
        } else {
          setStatusFeedback(`Selected ${ornId} ornament (select a note to attach)`);
        }
      }}
      onApplyTextTool={(txtId) => {
        setActiveToolboxTool(`txt:${txtId}`);
        if (txtId === 'rehearsal') {
          commitDoc((prev) => ({
            ...prev,
            measures: prev.measures.map((m, i) => (i === activeMeasureIdx ? { ...m, rehearsalMark: 'B' } : m)),
          }), `Placed Rehearsal Mark [B] on Measure ${activeMeasureIdx + 1}`);
        } else if (txtId === 'chord-symbol') {
          commitDoc((prev) => ({
            ...prev,
            measures: prev.measures.map((m, i) => (i === activeMeasureIdx ? { ...m, chordSymbol: 'Dm9' } : m)),
          }), `Placed Chord Symbol on Measure ${activeMeasureIdx + 1}`);
        } else if (txtId === 'fingering' && selectedNoteIds.size > 0) {
          commitDoc((prev) => ({
            ...prev,
            notes: prev.notes.map((n) => (selectedNoteIds.has(n.id) ? { ...n, finger: '3' } : n)),
          }), 'Added fingering (3) to selection');
        } else {
          setStatusFeedback(`Activated ${txtId} placement mode`);
        }
      }}
    />
  );

  const renderInspector = () => (
    <EditorInspector
      selection={selection}
      notes={doc.notes}
      measures={doc.measures}
      parts={doc.parts}
      metadata={doc.metadata}
      onSelectEntity={handleSelectEntity}
      onUpdateNote={handleUpdateNote}
      onDeleteNote={handleDeleteNote}
      onChangeMeasure={(idx, patch) =>
        commitDoc((prev) => ({
          ...prev,
          measures: prev.measures.map((m, i) => (i === idx ? { ...m, ...patch } : m)),
        }), `Updated Measure ${idx + 1}`)
      }
      onMeasureAction={handleMeasureAction}
      onChangeStaff={(partId, staffId, patch) =>
        commitDoc((prev) => ({
          ...prev,
          parts: prev.parts.map((p) =>
            p.id === partId
              ? { ...p, staves: p.staves.map((s) => (s.id === staffId ? { ...s, ...patch } : s)) }
              : p
          ),
        }), 'Updated staff properties')
      }
      onChangePart={(partId, patch) =>
        commitDoc((prev) => ({
          ...prev,
          parts: prev.parts.map((p) => (p.id === partId ? { ...p, ...patch } : p)),
        }), 'Updated part properties')
      }
      onRemovePart={(partId) => {
        commitDoc((prev) => ({
          ...prev,
          parts: prev.parts.filter((p) => p.id !== partId),
        }), 'Removed instrument part');
        setSelection({ kind: 'none', ids: [] });
      }}
      onChangeMetadata={(patch) =>
        commitDoc((prev) => ({ ...prev, metadata: { ...prev.metadata, ...patch } }), 'Updated score metadata')
      }
      onOpenScoreInfo={() => setScoreInfoOpen(true)}
      onBatchDuration={(dur) =>
        commitDoc((prev) => ({
          ...prev,
          notes: prev.notes.map((n) => (selectedNoteIds.has(n.id) ? { ...n, duration: dur } : n)),
        }), `Changed ${selectedNoteIds.size} items to duration ${NOTE_DURATIONS.find((d) => d.id === dur)?.shortLabel || dur}`)
      }
      onBatchVoice={(v) =>
        commitDoc((prev) => ({
          ...prev,
          notes: prev.notes.map((n) => (selectedNoteIds.has(n.id) ? { ...n, voice: v } : n)),
        }), `Assigned ${selectedNoteIds.size} items to Voice ${v}`)
      }
      onBatchArticulation={(art) =>
        commitDoc((prev) => ({
          ...prev,
          notes: prev.notes.map((n) => (selectedNoteIds.has(n.id) ? { ...n, articulation: art } : n)),
        }), 'Updated articulation on selection')
      }
      onCopySelected={handleCopy}
      onDeleteSelected={handleDeleteSelection}
    />
  );

  return (
    <TooltipProvider delayDuration={200}>
      <Surface tone="canvas" radius="none" border="none" className="flex h-dvh flex-col" data-qa="professional-score-editor">
        {/* A. Top Primary Header */}
        <EditorHeader
          backTarget={backTarget}
          backLabel={backLabel}
          title={doc.metadata.title}
          modeLabel={modeLabel}
          prototypeStatus={prototypeStatus}
          previewMode={previewMode}
          canUndo={past.length > 0}
          canRedo={future.length > 0}
          hasSelection={selectedNoteIds.size > 0 || selection.kind === 'measure'}
          hasClipboard={clipboard.length > 0}
          canShare={!score._pending}
          toolboxOpen={toolboxSheetOpen}
          inspectorOpen={inspectorSheetOpen}
          onOpenScoreInfo={() => setScoreInfoOpen(true)}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onCopy={handleCopy}
          onPaste={handlePaste}
          onDelete={handleDeleteSelection}
          onOpenCommandPalette={() => setCommandOpen(true)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onTogglePreview={() => setPreviewMode((v) => !v)}
          onOpenExport={() => setExportOpen(true)}
          onOpenShare={() => setSharingOpen(true)}
          onToggleToolbox={() => setToolboxSheetOpen(true)}
          onToggleInspector={() => setInspectorSheetOpen(true)}
          onToggleMargins={() => setShowMargins((v) => !v)}
          onResetPrototype={() => {
            setDoc(initialDoc);
            setPast([]);
            setFuture([]);
            setSelection({ kind: 'none', ids: [] });
            setHasEdited(false);
            setStatusFeedback('Reset editor to initial prototype state');
          }}
        />

        {/* B. Note Input Toolbar */}
        {!previewMode && (
          <NoteInputToolbar
            activeTool={activeTool}
            activeDuration={activeDuration}
            activeRhythm={activeRhythm}
            activeAccidental={activeAccidental}
            activeBeam={activeBeam}
            chordMode={chordMode}
            graceMode={graceMode}
            activeVoice={activeVoice}
            onSelectTool={(t) => {
              setActiveTool(t);
              setTiePending(null);
              setSlurPending(null);
            }}
            onSelectNoteDuration={(dur) => {
              setActiveDuration(dur);
              if (activeTool === 'rest') setActiveTool('note');
              if (selectedNoteIds.size > 0) {
                commitDoc((prev) => ({
                  ...prev,
                  notes: prev.notes.map((n) => (selectedNoteIds.has(n.id) ? { ...n, duration: dur } : n)),
                }), 'Updated duration');
              }
            }}
            onSelectRestDuration={(dur) => {
              setActiveDuration(dur);
              setActiveTool('rest');
              if (selectedNoteIds.size > 0) {
                commitDoc((prev) => ({
                  ...prev,
                  notes: prev.notes.map((n) => (selectedNoteIds.has(n.id) ? { ...n, duration: dur, type: 'rest' } : n)),
                }), 'Changed to rest');
              }
            }}
            onToggleRhythm={(r) => setActiveRhythm((curr) => (curr === r ? null : r))}
            onSelectAccidental={handleApplyAccidental}
            onToggleChordMode={() => setChordMode((v) => !v)}
            onToggleGraceMode={() => setGraceMode((v) => !v)}
            onCycleBeam={() => {
              const nextBeam = BEAM_CYCLE[(BEAM_CYCLE.indexOf(activeBeam) + 1) % BEAM_CYCLE.length];
              setActiveBeam(nextBeam);
              setStatusFeedback(`Beam mode: ${nextBeam}`);
            }}
            onSelectVoice={handleApplyVoice}
          />
        )}

        {/* Recognition Issue Review Bar (when opened from /review/:importId) */}
        {activeIssue && (
          <>
            <Surface tone="panel" radius="none" border="none" className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
              <div className="flex items-center gap-2 type-body-small">
                <AlertCircle className="icon-xs text-brand" aria-hidden="true" />
                <span className="font-medium text-brand">
                  Recognition issue {issueIdx + 1} of {issues.length}
                </span>
                <span className="text-ink-secondary">
                  · Page {activeIssue.page || 1} · Measure {activeIssue.measure} · {activeIssue.type}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <IconButton icon={ChevronLeft} label="Previous issue" tone="outline" size="xs" onClick={() => issueIdx > 0 && switchIssue(issues[issueIdx - 1])} disabled={issueIdx === 0} />
                <IconButton icon={ChevronRight} label="Next issue" tone="outline" size="xs" onClick={() => issueIdx < issues.length - 1 && switchIssue(issues[issueIdx + 1])} disabled={issueIdx >= issues.length - 1} />
                <Button size="xs" intent="secondary" onClick={toggleIssueCorrected}>
                  {activeIssueState === 'unreviewed' ? 'Mark corrected' : 'Mark unreviewed'}
                </Button>
                {returnTo && (
                  <Button size="xs" intent="primary" onClick={() => navigate(returnTo)}>
                    <ArrowLeft className="icon-xs" aria-hidden="true" /> Return to review
                  </Button>
                )}
              </div>
            </Surface>
            <Separator />
          </>
        )}

        {/* Workspace View Bar (Regular SegmentedControl + Live Prototype Action Status) */}
        <Surface tone="canvas" radius="none" border="none" className="flex flex-wrap items-center justify-between gap-2 px-4 py-1.5">
          <div className="flex items-center gap-2">
            <SegmentedControl value={view} onValueChange={setView} size="regular" aria-label="View mode">
              <SegmentedControlItem value="score">
                <Music2 className="icon-sm" />
                <span>Score</span>
              </SegmentedControlItem>
              <SegmentedControlItem value="original">
                <ScanLine className="icon-sm" />
                <span>Original</span>
              </SegmentedControlItem>
              <SegmentedControlItem value="split">
                <ChevronLeft className="icon-sm" />
                <span>Side by side</span>
              </SegmentedControlItem>
            </SegmentedControl>

            <span className="xl:hidden">
              <Button
                intent="quiet"
                size="xs"
                onClick={() => setToolboxSheetOpen(true)}
              >
                <PanelLeft className="icon-xs" aria-hidden="true" />
                <span>Tools</span>
              </Button>
            </span>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            {statusFeedback ? (
              <span className="inline-flex items-center gap-1.5 type-caption text-brand" data-qa="editor-status-feedback">
                <Check className="icon-xs" aria-hidden="true" />
                <span>{statusFeedback}</span>
              </span>
            ) : (
              <span className="type-detail text-ink-tertiary">
                Click note, measure, clef, or title to inspect properties
              </span>
            )}
            {tiePending && <Badge variant="secondary" shape="pill">Tie pending…</Badge>}
            {slurPending && <Badge variant="secondary" shape="pill">Slur pending…</Badge>}
          </div>
        </Surface>
        <Separator />

        {/* Main 3-Column Editor Workspace */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* C. Left Sidebar — 8-Category Professional Toolbox (Desktop >=1280px) */}
          {!previewMode && (
            <>
              <aside
                aria-label="Notation toolbox"
                className="hidden w-60 shrink-0 overflow-y-auto xl:block"
                data-qa="editor-left-toolbox"
              >
                <Surface tone="panel" radius="none" border="none" className="min-h-full p-2.5">
                  {renderToolbox()}
                </Surface>
              </aside>
              <Separator orientation="vertical" className="hidden xl:block" />
            </>
          )}

          {/* D. Center Canvas — Warm Paper Archival Backdrop + Multi-system Score Folio */}
          <main
            className="min-w-0 flex-1 overflow-auto p-4 sm:p-6"
            data-qa="editor-center-canvas"
          >
            {view === 'original' ? (
              <Surface padding="sm" className="mx-auto max-w-md">
                <MockScanPage
                  seed={scoreId + '-orig'}
                  page={scanPageNumber}
                  className="aspect-[3/4] w-full"
                  showHighlight={!!activeIssue}
                  highlightMeasure={activeIssue?.measure}
                />
                <p className="mt-2 text-center type-metadata text-ink-secondary">
                  Original scan (preview) · Page {scanPageNumber}
                </p>
              </Surface>
            ) : view === 'split' ? (
              <div className="flex flex-col gap-4 xl:flex-row">
                <div className="xl:w-80 xl:shrink-0">
                  <p className="mb-2 type-caption text-ink-tertiary">Original Scan</p>
                  <Surface padding="sm">
                    <MockScanPage
                      seed={scoreId + '-orig'}
                      page={scanPageNumber}
                      className="aspect-[3/4] w-full"
                      showHighlight={!!activeIssue}
                      highlightMeasure={activeIssue?.measure}
                    />
                  </Surface>
                </div>
                <div className="min-w-0 flex-1 overflow-x-auto">
                  <p className="mb-2 type-caption text-ink-tertiary">Engraved Score</p>
                  <ProfessionalScoreCanvas
                    metadata={doc.metadata}
                    parts={doc.parts}
                    measures={doc.measures}
                    notes={doc.notes}
                    selection={selection}
                    activeTool={activeTool}
                    activeVoice={activeVoice}
                    zoom={zoom}
                    activeMeasureNumber={playbackMeasure}
                    activeIssueMeasure={activeIssue?.measure}
                    isPlaying={isPlaying}
                    playbackMeasure={playbackMeasure}
                    showMargins={showMargins}
                    previewMode={previewMode}
                    highlightVoices={highlightVoices}
                    onSelectEntity={handleSelectEntity}
                    onContextEntity={setContextMenu}
                    onCanvasAddElement={handleCanvasAddElement}
                    onDeleteNote={handleDeleteNote}
                  />
                </div>
              </div>
            ) : (
              <ProfessionalScoreCanvas
                metadata={doc.metadata}
                parts={doc.parts}
                measures={doc.measures}
                notes={doc.notes}
                selection={selection}
                activeTool={activeTool}
                activeVoice={activeVoice}
                zoom={zoom}
                activeMeasureNumber={playbackMeasure}
                activeIssueMeasure={activeIssue?.measure}
                isPlaying={isPlaying}
                playbackMeasure={playbackMeasure}
                showMargins={showMargins}
                previewMode={previewMode}
                highlightVoices={highlightVoices}
                onSelectEntity={handleSelectEntity}
                onContextEntity={setContextMenu}
                onCanvasAddElement={handleCanvasAddElement}
                onDeleteNote={handleDeleteNote}
              />
            )}
          </main>

          {/* E. Right Context Inspector (Desktop >=1280px) */}
          {!previewMode && (
            <>
              <Separator orientation="vertical" className="hidden xl:block" />
              <aside
                aria-label="Context inspector"
                className="hidden w-72 shrink-0 overflow-y-auto xl:block"
                data-qa="editor-right-inspector"
              >
                <Surface tone="panel" radius="none" border="none" className="min-h-full p-3.5">
                  {renderInspector()}
                </Surface>
              </aside>
            </>
          )}
        </div>

        {/* Mobile / Tablet Quick Inspector Banner */}
        {!previewMode && (
          <InspectorMobileTrigger
            label={
              selection.kind === 'none'
                ? 'Open Inspector'
                : selection.kind === 'measure'
                  ? `Inspect Measure ${(selection.measureIndex ?? 0) + 1}`
                  : selection.kind === 'multi'
                    ? `Edit ${selectedNotes.length} selected items`
                    : `Inspect ${selection.kind}`
            }
            onClick={() => setInspectorSheetOpen(true)}
          />
        )}

        {/* F. Bottom Transport & Status Bar */}
        <EditorTransportBar
          isPlaying={isPlaying}
          playbackMeasure={playbackMeasure}
          totalMeasures={doc.measures.length}
          tempo={doc.metadata.initialTempo}
          activeVoice={activeVoice}
          zoom={zoom}
          currentPage={scanPageNumber}
          totalPages={Math.max(1, Math.ceil(doc.measures.length / 8))}
          showMargins={showMargins}
          highlightVoices={highlightVoices}
          previewMode={previewMode}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onStopPlay={() => {
            setIsPlaying(false);
            setPlaybackMeasure(1);
          }}
          onPrevMeasure={() => {
            const nextM = Math.max(1, playbackMeasure - 1);
            setPlaybackMeasure(nextM);
            setSelection({ kind: 'measure', measureIndex: nextM - 1 });
          }}
          onNextMeasure={() => {
            const nextM = Math.min(doc.measures.length, playbackMeasure + 1);
            setPlaybackMeasure(nextM);
            setSelection({ kind: 'measure', measureIndex: nextM - 1 });
          }}
          onOpenScoreInfo={() => setScoreInfoOpen(true)}
          onSelectVoice={handleApplyVoice}
          onZoomIn={() => setZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(2)))}
          onZoomOut={() => setZoom((z) => Math.max(0.6, +(z - 0.1).toFixed(2)))}
          onFitPage={() => setZoom(0.85)}
          onFitWidth={() => setZoom(1.05)}
          onToggleMargins={setShowMargins}
          onToggleHighlightVoices={setHighlightVoices}
          onTogglePreview={setPreviewMode}
        />

        {/* Dialogs, Command Palette & Menus */}
        <ScoreInformationDialog
          open={scoreInfoOpen}
          onOpenChange={setScoreInfoOpen}
          metadata={doc.metadata}
          onApply={(nextMeta) =>
            commitDoc((prev) => ({ ...prev, metadata: { ...prev.metadata, ...nextMeta } }), 'Updated Score Information')
          }
        />

        <InstrumentPickerDialog
          open={instrumentPickerOpen}
          onOpenChange={setInstrumentPickerOpen}
          onAddInstrument={(inst) => {
            const partId = `part-${inst.id}-${Date.now()}`;
            commitDoc((prev) => ({
              ...prev,
              parts: [
                ...prev.parts,
                {
                  id: partId,
                  name: inst.name,
                  family: inst.family,
                  transposition: inst.transposition,
                  visible: true,
                  mute: false,
                  solo: false,
                  staves: inst.defaultStaves.map((clef, sIdx) => ({
                    id: `${partId}-staff-${sIdx}`,
                    index: sIdx,
                    name: `${inst.name} ${sIdx + 1}`,
                    clef,
                    visible: true,
                    voices: [1, 2, 3, 4],
                    transposition: inst.transposition,
                  })),
                },
              ],
            }), `Added ${inst.name} to Instruments & Staves`);
            setSelection({ kind: 'part', id: partId });
          }}
        />

        <CommandPaletteDialog
          open={commandOpen}
          onOpenChange={setCommandOpen}
          onExecuteCommand={handleExecuteCommand}
        />

        <KeyboardShortcutsDialog
          open={shortcutsOpen}
          onOpenChange={setShortcutsOpen}
        />

        <ExportPrototypeDialog
          open={exportOpen}
          onOpenChange={setExportOpen}
          scoreTitle={doc.metadata.title}
        />

        <DeleteMeasureDialog
          open={deleteMeasureIdx !== null}
          onOpenChange={(v) => !v && setDeleteMeasureIdx(null)}
          measureNumber={(deleteMeasureIdx ?? 0) + 1}
          onConfirm={confirmDeleteMeasure}
        />

        <SharingDialog open={sharingOpen} onOpenChange={setSharingOpen} score={score} />

        <EditorContextMenu
          context={contextMenu}
          onClose={() => setContextMenu(null)}
          onAction={handleContextMenuAction}
        />

        {/* Mobile / Tablet Toolbox Drawer */}
        <Sheet open={toolboxSheetOpen} onOpenChange={setToolboxSheetOpen}>
          <SheetContent side="left" className="w-80 max-w-[90vw] overflow-y-auto">
            <SheetHeader>
              <SheetTitle>Notation Toolbox</SheetTitle>
            </SheetHeader>
            <div className="mt-3">
              {renderToolbox()}
            </div>
          </SheetContent>
        </Sheet>

        {/* Mobile / Tablet Context Inspector Sheet */}
        <Sheet open={inspectorSheetOpen} onOpenChange={setInspectorSheetOpen}>
          <SheetContent side="bottom" className="max-h-[75dvh] overflow-y-auto">
            <SheetHeader>
              <SheetTitle>Inspector</SheetTitle>
            </SheetHeader>
            <div className="mt-3">
              {renderInspector()}
            </div>
          </SheetContent>
        </Sheet>
      </Surface>
    </TooltipProvider>
  );
}
