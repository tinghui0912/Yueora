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
  Columns2,
} from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { getScoreNotation } from '@/lib/scoreNotation';
import { buildInitialEditorScore } from '@/lib/editorScoreMock';
import { resolveOriginalSource } from '@/lib/editorOriginalSource';
import { resolveEditorReturnTarget } from '@/lib/editorNavigation';
import { resolveInitialFileName, validateScoreFileName } from '@/lib/scoreFileName';
import {
  PLAYBACK_SPEED_DEFAULT,
  clampPlaybackSpeed,
  computeEffectiveTempo,
  computeMeasureDurationMs,
  resolveTimeSignature,
  resolveWrittenTempo,
} from '@/lib/editorPlayback';
import { useToast } from '@/components/ui/use-toast';
import ProfessionalScoreCanvas from '@/components/editor/ProfessionalScoreCanvas';
import OriginalScanViewer from '@/components/editor/OriginalScanViewer';
import EditorHeader from '@/components/editor/EditorHeader';
import NoteInputToolbar from '@/components/editor/NoteInputToolbar';
import EditorToolbox from '@/components/editor/EditorToolbox';
import EditorInspector from '@/components/editor/EditorInspector';
import EditorTransportBar from '@/components/editor/EditorTransportBar';
import EditorContextMenu from '@/components/editor/EditorContextMenu';
import {
  CustomKeyDialog,
  CustomTimeDialog,
  InsertMultipleMeasuresDialog,
  CommandPaletteDialog,
  KeyboardShortcutsDialog,
  DeleteMeasureDialog,
} from '@/components/editor/EditorDialogs';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Separator } from '@/components/ui/separator';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { SegmentedControl, SegmentedControlItem } from '@/components/patterns/SegmentedControl';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';

const BEAM_CYCLE = ['auto', 'start', 'continue', 'end'];
const LAYOUT_STORAGE_PREFIX = 'yueora-editor-layout-mode';
const SHORTCUT_DURATION_MAP = {
  '7': '1',
  '6': '2',
  '5': '4',
  '4': '8',
  '3': '16',
  '2': '32',
};

function getViewportBucket() {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w < 768) return 'mobile';
  if (w < 1024 && w <= h) return 'tablet-portrait';
  return 'desktop';
}

function getResponsiveDefaultLayout() {
  return getViewportBucket() === 'desktop' ? 'page' : 'system';
}

function getLayoutStorageKey() {
  return `${LAYOUT_STORAGE_PREFIX}-${getViewportBucket()}`;
}

export default function Editor() {
  const { scoreId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();

  const score = usePrototypeStore((s) => s.getScoreOrDraft(scoreId));
  const storedEditorDoc = usePrototypeStore((s) => s.editorDocuments?.[scoreId] ?? null);
  const storedScoreNotes = usePrototypeStore((s) => s.scoreNotes?.[scoreId] ?? null);
  const saveEditorDocument = usePrototypeStore((s) => s.saveEditorDocument);
  const imports = usePrototypeStore((s) => s.imports) || [];

  // Recognition review return context
  const importId = searchParams.get('import') || location.state?.importId || null;
  const activeIssueId = searchParams.get('issue') || location.state?.activeIssueId || null;
  const resolvedReturnTarget = useMemo(
    () =>
      resolveEditorReturnTarget({
        stateReturnTo: location.state?.returnTo,
        queryReturnTo: searchParams.get('returnTo'),
        importId,
        activeIssueId,
        scoreId,
      }),
    [location.state?.returnTo, searchParams, importId, activeIssueId, scoreId]
  );
  const returnTo = importId ? resolvedReturnTarget : null;

  const activeImport = useMemo(
    () =>
      (importId ? imports.find((i) => i.id === importId) : null) ||
      imports.find((i) => i.scoreId === scoreId) ||
      null,
    [imports, importId, scoreId]
  );

  const originalSource = useMemo(
    () => resolveOriginalSource({ score, importRecord: activeImport }),
    [score, activeImport]
  );
  const hasOriginalSource = originalSource.hasOriginalSource;

  const issues = usePrototypeStore((s) => (importId ? s.recognitionIssues[importId] || [] : []));
  const setIssueStatus = usePrototypeStore((s) => s.setRecognitionIssueStatus);
  const activeIssue = useMemo(() => issues.find((i) => i.id === activeIssueId) || null, [issues, activeIssueId]);

  const [initialDoc] = useState(() => {
    if (
      storedEditorDoc &&
      storedEditorDoc.metadata &&
      storedEditorDoc.piano &&
      Array.isArray(storedEditorDoc.measures) &&
      Array.isArray(storedEditorDoc.notes)
    ) {
      return {
        metadata: { ...storedEditorDoc.metadata },
        piano: {
          ...storedEditorDoc.piano,
          staves: (storedEditorDoc.piano.staves || []).map((st) => ({ ...st })),
        },
        measures: storedEditorDoc.measures.map((m) => ({ ...m })),
        notes: storedEditorDoc.notes.map((n) => ({ ...n })),
      };
    }

    const base = getScoreNotation(score, scoreId);
    const seedNotes =
      Array.isArray(storedScoreNotes) && storedScoreNotes.length > 0
        ? storedScoreNotes
        : scoreId === 'interstellar'
          ? null
          : base.notes;
    return buildInitialEditorScore(score, scoreId, seedNotes);
  });

  // Document state + undo/redo stack + persistence Save tracking
  const [doc, setDoc] = useState(initialDoc);
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(initialDoc));
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const savingLockRef = useRef(false);
  const saveNavTimerRef = useRef(null);
  // File Name (document identity) is independent from doc.metadata.title (printed score title)
  const [initialFileName] = useState(() =>
    resolveInitialFileName({
      storedFileName: storedEditorDoc?.fileName,
      scoreName: score?.title,
      metadataTitle: initialDoc?.metadata?.title,
    })
  );
  const [fileName, setFileName] = useState(initialFileName);
  const [savedFileName, setSavedFileName] = useState(initialFileName);
  const isDirty = useMemo(
    () => JSON.stringify(doc) !== savedSnapshot || fileName !== savedFileName,
    [doc, savedSnapshot, fileName, savedFileName]
  );
  const [originalPage, setOriginalPage] = useState(() => activeIssue?.page || 1);

  useEffect(() => {
    if (activeIssue?.page) {
      setOriginalPage(Math.max(1, activeIssue.page));
    }
  }, [activeIssue?.id, activeIssue?.page]);

  useEffect(() => {
    return () => {
      if (saveNavTimerRef.current) window.clearTimeout(saveNavTimerRef.current);
    };
  }, []);

  // Canonical interaction state: Select vs Input (Note | Rest), RH/LH independent voice, One-shot placement
  const [selection, setSelection] = useState(/** @type {Record<string, any>} */ ({ kind: 'none', ids: [] }));
  const [editorMode, setEditorMode] = useState('select');
  const [inputType, setInputType] = useState('note');
  const [activeNoteDuration, setActiveNoteDuration] = useState('4');
  const [activeRestDuration, setActiveRestDuration] = useState('4');
  const [activeRhythm, setActiveRhythm] = useState(null);
  const [activeAccidental, setActiveAccidental] = useState(null);
  const [activeBeam, setActiveBeam] = useState('auto');
  const [chordMode, setChordMode] = useState(false);
  const [graceMode, setGraceMode] = useState(false);
  const [activeVoiceByStaff, setActiveVoiceByStaff] = useState({ 0: 1, 1: 1 });
  const [activeInputStaff, setActiveInputStaff] = useState(0);
  const [fingerParenthesized, setFingerParenthesized] = useState(false);
  const [pendingOneShotPlacement, setPendingOneShotPlacement] = useState(null);

  // Recognition compare view (score | original | split) vs Canvas layoutMode (page | system)
  const [view, setView] = useState('score');
  const [layoutMode, setLayoutMode] = useState(() => {
    try {
      const saved = window.sessionStorage?.getItem(getLayoutStorageKey());
      if (saved === 'page' || saved === 'system') return saved;
    } catch {
      // ignore storage failure
    }
    return getResponsiveDefaultLayout();
  });
  const currentBucketRef = useRef(getViewportBucket());
  const [isMobileViewport, setIsMobileViewport] = useState(() => getViewportBucket() === 'mobile');

  const [zoom, setZoom] = useState(1);
  const [showMargins, setShowMargins] = useState(true);
  const [highlightVoices, setHighlightVoices] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackMeasure, setPlaybackMeasure] = useState(1);
  // Temporary transport setting — never part of the score document, history, or Save
  const [playbackSpeedPercent, setPlaybackSpeedPercent] = useState(PLAYBACK_SPEED_DEFAULT);
  const [statusFeedback, setStatusFeedback] = useState('');

  // Pending note connection helpers (Tie / Slur)
  const [tiePending, setTiePending] = useState(null);
  const [slurPending, setSlurPending] = useState(null);
  const [connectionMode, setConnectionMode] = useState(null); // null | 'tie' | 'slur'
  const [clipboard, setClipboard] = useState([]);
  const noteCounter = useRef(0);

  // Dialogs, drawers, Inspector navigation & context menu
  const [focusTempoSignal, setFocusTempoSignal] = useState(0);
  const [customKeyTarget, setCustomKeyTarget] = useState(null); // null | 'measure' | 'score'
  const [customTimeTarget, setCustomTimeTarget] = useState(null); // null | 'measure' | 'score'
  const [insertMultipleIdx, setInsertMultipleIdx] = useState(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [deleteMeasureIdx, setDeleteMeasureIdx] = useState(null);
  const [toolboxSheetOpen, setToolboxSheetOpen] = useState(false);
  const [inspectorSheetOpen, setInspectorSheetOpen] = useState(false);
  const [desktopInspectorOpen, setDesktopInspectorOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);

  const notifyFeedback = (msg, isWarning = false) => {
    setStatusFeedback(msg);
    if (isWarning) {
      toast({ title: 'Action requires target or compatible selection', description: msg });
    }
  };

  const handleChangeLayoutMode = (nextMode) => {
    setLayoutMode(nextMode);
    try {
      window.sessionStorage?.setItem(getLayoutStorageKey(), nextMode);
    } catch {
      // ignore
    }
    setStatusFeedback(`Switched to ${nextMode === 'system' ? 'Continuous View' : 'Page View'}`);
  };

  useEffect(() => {
    if (isDirty && saveStatus === 'saved') {
      setSaveStatus('idle');
    }
  }, [isDirty, saveStatus]);

  const handleSave = () => {
    if (savingLockRef.current || saveStatus === 'saving') return;
    if (!isDirty && saveStatus !== 'error') return;
    savingLockRef.current = true;
    setSaveStatus('saving');

    const simulateFail = searchParams.get('simulateSaveError') === 'true';
    const res = saveEditorDocument(scoreId, { ...doc, fileName }, { simulateFail });
    if (!res?.ok) {
      savingLockRef.current = false;
      setSaveStatus('error');
      setStatusFeedback(res?.error || 'Failed to save changes.');
      toast({
        title: 'Save failed',
        description: res?.error || 'Could not persist score changes. Please retry.',
      });
      return;
    }

    setSavedSnapshot(JSON.stringify(doc));
    setSavedFileName(fileName);
    setSaveStatus('saved');
    setStatusFeedback('Saved score document');
    toast({
      title: 'Score saved',
      description: `${fileName} changes saved.`,
    });

    if (saveNavTimerRef.current) window.clearTimeout(saveNavTimerRef.current);
    saveNavTimerRef.current = window.setTimeout(() => {
      savingLockRef.current = false;
      navigate(resolvedReturnTarget);
    }, 180);
  };

  useEffect(() => {
    const handleResize = () => {
      const nextBucket = getViewportBucket();
      setIsMobileViewport(nextBucket === 'mobile');
      if (nextBucket !== currentBucketRef.current) {
        currentBucketRef.current = nextBucket;
        try {
          const saved = window.sessionStorage?.getItem(getLayoutStorageKey());
          if (saved === 'page' || saved === 'system') {
            setLayoutMode(saved);
            return;
          }
        } catch {
          // ignore
        }
        setLayoutMode(getResponsiveDefaultLayout());
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Mutually exclusive drawers on Tablet/Mobile
  const openToolboxDrawer = () => {
    setInspectorSheetOpen(false);
    setToolboxSheetOpen(true);
  };
  const openInspectorDrawer = () => {
    setToolboxSheetOpen(false);
    setInspectorSheetOpen(true);
  };

  // Rename only updates the File Name — never metadata.title, the Canvas title, or the Inspector
  const handleRenameFile = (nextName) => {
    const result = validateScoreFileName(nextName);
    if (!result.ok) {
      toast({ title: 'Cannot rename score', description: result.error });
      return false;
    }
    if (result.value !== fileName) {
      setFileName(result.value);
      setStatusFeedback(`Renamed file to ${result.value}`);
    }
    return true;
  };

  // Simulated playback cursor: one timeout per measure, duration driven by written tempo × Playback Speed
  const writtenTempo = useMemo(
    () =>
      resolveWrittenTempo({
        measures: doc.measures,
        measureNumber: playbackMeasure,
        initialTempo: doc.metadata.initialTempo,
      }),
    [doc.measures, playbackMeasure, doc.metadata.initialTempo]
  );
  const effectivePlaybackTempo = computeEffectiveTempo(writtenTempo, playbackSpeedPercent);
  const measureDurationMs = useMemo(
    () =>
      computeMeasureDurationMs({
        writtenTempo,
        speedPercent: playbackSpeedPercent,
        timeSignature: resolveTimeSignature({
          measures: doc.measures,
          measureNumber: playbackMeasure,
          initialTime: doc.metadata.initialTime,
        }),
      }),
    [writtenTempo, playbackSpeedPercent, doc.measures, playbackMeasure, doc.metadata.initialTime]
  );

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = window.setTimeout(() => {
      setPlaybackMeasure((curr) => (curr >= doc.measures.length ? 1 : curr + 1));
    }, measureDurationMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, playbackMeasure, measureDurationMs, doc.measures.length]);

  // Keep playback position valid if measures are removed
  useEffect(() => {
    if (playbackMeasure > doc.measures.length) {
      setPlaybackMeasure(Math.max(1, doc.measures.length));
    }
  }, [playbackMeasure, doc.measures.length]);

  const commitDoc = (updater, feedbackText = '') => {
    setDoc((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      setPast((p) => [...p.slice(-24), prev]);
      setFuture([]);
      return next;
    });
    if (feedbackText) setStatusFeedback(feedbackText);
  };

  const handleUndo = () => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [doc, ...f]);
    setDoc(previous);
    // Prune invalid element selection IDs safely after Undo
    setSelection((curr) => {
      if (curr.kind === 'note' || curr.kind === 'rest' || curr.kind === 'multi') {
        const validSet = new Set(previous.notes.map((n) => n.id));
        const kept = (curr.ids || []).filter((id) => validSet.has(id));
        if (kept.length === 0) return { kind: 'none', ids: [] };
        if (kept.length === 1) {
          const only = previous.notes.find((n) => n.id === kept[0]);
          return { kind: only?.type === 'rest' ? 'rest' : 'note', ids: kept };
        }
        return { kind: 'multi', ids: kept };
      }
      if (curr.kind === 'tie') {
        const src = previous.notes.find((n) => n.id === curr.sourceNoteId);
        return src && src.tieTo === curr.targetNoteId ? curr : { kind: 'none', ids: [] };
      }
      if (curr.kind === 'slur') {
        const src = previous.notes.find((n) => n.id === curr.sourceNoteId);
        return src && src.slurTo === curr.targetNoteId ? curr : { kind: 'none', ids: [] };
      }
      if (curr.kind === 'measure' && (curr.measureIndex ?? 0) >= previous.measures.length) {
        return { kind: 'none', ids: [] };
      }
      return curr;
    });
    setStatusFeedback('Undid last action');
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, doc]);
    setDoc(next);
    setSelection({ kind: 'none', ids: [] });
    setStatusFeedback('Redid action');
  };

  const selectedNoteIds = useMemo(() => new Set(selection.ids || []), [selection.ids]);
  const selectedItems = useMemo(
    () => doc.notes.filter((n) => selectedNoteIds.has(n.id)),
    [doc.notes, selectedNoteIds]
  );

  // Strict selection compatibility classification
  const selectionContext = useMemo(() => {
    if (selectedItems.length > 0) {
      const hasNotes = selectedItems.some((n) => n.type !== 'rest');
      const hasRests = selectedItems.some((n) => n.type === 'rest');
      if (hasNotes && hasRests) return 'mixed';
      return hasRests ? 'rest' : 'note';
    }
    if (selection.kind === 'tie') return 'tie';
    if (selection.kind === 'slur') return 'slur';
    if (selection.kind === 'measure') return 'measure';
    if (selection.kind === 'staff') return 'staff';
    if (selection.kind === 'score') return 'score';
    return 'none';
  }, [selectedItems, selection.kind]);

  const canDeleteSelection =
    selectionContext === 'note' ||
    selectionContext === 'rest' ||
    selectionContext === 'mixed' ||
    selectionContext === 'tie' ||
    selectionContext === 'slur' ||
    (selectionContext === 'measure' && doc.measures.length > 1);

  // Open Score Properties Inspector directly (never opens duplicate Draft+Apply modal)
  const openScoreInspector = (focusTempo = false) => {
    setSelection({ kind: 'score', id: 'score-root' });
    setDesktopInspectorOpen(true);
    if (typeof window !== 'undefined' && window.innerWidth < 1280) {
      openInspectorDrawer();
    }
    if (focusTempo) {
      setFocusTempoSignal((n) => n + 1);
    }
  };

  // Selection handler (respects Select mode + Shift multi-select + auto-opens Inspector on element click)
  const handleSelectEntity = (nextSel, shiftKey = false) => {
    if (!nextSel || nextSel.kind === 'none') {
      setSelection({ kind: 'none', ids: [] });
      setDesktopInspectorOpen(false);
      return;
    }

    const revealInspector = () => {
      setDesktopInspectorOpen(true);
      if (typeof window !== 'undefined' && window.innerWidth < 1280 && !shiftKey) {
        openInspectorDrawer();
      }
    };

    if ((nextSel.kind === 'note' || nextSel.kind === 'rest') && nextSel.id) {
      if (connectionMode === 'tie' && nextSel.kind === 'note') {
        if (tiePending && tiePending !== nextSel.id) {
          commitDoc(
            (prev) => ({
              ...prev,
              notes: prev.notes.map((n) => (n.id === tiePending ? { ...n, tieTo: nextSel.id } : n)),
            }),
            'Connected tie between notes'
          );
          setTiePending(null);
          setConnectionMode(null);
        } else {
          setTiePending(nextSel.id);
          setStatusFeedback('Select destination note to complete tie (Esc to cancel)');
        }
        return;
      }

      if (connectionMode === 'slur' && nextSel.kind === 'note') {
        if (slurPending && slurPending !== nextSel.id) {
          commitDoc(
            (prev) => ({
              ...prev,
              notes: prev.notes.map((n) => (n.id === slurPending ? { ...n, slurTo: nextSel.id } : n)),
            }),
            'Connected slur phrase'
          );
          setSlurPending(null);
          setConnectionMode(null);
        } else {
          setSlurPending(nextSel.id);
          setStatusFeedback('Select destination note to complete slur (Esc to cancel)');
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
          setDesktopInspectorOpen(false);
        } else if (idsArr.length === 1) {
          const only = doc.notes.find((n) => n.id === idsArr[0]);
          setSelection({ kind: only?.type === 'rest' ? 'rest' : 'note', ids: idsArr });
          revealInspector();
        } else {
          setSelection({ kind: 'multi', ids: idsArr });
          revealInspector();
        }
        return;
      }

      setSelection({ kind: nextSel.kind, ids: [nextSel.id] });
      const clickedNote = doc.notes.find((n) => n.id === nextSel.id);
      if (clickedNote) {
        setPlaybackMeasure(clickedNote.measure + 1);
        setActiveInputStaff(clickedNote.staff === 1 ? 1 : 0);
      }
      revealInspector();
      return;
    }

    if (nextSel.kind === 'measure') {
      setPlaybackMeasure((nextSel.measureIndex ?? 0) + 1);
    } else if (nextSel.kind === 'staff') {
      setActiveInputStaff(nextSel.staffIndex === 1 ? 1 : 0);
    }
    setSelection(nextSel);
    revealInspector();
  };

  // Input Mode: click existing element updates context without deleting or converting
  const handleSetInputContext = (item) => {
    const staffIdx = item.staff === 1 ? 1 : 0;
    setActiveInputStaff(staffIdx);
    setPlaybackMeasure((item.measure ?? 0) + 1);
    setStatusFeedback(
      `Input context set: ${staffIdx === 1 ? 'LH' : 'RH'} · Measure ${(item.measure ?? 0) + 1} · Voice ${activeVoiceByStaff[staffIdx] || 1}`
    );
  };

  // Input Mode: insert Note or Rest cleanly using activeInputType and activeVoiceByStaff[staff]
  const handleCanvasAddElement = (pos) => {
    const staffIdx = pos.staff === 1 ? 1 : 0;
    setActiveInputStaff(staffIdx);
    const staffVoice = activeVoiceByStaff[staffIdx] || 1;
    const isRest = pos.type === 'rest';
    const id = `ed-${Date.now()}-${noteCounter.current++}`;
    const dur = isRest ? activeRestDuration : activeNoteDuration;

    const chordAnchor = selectedItems.length === 1 ? selectedItems[0] : null;
    const alignToChord =
      chordMode &&
      !isRest &&
      chordAnchor &&
      chordAnchor.type !== 'rest' &&
      chordAnchor.measure === pos.measure &&
      chordAnchor.staff === staffIdx &&
      Math.abs((chordAnchor.x ?? pos.x) - pos.x) <= 32;

    const resolvedVoice = alignToChord ? chordAnchor.voice || staffVoice : staffVoice;
    const resolvedX = alignToChord ? chordAnchor.x : pos.x;

    const nextEl = {
      id,
      staff: staffIdx,
      measure: pos.measure,
      x: resolvedX,
      step: pos.step,
      octave: staffIdx === 0 ? 5 : 3,
      duration: dur,
      dotted: activeRhythm === 'dot1' || undefined,
      doubleDotted: activeRhythm === 'dot2' || undefined,
      tuplet: activeRhythm === 'tuplet' || activeRhythm === 'triplet' || activeRhythm === 'quintuplet' || undefined,
      accidental: !isRest ? activeAccidental || undefined : undefined,
      grace: !isRest && graceMode ? true : undefined,
      graceType: !isRest && graceMode ? 'acciaccatura' : undefined,
      beam: !isRest && activeBeam !== 'auto' ? activeBeam : undefined,
      voice: resolvedVoice,
      type: isRest ? 'rest' : 'note',
      stem: resolvedVoice === 2 || resolvedVoice === 4 ? 'down' : resolvedVoice === 3 ? 'up' : pos.step >= 8 ? 'down' : 'up',
    };

    commitDoc(
      (prev) => ({ ...prev, notes: [...prev.notes, nextEl] }),
      `Inserted ${isRest ? 'rest' : alignToChord ? 'chord tone' : 'note'} (${staffIdx === 1 ? 'LH' : 'RH'} · Measure ${pos.measure + 1} · V${resolvedVoice})`
    );
    setPlaybackMeasure(pos.measure + 1);
    setSelection({ kind: isRest ? 'rest' : 'note', ids: [id] });
  };

  const handleUpdateNote = (updated) => {
    commitDoc(
      (prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (n.id === updated.id ? updated : n)),
      }),
      'Updated properties'
    );
  };

  const handleConvertNoteToRest = (explicitIds = null) => {
    const targetIds = Array.isArray(explicitIds)
      ? new Set(explicitIds)
      : selectedNoteIds;
    const targets = doc.notes.filter((n) => targetIds.has(n.id));
    if (targets.length === 0 || targets.some((n) => n.type === 'rest')) {
      notifyFeedback('Select one or more notes to convert to rest.', true);
      return;
    }
    commitDoc((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        targetIds.has(n.id)
          ? {
              ...n,
              type: 'rest',
              step: 6,
              accidental: undefined,
              articulation: undefined,
              ornament: undefined,
              finger: undefined,
              fingerParenthesized: undefined,
              grace: undefined,
              beam: undefined,
              tieTo: undefined,
              slurTo: undefined,
              lyric: undefined,
            }
          : n
      ),
    }), 'Converted selected note(s) to rest');
    setSelection((curr) => (curr.ids?.length === 1 ? { kind: 'rest', ids: curr.ids } : curr));
  };

  // MuseScore-style Voice action (Input Voice per RH/LH staff OR Move Selection to Voice with conflict check)
  const moveSelectionToVoice = (targetVoice, explicitIds = null) => {
    const targetSet = explicitIds ? new Set(explicitIds) : selectedNoteIds;
    const items = doc.notes.filter((n) => targetSet.has(n.id));
    if (items.length === 0) {
      notifyFeedback('Select one or more notes or rests before reassigning Voice.', true);
      return false;
    }

    // Conflict safety check: prevent overlapping another voice at the same (staff, measure, horizontal slot)
    for (const item of items) {
      const conflictOther = doc.notes.find(
        (other) =>
          !targetSet.has(other.id) &&
          other.staff === item.staff &&
          other.measure === item.measure &&
          (other.voice || 1) === targetVoice &&
          Math.abs((other.x ?? 40) - (item.x ?? 40)) < 14
      );
      if (conflictOther) {
        notifyFeedback(
          `Voice ${targetVoice} already contains notation at Measure ${(item.measure ?? 0) + 1} (${item.staff === 1 ? 'LH' : 'RH'}). Move or delete the conflicting element first.`,
          true
        );
        return false;
      }

      const intraConflict = items.find(
        (other) =>
          other.id !== item.id &&
          (other.voice || 1) !== (item.voice || 1) &&
          other.staff === item.staff &&
          other.measure === item.measure &&
          Math.abs((other.x ?? 40) - (item.x ?? 40)) < 14
      );
      if (intraConflict) {
        notifyFeedback(
          `Selected elements from different voices overlap at Measure ${(item.measure ?? 0) + 1} and cannot merge into Voice ${targetVoice}.`,
          true
        );
        return false;
      }
    }

    commitDoc((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => {
        if (!targetSet.has(n.id)) return n;
        const nextStem =
          targetVoice === 2 || targetVoice === 4
            ? 'down'
            : targetVoice === 3 || targetVoice === 1
              ? 'up'
              : n.stem;
        return { ...n, voice: targetVoice, stem: n.type === 'rest' ? n.stem : nextStem };
      }),
    }), `Moved ${items.length} element(s) to Voice ${targetVoice}`);
    return true;
  };

  const handleVoiceAction = (targetVoice) => {
    if (editorMode === 'input') {
      setActiveVoiceByStaff((prev) => ({ ...prev, [activeInputStaff]: targetVoice }));
      setStatusFeedback(`Input Voice (${activeInputStaff === 1 ? 'LH' : 'RH'}): Voice ${targetVoice}`);
      return;
    }
    moveSelectionToVoice(targetVoice);
  };

  const handleDeleteSelection = () => {
    if (selectedNoteIds.size > 0) {
      const count = selectedNoteIds.size;
      commitDoc(
        (prev) => ({
          ...prev,
          notes: prev.notes
            .filter((n) => !selectedNoteIds.has(n.id))
            .map((n) => ({
              ...n,
              tieTo: n.tieTo && selectedNoteIds.has(n.tieTo) ? undefined : n.tieTo,
              slurTo: n.slurTo && selectedNoteIds.has(n.slurTo) ? undefined : n.slurTo,
            })),
        }),
        `Deleted ${count} selected element(s)`
      );
      setSelection({ kind: 'none', ids: [] });
      setDesktopInspectorOpen(false);
      setInspectorSheetOpen(false);
      return;
    }
    if (selection.kind === 'tie') {
      const { sourceNoteId, targetNoteId } = selection;
      commitDoc(
        (prev) => ({
          ...prev,
          notes: prev.notes.map((n) =>
            n.id === sourceNoteId && n.tieTo === targetNoteId ? { ...n, tieTo: undefined } : n
          ),
        }),
        'Removed selected tie connection'
      );
      setSelection({ kind: 'none', ids: [] });
      setDesktopInspectorOpen(false);
      setInspectorSheetOpen(false);
      return;
    }
    if (selection.kind === 'slur') {
      const { sourceNoteId, targetNoteId } = selection;
      commitDoc(
        (prev) => ({
          ...prev,
          notes: prev.notes.map((n) =>
            n.id === sourceNoteId && n.slurTo === targetNoteId ? { ...n, slurTo: undefined } : n
          ),
        }),
        'Removed selected slur phrase'
      );
      setSelection({ kind: 'none', ids: [] });
      setDesktopInspectorOpen(false);
      setInspectorSheetOpen(false);
      return;
    }
    if (selection.kind === 'measure') {
      if (doc.measures.length <= 1) return;
      setDeleteMeasureIdx(selection.measureIndex);
    }
  };

  const handleCopy = () => {
    if (selectedItems.length === 0) return;
    setClipboard(selectedItems.map((n) => ({ ...n, id: undefined })));
    setStatusFeedback(`Copied ${selectedItems.length} element(s)`);
  };

  const handlePaste = () => {
    if (clipboard.length === 0) return;
    const inserted = clipboard.map((item, idx) => ({
      ...item,
      id: `paste-${Date.now()}-${noteCounter.current++}-${idx}`,
      x: Math.min(144, (item.x || 30) + 14),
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

  // Measure Helpers (One-shot structural commands requiring selected Measure)
  const requireSelectedMeasureIdx = (actionDesc) => {
    if (selection.kind !== 'measure' || typeof selection.measureIndex !== 'number') {
      notifyFeedback(`Select a measure first before applying ${actionDesc}.`, true);
      return null;
    }
    return Math.max(0, Math.min(doc.measures.length - 1, selection.measureIndex));
  };

  const reindexMeasures = (measuresArr) =>
    measuresArr.map((m, idx) => ({ ...m, index: idx, number: idx + 1 }));

  const createEmptyMeasure = (index) => ({
    index,
    number: index + 1,
    timeSignature: null,
    keySignature: null,
    barline: 'single',
    repeat: null,
    widthWeight: 1,
    dynamic: null,
    hairpin: null,
    tempoMark: null,
    rehearsalMark: null,
    chordSymbol: null,
    pedal: null,
    ottava: null,
    handHint: null,
    expressionText: null,
    staffText: null,
    systemText: null,
    romanNumeral: null,
  });

  const handleMeasureAction = (actionId, explicitIdx = null) => {
    const targetIdx = typeof explicitIdx === 'number' ? explicitIdx : requireSelectedMeasureIdx('measure action');
    if (targetIdx === null) return;

    if (actionId === 'measure-properties') {
      setSelection({ kind: 'measure', measureIndex: targetIdx });
      return;
    }
    if (actionId === 'delete') {
      if (doc.measures.length <= 1) {
        notifyFeedback('Cannot delete the only remaining measure.', true);
        return;
      }
      setDeleteMeasureIdx(targetIdx);
      return;
    }
    if (actionId === 'insert-multiple') {
      setInsertMultipleIdx(targetIdx);
      return;
    }
    if (actionId === 'add-before' || actionId === 'add-after') {
      const insertAt = actionId === 'add-before' ? targetIdx : targetIdx + 1;
      commitDoc((prev) => {
        const nextMeasures = [...prev.measures];
        nextMeasures.splice(insertAt, 0, createEmptyMeasure(insertAt));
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
      commitDoc((prev) => {
        const clearedIds = new Set(prev.notes.filter((n) => n.measure === targetIdx).map((n) => n.id));
        return {
          ...prev,
          notes: prev.notes
            .filter((n) => n.measure !== targetIdx)
            .map((n) => ({
              ...n,
              tieTo: n.tieTo && clearedIds.has(n.tieTo) ? undefined : n.tieTo,
              slurTo: n.slurTo && clearedIds.has(n.slurTo) ? undefined : n.slurTo,
            })),
        };
      }, `Cleared Measure ${targetIdx + 1}`);
    }
  };

  const confirmInsertMultipleMeasures = (count, position) => {
    if (insertMultipleIdx === null) return;
    const insertAt = position === 'before' ? insertMultipleIdx : insertMultipleIdx + 1;
    commitDoc((prev) => {
      const nextMeasures = [...prev.measures];
      const added = Array.from({ length: count }).map((_, off) => createEmptyMeasure(insertAt + off));
      nextMeasures.splice(insertAt, 0, ...added);
      const shiftedNotes = prev.notes.map((n) =>
        n.measure >= insertAt ? { ...n, measure: n.measure + count } : n
      );
      return {
        ...prev,
        measures: reindexMeasures(nextMeasures),
        notes: shiftedNotes,
      };
    }, `Inserted ${count} measure(s) (${doc.measures.length + count} measures total)`);
    setInsertMultipleIdx(null);
  };

  const confirmDeleteMeasure = () => {
    if (deleteMeasureIdx === null || doc.measures.length <= 1) return;
    const idxToRemove = deleteMeasureIdx;
    commitDoc((prev) => {
      const nextMeasures = prev.measures.filter((_, idx) => idx !== idxToRemove);
      const removedIds = new Set(prev.notes.filter((n) => n.measure === idxToRemove).map((n) => n.id));
      const nextNotes = prev.notes
        .filter((n) => n.measure !== idxToRemove)
        .map((n) => ({
          ...n,
          measure: n.measure > idxToRemove ? n.measure - 1 : n.measure,
          tieTo: n.tieTo && removedIds.has(n.tieTo) ? undefined : n.tieTo,
          slurTo: n.slurTo && removedIds.has(n.slurTo) ? undefined : n.slurTo,
        }));
      return {
        ...prev,
        measures: reindexMeasures(nextMeasures),
        notes: nextNotes,
      };
    }, `Deleted Measure ${idxToRemove + 1}`);
    setSelection({ kind: 'none', ids: [] });
    setDesktopInspectorOpen(false);
    setInspectorSheetOpen(false);
    setPlaybackMeasure(Math.max(1, Math.min(doc.measures.length - 1, playbackMeasure)));
    setDeleteMeasureIdx(null);
  };

  // One-shot Staff Clef Command
  const handleApplyClef = (clefId, staffId = null) => {
    const resolvedStaffId = staffId || (selection.kind === 'staff' ? selection.staffId : null);
    if (!resolvedStaffId) {
      notifyFeedback('Select Right Hand or Left Hand staff first.', true);
      return;
    }
    const safeClef = clefId === 'bass' ? 'bass' : 'treble';
    commitDoc((prev) => ({
      ...prev,
      piano: {
        ...prev.piano,
        staves: prev.piano.staves.map((st) => (st.id === resolvedStaffId ? { ...st, clef: safeClef } : st)),
      },
    }), `Set ${resolvedStaffId === 'staff-lh' ? 'Left Hand' : 'Right Hand'} to ${safeClef} clef`);
  };

  // Contextual Accidental Action (Input Note or Select Note-only)
  const handleApplyAccidental = (accId) => {
    if (editorMode === 'input') {
      if (inputType !== 'note') {
        notifyFeedback('Switch Input to Note before selecting an accidental.', true);
        return;
      }
      setActiveAccidental((curr) => (curr === accId ? null : accId));
      return;
    }
    if (selectedItems.length === 0 || selectedItems.some((n) => n.type === 'rest')) {
      notifyFeedback('Select one or more notes (without rests) to apply an accidental.', true);
      return;
    }
    commitDoc((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        selectedNoteIds.has(n.id) ? { ...n, accidental: n.accidental === accId ? undefined : accId } : n
      ),
    }), `Updated accidental (${accId}) on selected note(s)`);
  };

  // Contextual Rhythm Action
  const handleToggleRhythm = (rId) => {
    if (editorMode === 'input') {
      setActiveRhythm((curr) => (curr === rId ? null : rId));
      return;
    }
    if (selectedItems.length === 0) {
      notifyFeedback('Select one or more notes or rests first.', true);
      return;
    }
    commitDoc((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => {
        if (!selectedNoteIds.has(n.id)) return n;
        if (rId === 'dot1') return { ...n, dotted: !n.dotted, doubleDotted: undefined };
        if (rId === 'dot2') return { ...n, doubleDotted: !n.doubleDotted, dotted: undefined };
        return { ...n, tuplet: !n.tuplet };
      }),
    }), 'Updated rhythm modifier on selection');
  };

  // Strictly Note-only Batch One-shot Articulation
  const handleApplyArticulation = (artId) => {
    if (selectedItems.length === 0) {
      notifyFeedback(`Select one or more notes before applying ${artId}.`, true);
      return;
    }
    if (selectedItems.some((n) => n.type === 'rest')) {
      notifyFeedback(`Incompatible selection: ${artId} cannot be applied to rests.`, true);
      return;
    }
    commitDoc((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        selectedNoteIds.has(n.id) ? { ...n, articulation: n.articulation === artId ? undefined : artId } : n
      ),
    }), `Applied ${artId} articulation (selected notes retained)`);
  };

  // Strictly Note-only Batch One-shot Ornament
  const handleApplyOrnament = (ornId) => {
    if (ornId === 'grace') {
      if (editorMode === 'input' && inputType === 'note') {
        setGraceMode((v) => !v);
        return;
      }
      if (selectedItems.length === 0 || selectedItems.some((n) => n.type === 'rest')) {
        notifyFeedback('Select one or more notes before applying Grace Note.', true);
        return;
      }
      commitDoc((prev) => ({
        ...prev,
        notes: prev.notes.map((n) => (selectedNoteIds.has(n.id) ? { ...n, grace: !n.grace } : n)),
      }), 'Toggled Grace Note');
      return;
    }
    if (selectedItems.length === 0) {
      notifyFeedback(`Select one or more notes before applying ${ornId}.`, true);
      return;
    }
    if (selectedItems.some((n) => n.type === 'rest')) {
      notifyFeedback(`Incompatible selection: ${ornId} cannot be applied to rests.`, true);
      return;
    }
    commitDoc((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        selectedNoteIds.has(n.id) ? { ...n, ornament: n.ornament === ornId ? undefined : ornId } : n
      ),
    }), `Applied ${ornId} ornament`);
  };

  // Strictly Note-only Batch One-shot Fingering
  const handleApplyFingering = (fingerNum) => {
    if (selectedItems.length === 0) {
      notifyFeedback('Select one or more notes before applying fingering.', true);
      return;
    }
    if (selectedItems.some((n) => n.type === 'rest')) {
      notifyFeedback('Incompatible selection: fingering can only be applied to notes.', true);
      return;
    }
    commitDoc((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        selectedNoteIds.has(n.id)
          ? { ...n, finger: fingerNum, fingerParenthesized: fingerParenthesized || undefined }
          : n
      ),
    }), `Applied fingering ${fingerParenthesized ? `(${fingerNum})` : fingerNum}`);
  };

  // Measure-targeted Piano Technique (Pedal / 8va)
  const handleApplyPianoTechnique = (tech) => {
    const mIdx = requireSelectedMeasureIdx(tech.shortLabel);
    if (mIdx === null) return;
    if (tech.kind === 'pedal') {
      commitDoc((prev) => ({
        ...prev,
        measures: prev.measures.map((m, i) =>
          i === mIdx ? { ...m, pedal: m.pedal === tech.id ? null : tech.id } : m
        ),
      }), `Updated pedal "${tech.shortLabel}" on Measure ${mIdx + 1}`);
    } else if (tech.kind === 'ottava') {
      commitDoc((prev) => ({
        ...prev,
        measures: prev.measures.map((m, i) =>
          i === mIdx ? { ...m, ottava: m.ottava === tech.id ? null : tech.id } : m
        ),
      }), `Updated ottava "${tech.shortLabel}" on Measure ${mIdx + 1}`);
    }
  };

  // Measure-targeted Text/Tempo helper (applies immediately if measure selected, else starts One-shot Placement)
  const applyPlacementToMeasure = (mIdx, placement) => {
    commitDoc((prev) => ({
      ...prev,
      measures: prev.measures.map((m, i) => {
        if (i !== mIdx) return m;
        switch (placement.kind) {
          case 'tempo':
            return { ...m, tempoMark: placement.value };
          case 'chord-symbol':
            return { ...m, chordSymbol: placement.value };
          case 'rehearsal':
            return { ...m, rehearsalMark: placement.value };
          case 'expression':
            return { ...m, expressionText: placement.value };
          case 'staff-text':
            return { ...m, staffText: placement.value };
          case 'system-text':
            return { ...m, systemText: placement.value };
          case 'roman':
            return { ...m, romanNumeral: placement.value };
          case 'rh':
            return { ...m, handHint: 'R.H.' };
          case 'lh':
            return { ...m, handHint: 'L.H.' };
          default:
            return m;
        }
      }),
    }), `Placed "${placement.label}" on Measure ${mIdx + 1}`);
  };

  const handleApplyTempo = (tempoObj) => {
    if (selection.kind === 'measure' && typeof selection.measureIndex === 'number') {
      applyPlacementToMeasure(selection.measureIndex, {
        kind: 'tempo',
        value: tempoObj.label,
        label: tempoObj.label,
      });
      return;
    }
    setToolboxSheetOpen(false);
    setPendingOneShotPlacement({
      kind: 'tempo',
      value: tempoObj.label,
      label: tempoObj.label,
      prevMode: editorMode,
    });
    setStatusFeedback(`Click a measure to place "${tempoObj.label}" once (Esc to cancel)`);
  };

  const handleApplyTextTool = (txtTool) => {
    if (txtTool.id === 'lyrics') {
      if (selectedItems.length === 0 || selectedItems.some((n) => n.type === 'rest')) {
        notifyFeedback('Select one or more notes before adding Lyrics.', true);
        return;
      }
      commitDoc((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          selectedNoteIds.has(n.id) ? { ...n, lyric: n.lyric ? undefined : txtTool.sampleText } : n
        ),
      }), 'Toggled lyric syllable on selected note(s)');
      return;
    }

    const placement = {
      kind: txtTool.id,
      value: txtTool.sampleText,
      label: txtTool.label,
    };

    if (selection.kind === 'measure' && typeof selection.measureIndex === 'number') {
      applyPlacementToMeasure(selection.measureIndex, placement);
      return;
    }

    setToolboxSheetOpen(false);
    setPendingOneShotPlacement({
      ...placement,
      prevMode: editorMode,
    });
    setStatusFeedback(`Click a measure to place ${txtTool.label} once (Esc to cancel)`);
  };

  const handleCompleteOneShotPlacement = (hit) => {
    if (!pendingOneShotPlacement || !hit) return;
    const target = pendingOneShotPlacement;
    applyPlacementToMeasure(hit.measureIndex, target);
    setSelection({ kind: 'measure', measureIndex: hit.measureIndex });
    setPlaybackMeasure(hit.measureIndex + 1);
    setEditorMode(target.prevMode || 'select');
    setPendingOneShotPlacement(null);
  };

  const handleExecuteCommand = (cmd) => {
    switch (cmd.id) {
      case 'cmd-add-measure':
        handleMeasureAction('add-after');
        break;
      case 'cmd-clef-treble':
        handleApplyClef('treble');
        break;
      case 'cmd-clef-bass':
        handleApplyClef('bass');
        break;
      case 'cmd-custom-key':
        setCustomKeyTarget(selection.kind === 'measure' ? 'measure' : 'score');
        break;
      case 'cmd-custom-time':
        setCustomTimeTarget(selection.kind === 'measure' ? 'measure' : 'score');
        break;
      case 'cmd-add-tempo':
        handleApplyTempo({ id: 'Allegro', label: 'Allegro' });
        break;
      case 'cmd-add-staccato':
        handleApplyArticulation('staccato');
        break;
      case 'cmd-add-pedal':
        handleApplyPianoTechnique({ id: 'ped-start', shortLabel: 'Ped.', kind: 'pedal' });
        break;
      case 'cmd-release-pedal':
        handleApplyPianoTechnique({ id: 'ped-stop', shortLabel: '*', kind: 'pedal' });
        break;
      case 'cmd-add-ottava':
        handleApplyPianoTechnique({ id: '8va', shortLabel: '8va', kind: 'ottava' });
        break;
      case 'cmd-add-fingering':
        handleApplyFingering('3');
        break;
      case 'cmd-change-voice': {
        const currV = editorMode === 'input' ? (activeVoiceByStaff[activeInputStaff] || 1) : (selectedItems[0]?.voice || 1);
        handleVoiceAction(currV >= 4 ? 1 : currV + 1);
        break;
      }
      case 'cmd-add-repeat': {
        const mIdx = requireSelectedMeasureIdx('End Repeat');
        if (mIdx !== null) {
          commitDoc((prev) => ({
            ...prev,
            measures: prev.measures.map((m, i) => (i === mIdx ? { ...m, barline: 'repeat-end' } : m)),
          }), `Applied End Repeat on Measure ${mIdx + 1}`);
        }
        break;
      }
      case 'cmd-score-info':
        openScoreInspector(false);
        break;
      case 'cmd-fit-page':
        handleChangeLayoutMode('page');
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

  // Desktop Keyboard Shortcuts (uniform & safe against form fields)
  useEffect(() => {
    const onKeyDown = (e) => {
      const target = e.target;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (e.ctrlKey && e.altKey && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        handleVoiceAction(Number(e.key));
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen(true);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        handleCopy();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        handlePaste();
        return;
      }

      if (e.key === 'Escape') {
        setContextMenu(null);
        if (pendingOneShotPlacement) {
          setEditorMode(pendingOneShotPlacement.prevMode || 'select');
          setPendingOneShotPlacement(null);
          setStatusFeedback('Cancelled placement');
          return;
        }
        if (connectionMode || tiePending || slurPending) {
          setConnectionMode(null);
          setTiePending(null);
          setSlurPending(null);
          setStatusFeedback('Cancelled tie/slur connection');
          return;
        }
        if (editorMode === 'input') {
          setEditorMode('select');
          setStatusFeedback('Exited Input mode to Select');
        }
        return;
      }
      if (e.key === '?' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      if (e.key === ' ' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setIsPlaying((p) => !p);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleDeleteSelection();
        return;
      }
      if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.metaKey) {
        setEditorMode('input');
        setInputType('note');
        return;
      }
      if (e.key === '0' && !e.ctrlKey && !e.metaKey) {
        setEditorMode('input');
        setInputType('rest');
        return;
      }
      if (SHORTCUT_DURATION_MAP[e.key] && !e.ctrlKey && !e.metaKey) {
        const mapped = SHORTCUT_DURATION_MAP[e.key];
        if (editorMode === 'input') {
          if (inputType === 'rest') setActiveRestDuration(mapped);
          else setActiveNoteDuration(mapped);
        } else if (selectedNoteIds.size > 0) {
          commitDoc((prev) => ({
            ...prev,
            notes: prev.notes.map((n) => (selectedNoteIds.has(n.id) ? { ...n, duration: mapped } : n)),
          }), 'Updated selected element duration');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Right-click Context Menu Action Routing (reuses unified handlers)
  const handleContextMenuAction = (actionId, ctx) => {
    if (ctx.kind === 'measure') {
      if (actionId === 'insert-before') handleMeasureAction('add-before', ctx.measureIndex);
      else if (actionId === 'insert-after') handleMeasureAction('add-after', ctx.measureIndex);
      else if (actionId === 'insert-multiple') handleMeasureAction('insert-multiple', ctx.measureIndex);
      else if (actionId === 'duplicate') handleMeasureAction('duplicate', ctx.measureIndex);
      else if (actionId === 'clear') handleMeasureAction('clear', ctx.measureIndex);
      else if (actionId === 'measure-properties') {
        setSelection({ kind: 'measure', measureIndex: ctx.measureIndex });
        setDesktopInspectorOpen(true);
        if (window.innerWidth < 1280) openInspectorDrawer();
      }
      return;
    }

    if (ctx.kind === 'staff') {
      if (actionId === 'clef-treble') handleApplyClef('treble', ctx.staffId);
      else if (actionId === 'clef-bass') handleApplyClef('bass', ctx.staffId);
      else if (actionId === 'staff-properties') {
        setSelection({ kind: 'staff', staffId: ctx.staffId, staffIndex: ctx.staffIndex });
        setDesktopInspectorOpen(true);
        if (window.innerWidth < 1280) openInspectorDrawer();
      }
      return;
    }

    const noteId = ctx.id;
    if (actionId.startsWith('move-voice-')) {
      const targetVoice = Number(actionId.replace('move-voice-', ''));
      moveSelectionToVoice(targetVoice, [noteId]);
    } else if (actionId === 'edit-note') {
      setSelection({ kind: ctx.item?.type === 'rest' ? 'rest' : 'note', ids: [noteId] });
      setDesktopInspectorOpen(true);
      if (window.innerWidth < 1280) openInspectorDrawer();
    } else if (actionId === 'copy') {
      const target = doc.notes.find((n) => n.id === noteId);
      if (target) setClipboard([{ ...target, id: undefined }]);
    } else if (actionId === 'duplicate-note') {
      const target = doc.notes.find((n) => n.id === noteId);
      if (target) {
        const clone = {
          ...target,
          id: `dup-note-${Date.now()}-${noteCounter.current++}`,
          x: Math.min(144, (target.x || 30) + 14),
        };
        commitDoc((prev) => ({ ...prev, notes: [...prev.notes, clone] }), 'Duplicated element');
      }
    } else if (actionId === 'convert-to-rest') {
      handleConvertNoteToRest([noteId]);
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
      <Surface tone="canvas" radius="none" border="none" className="px-8 py-16 text-center">
        <p className="type-body text-ink-primary">Score not found.</p>
        <Link to="/library" className="type-body-small text-brand hover:underline">Back to Repertoire</Link>
      </Surface>
    );
  }

  const backTarget = resolvedReturnTarget;
  const backLabel = importId ? `Back to review · ${doc.metadata.title}` : 'Back';

  const selectedMeasureNumber = selection.kind === 'measure' ? (selection.measureIndex ?? 0) + 1 : null;
  const selectedStaffId = selection.kind === 'staff' ? selection.staffId : null;
  const currentStaffVoice = activeVoiceByStaff[activeInputStaff] || 1;
  const effectiveView = !hasOriginalSource
    ? 'score'
    : isMobileViewport && view === 'split'
      ? 'original'
      : view;

  const renderToolbox = () => (
    <EditorToolbox
      piano={doc.piano}
      selectedStaffId={selectedStaffId}
      selectedMeasureNumber={selectedMeasureNumber}
      fingerParenthesized={fingerParenthesized}
      onToggleFingerParenthesized={() => {
        setFingerParenthesized((prev) => {
          const next = !prev;
          if (selectedNoteIds.size > 0 && selectedItems.every((n) => n.type !== 'rest')) {
            commitDoc((d) => ({
              ...d,
              notes: d.notes.map((n) =>
                selectedNoteIds.has(n.id) && n.finger
                  ? { ...n, fingerParenthesized: next || undefined }
                  : n
              ),
            }), `${next ? 'Added' : 'Removed'} parentheses around selected fingering`);
          }
          return next;
        });
      }}
      onSelectStaff={(staff) => {
        handleSelectEntity({ kind: 'staff', staffId: staff.id, staffIndex: staff.index });
      }}
      onApplyClef={handleApplyClef}
      onApplyKeySignature={(keyId) => {
        const mIdx = requireSelectedMeasureIdx('Mid-score Key Signature');
        if (mIdx === null) return;
        commitDoc((prev) => ({
          ...prev,
          measures: prev.measures.map((m, i) => (i === mIdx ? { ...m, keySignature: keyId } : m)),
        }), `Applied Key Signature "${keyId}" to Measure ${mIdx + 1}`);
      }}
      onOpenCustomKey={() => {
        setToolboxSheetOpen(false);
        setCustomKeyTarget(selection.kind === 'measure' ? 'measure' : 'score');
      }}
      onOpenMidScoreKeyChange={() => {
        const mIdx = requireSelectedMeasureIdx('Mid-score Key Change');
        if (mIdx === null) return;
        setToolboxSheetOpen(false);
        setCustomKeyTarget('measure');
      }}
      onApplyTimeSignature={(timeId) => {
        const mIdx = requireSelectedMeasureIdx('Time Signature change');
        if (mIdx === null) return;
        commitDoc((prev) => ({
          ...prev,
          measures: prev.measures.map((m, i) => (i === mIdx ? { ...m, timeSignature: timeId } : m)),
        }), `Applied Time Signature "${timeId}" to Measure ${mIdx + 1}`);
      }}
      onOpenCustomTime={() => {
        setToolboxSheetOpen(false);
        setCustomTimeTarget(selection.kind === 'measure' ? 'measure' : 'score');
      }}
      onMeasureAction={handleMeasureAction}
      onApplyBarline={(barId) => {
        const mIdx = requireSelectedMeasureIdx(`${barId} barline`);
        if (mIdx === null) return;
        commitDoc((prev) => ({
          ...prev,
          measures: prev.measures.map((m, i) => (i === mIdx ? { ...m, barline: barId } : m)),
        }), `Applied ${barId} barline on Measure ${mIdx + 1}`);
      }}
      onApplyRepeat={(repId) => {
        const mIdx = requireSelectedMeasureIdx(repId);
        if (mIdx === null) return;
        if (repId === 'repeat-start' || repId === 'repeat-end') {
          commitDoc((prev) => ({
            ...prev,
            measures: prev.measures.map((m, i) => (i === mIdx ? { ...m, barline: repId } : m)),
          }), `Applied ${repId} barline on Measure ${mIdx + 1}`);
        } else {
          commitDoc((prev) => ({
            ...prev,
            measures: prev.measures.map((m, i) => (i === mIdx ? { ...m, repeat: repId } : m)),
          }), `Applied ${repId} navigation mark on Measure ${mIdx + 1}`);
        }
      }}
      onApplyDynamic={(dynId) => {
        const mIdx = requireSelectedMeasureIdx(`dynamic "${dynId}"`);
        if (mIdx === null) return;
        commitDoc((prev) => ({
          ...prev,
          measures: prev.measures.map((m, i) => {
            if (i !== mIdx) return m;
            if (dynId === 'cresc' || dynId === 'dim') return { ...m, hairpin: dynId, dynamic: null };
            if (dynId === 'hairpin') return { ...m, hairpin: m.hairpin === 'cresc' ? 'dim' : 'cresc', dynamic: null };
            return { ...m, dynamic: dynId, hairpin: null };
          }),
        }), `Applied dynamic "${dynId}" on Measure ${mIdx + 1}`);
      }}
      onApplyTempo={handleApplyTempo}
      onApplyArticulation={handleApplyArticulation}
      onApplyOrnament={handleApplyOrnament}
      onApplyFingering={handleApplyFingering}
      onApplyPianoTechnique={handleApplyPianoTechnique}
      onApplyTextTool={handleApplyTextTool}
    />
  );

  return (
    <TooltipProvider delayDuration={200}>
      <Surface tone="canvas" radius="none" border="none" className="flex h-dvh flex-col" data-qa="professional-score-editor">
        {/* A. Top Primary Header */}
        <EditorHeader
          backTarget={backTarget}
          backLabel={backLabel}
          fileName={fileName}
          previewMode={previewMode}
          canUndo={past.length > 0}
          canRedo={future.length > 0}
          isDirty={isDirty}
          saveStatus={saveStatus}
          toolboxOpen={toolboxSheetOpen}
          onRenameFile={handleRenameFile}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onOpenCommandPalette={() => setCommandOpen(true)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onTogglePreview={() => setPreviewMode((v) => !v)}
          onSave={handleSave}
          onToggleToolbox={openToolboxDrawer}
        />

        {/* B. Persistent Unified Top Toolbar (Identical across Select & Input) */}
        {!previewMode && (
          <NoteInputToolbar
            editorMode={editorMode}
            inputType={inputType}
            activeNoteDuration={activeNoteDuration}
            activeRestDuration={activeRestDuration}
            activeRhythm={activeRhythm}
            activeAccidental={activeAccidental}
            activeBeam={activeBeam}
            chordMode={chordMode}
            connectionMode={connectionMode}
            activeVoice={currentStaffVoice}
            activeInputStaff={activeInputStaff}
            selectionContext={selectionContext}
            selectedItems={selectedItems}
            canUndo={past.length > 0}
            canRedo={future.length > 0}
            hasClipboard={clipboard.length > 0}
            canDeleteSelection={canDeleteSelection}
            onSelectMode={(nextMode, extraTool) => {
              setPendingOneShotPlacement(null);
              if (extraTool === 'tie' || extraTool === 'slur') {
                setEditorMode('select');
                setConnectionMode(extraTool);
                setStatusFeedback(`Select source note to start ${extraTool}`);
                return;
              }
              setConnectionMode(null);
              setEditorMode(nextMode);
            }}
            onSelectDuration={(dur) => {
              if (editorMode === 'input') {
                if (inputType === 'rest') setActiveRestDuration(dur);
                else setActiveNoteDuration(dur);
                return;
              }
              if (selectedItems.length > 0) {
                commitDoc((prev) => ({
                  ...prev,
                  notes: prev.notes.map((n) => (selectedNoteIds.has(n.id) ? { ...n, duration: dur } : n)),
                }), 'Updated selected element duration');
              }
            }}
            onToggleRhythm={handleToggleRhythm}
            onSelectAccidental={handleApplyAccidental}
            onToggleChordMode={() => setChordMode((v) => !v)}
            onCycleBeam={() => {
              const nextBeam = BEAM_CYCLE[(BEAM_CYCLE.indexOf(activeBeam) + 1) % BEAM_CYCLE.length];
              if (editorMode === 'input') {
                setActiveBeam(nextBeam);
                setStatusFeedback(`Input Beam mode: ${nextBeam}`);
              } else if (selectedItems.length > 0 && selectedItems.every((n) => n.type !== 'rest')) {
                commitDoc((prev) => ({
                  ...prev,
                  notes: prev.notes.map((n) => (selectedNoteIds.has(n.id) ? { ...n, beam: nextBeam === 'auto' ? undefined : nextBeam } : n)),
                }), `Updated beam state (${nextBeam})`);
              }
            }}
            onVoiceAction={handleVoiceAction}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onCopy={handleCopy}
            onPaste={handlePaste}
            onDelete={handleDeleteSelection}
          />
        )}

        <span className="sr-only" aria-live="polite" data-qa="editor-status-feedback">
          {statusFeedback}
        </span>

        {saveStatus === 'error' && (
          <>
            <div className="px-3 py-1.5 sm:px-4">
              <Notice tone="danger" padding="sm" data-qa="editor-save-error-banner">
                Unable to save your changes right now. Your edits remain open — click Save to retry.
              </Notice>
            </div>
            <Separator />
          </>
        )}

        {/* Recognition Issue Review Bar */}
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

        {/* Workspace Recognition Compare Bar — shown ONLY when an actual scan/recognition source exists */}
        {hasOriginalSource && !previewMode && (
          <>
            <Surface
              tone="canvas"
              radius="none"
              border="none"
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-1 sm:px-4"
              data-qa="editor-compare-bar"
            >
              <div className="flex max-w-full items-center gap-2 overflow-x-auto no-scrollbar">
                <SegmentedControl value={effectiveView} onValueChange={setView} size="regular" aria-label="View mode">
                  <SegmentedControlItem value="score">
                    <Music2 className="icon-sm" />
                    <span>Score</span>
                  </SegmentedControlItem>
                  <SegmentedControlItem value="original">
                    <ScanLine className="icon-sm" />
                    <span>Original</span>
                  </SegmentedControlItem>
                  {!isMobileViewport && (
                    <SegmentedControlItem value="split">
                      <Columns2 className="icon-sm" />
                      <span>Compare</span>
                    </SegmentedControlItem>
                  )}
                </SegmentedControl>
              </div>

              <div className="hidden items-center gap-2 sm:flex">
                {statusFeedback ? (
                  <span className="inline-flex items-center gap-1.5 type-caption text-brand">
                    <Check className="icon-xs" aria-hidden="true" />
                    <span>{statusFeedback}</span>
                  </span>
                ) : (
                  <span className="type-detail text-ink-tertiary">
                    {editorMode === 'input'
                      ? `Click Piano Grand Staff to enter a ${inputType} (${activeInputStaff === 1 ? 'LH' : 'RH'} · Voice ${currentStaffVoice})`
                      : 'Select an element to inspect, or switch to Input mode'}
                  </span>
                )}
              </div>
            </Surface>
            <Separator />
          </>
        )}

        {/* Main 3-Column Editor Workspace */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* C. Left Toolbox — Create & Apply (Desktop >=1280px) */}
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

          {/* D. Center Canvas — Mode-Aware Grand Staff Interaction */}
          <main
            className="min-w-0 flex-1 overflow-auto p-3 sm:p-6"
            data-qa="editor-center-canvas"
          >
            {effectiveView === 'original' ? (
              <div className="mx-auto max-w-2xl">
                <OriginalScanViewer
                  entries={originalSource.entries}
                  page={originalPage}
                  onPageChange={setOriginalPage}
                  activeIssue={activeIssue}
                />
              </div>
            ) : effectiveView === 'split' ? (
              <div className="grid h-full min-h-0 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-[minmax(320px,42%)_1fr]">
                <div className="min-h-0 flex flex-col overflow-auto pr-1" data-qa="editor-compare-original-pane">
                  <p className="mb-2 type-caption text-ink-tertiary">Original Scan</p>
                  <div className="min-h-0 flex-1">
                    <OriginalScanViewer
                      entries={originalSource.entries}
                      page={originalPage}
                      onPageChange={setOriginalPage}
                      activeIssue={activeIssue}
                      compact
                    />
                  </div>
                </div>
                <div className="min-h-0 min-w-0 flex-1 overflow-auto" data-qa="editor-compare-score-pane">
                  <p className="mb-2 type-caption text-ink-tertiary">Engraved Score</p>
                  <ProfessionalScoreCanvas
                    metadata={doc.metadata}
                    piano={doc.piano}
                    measures={doc.measures}
                    notes={doc.notes}
                    selection={selection}
                    editorMode={editorMode}
                    inputType={inputType}
                    connectionMode={connectionMode}
                    tiePending={tiePending}
                    slurPending={slurPending}
                    pendingOneShotPlacement={pendingOneShotPlacement}
                    activeVoiceByStaff={activeVoiceByStaff}
                    layoutMode={layoutMode}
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
                    onSetInputContext={handleSetInputContext}
                    onCompleteOneShotPlacement={handleCompleteOneShotPlacement}
                  />
                </div>
              </div>
            ) : (
              <ProfessionalScoreCanvas
                metadata={doc.metadata}
                piano={doc.piano}
                measures={doc.measures}
                notes={doc.notes}
                selection={selection}
                editorMode={editorMode}
                inputType={inputType}
                connectionMode={connectionMode}
                tiePending={tiePending}
                slurPending={slurPending}
                pendingOneShotPlacement={pendingOneShotPlacement}
                activeVoiceByStaff={activeVoiceByStaff}
                layoutMode={layoutMode}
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
                onSetInputContext={handleSetInputContext}
                onCompleteOneShotPlacement={handleCompleteOneShotPlacement}
              />
            )}
          </main>

          {/* E. Right Context Inspector — Inspect & Edit (Desktop Dock + Tablet/Mobile Sheet) */}
          {!previewMode && (
            <EditorInspector
              open={desktopInspectorOpen}
              onClose={() => setDesktopInspectorOpen(false)}
              tabletOpen={inspectorSheetOpen}
              onTabletOpenChange={(next) => {
                if (next) setToolboxSheetOpen(false);
                setInspectorSheetOpen(next);
              }}
              selection={selection}
              notes={doc.notes}
              measures={doc.measures}
              piano={doc.piano}
              metadata={doc.metadata}
              focusTempoSignal={focusTempoSignal}
              onChangeNote={handleUpdateNote}
              onConvertNoteToRest={() => handleConvertNoteToRest()}
              onMoveToVoice={moveSelectionToVoice}
              onChangeMeasure={(idx, patch) =>
                commitDoc((prev) => ({
                  ...prev,
                  measures: prev.measures.map((m, i) => (i === idx ? { ...m, ...patch } : m)),
                }), `Updated Measure ${idx + 1}`)
              }
              onChangeStaff={(staffId, patch) =>
                commitDoc((prev) => ({
                  ...prev,
                  piano: {
                    ...prev.piano,
                    staves: prev.piano.staves.map((s) => (s.id === staffId ? { ...s, ...patch } : s)),
                  },
                }), 'Updated Piano staff clef')
              }
              onChangeMetadata={(patch) =>
                commitDoc((prev) => ({ ...prev, metadata: { ...prev.metadata, ...patch } }), 'Updated score properties')
              }
              onOpenCustomKey={(targetKind) => setCustomKeyTarget(targetKind)}
              onOpenCustomTime={(targetKind) => setCustomTimeTarget(targetKind)}
              onBulkUpdateNotes={(ids, patch) => {
                const set = new Set(ids);
                if (patch.articulation && doc.notes.some((n) => set.has(n.id) && n.type === 'rest')) {
                  notifyFeedback('Incompatible selection: Articulation requires Note-only selection.', true);
                  return;
                }
                commitDoc((prev) => ({
                  ...prev,
                  notes: prev.notes.map((n) => (set.has(n.id) ? { ...n, ...patch } : n)),
                }), `Updated ${ids.length} selected element(s)`);
              }}
            />
          )}
        </div>

        {/* F. Bottom Transport & Navigation Bar */}
        <EditorTransportBar
          isPlaying={isPlaying}
          playbackMeasure={playbackMeasure}
          writtenTempo={writtenTempo}
          effectiveTempo={effectivePlaybackTempo}
          playbackSpeedPercent={playbackSpeedPercent}
          onChangePlaybackSpeed={(val) => setPlaybackSpeedPercent(clampPlaybackSpeed(val))}
          layoutMode={layoutMode}
          zoom={zoom}
          showMargins={showMargins}
          highlightVoices={highlightVoices}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onStopPlay={() => {
            setIsPlaying(false);
            setPlaybackMeasure(1);
          }}
          onChangeLayoutMode={handleChangeLayoutMode}
          onZoomIn={() => setZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(2)))}
          onZoomOut={() => setZoom((z) => Math.max(0.6, +(z - 0.1).toFixed(2)))}
          onSetZoom={(val) => setZoom(val)}
          onFitPage={() => setZoom(0.85)}
          onFitWidth={() => setZoom(1.05)}
          onToggleMargins={setShowMargins}
          onToggleHighlightVoices={setHighlightVoices}
        />

        {/* Custom Configuration & Confirmation Dialogs */}
        <CustomKeyDialog
          open={customKeyTarget !== null}
          onOpenChange={(v) => !v && setCustomKeyTarget(null)}
          targetLabel={customKeyTarget === 'measure' && selectedMeasureNumber ? `Measure ${selectedMeasureNumber}` : 'Score Initial Key'}
          onApply={(keyId, summary) => {
            if (customKeyTarget === 'measure' && typeof selection.measureIndex === 'number') {
              const idx = selection.measureIndex;
              commitDoc((prev) => ({
                ...prev,
                measures: prev.measures.map((m, i) => (i === idx ? { ...m, keySignature: keyId } : m)),
              }), `Set Measure ${idx + 1} key to ${summary}`);
            } else {
              commitDoc((prev) => ({
                ...prev,
                metadata: { ...prev.metadata, initialKey: keyId },
              }), `Set Initial Key to ${summary}`);
            }
          }}
        />

        <CustomTimeDialog
          open={customTimeTarget !== null}
          onOpenChange={(v) => !v && setCustomTimeTarget(null)}
          targetLabel={customTimeTarget === 'measure' && selectedMeasureNumber ? `Measure ${selectedMeasureNumber}` : 'Score Initial Time'}
          onApply={(meterStr) => {
            if (customTimeTarget === 'measure' && typeof selection.measureIndex === 'number') {
              const idx = selection.measureIndex;
              commitDoc((prev) => ({
                ...prev,
                measures: prev.measures.map((m, i) => (i === idx ? { ...m, timeSignature: meterStr } : m)),
              }), `Set Measure ${idx + 1} meter to ${meterStr}`);
            } else {
              commitDoc((prev) => ({
                ...prev,
                metadata: { ...prev.metadata, initialTime: meterStr },
              }), `Set Initial Time Signature to ${meterStr}`);
            }
          }}
        />

        <InsertMultipleMeasuresDialog
          open={insertMultipleIdx !== null}
          onOpenChange={(v) => !v && setInsertMultipleIdx(null)}
          measureNumber={(insertMultipleIdx ?? 0) + 1}
          onConfirm={confirmInsertMultipleMeasures}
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

        <DeleteMeasureDialog
          open={deleteMeasureIdx !== null}
          onOpenChange={(v) => !v && setDeleteMeasureIdx(null)}
          measureNumber={(deleteMeasureIdx ?? 0) + 1}
          onConfirm={confirmDeleteMeasure}
        />

        <EditorContextMenu
          context={contextMenu}
          onClose={() => setContextMenu(null)}
          onAction={handleContextMenuAction}
        />

        {/* Mobile / Tablet Toolbox Drawer */}
        <Sheet
          open={toolboxSheetOpen}
          onOpenChange={(next) => {
            if (next) setInspectorSheetOpen(false);
            setToolboxSheetOpen(next);
          }}
        >
          <SheetContent side="left" className="w-80 max-w-[90vw] overflow-y-auto" data-qa="editor-toolbox-drawer">
            <SheetHeader>
              <SheetTitle>Notation Toolbox</SheetTitle>
            </SheetHeader>
            <div className="mt-3">
              {renderToolbox()}
            </div>
          </SheetContent>
        </Sheet>
      </Surface>
    </TooltipProvider>
  );
}
