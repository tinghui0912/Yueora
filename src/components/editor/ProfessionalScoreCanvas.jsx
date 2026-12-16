import React, { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { PAGE_LAYOUT_PRESETS } from '@/lib/editorConfig';
import { getKeySignatureAccidentals } from '@/lib/editorScoreMock';

const STAFF_LEFT = 46;
const LINE_GAP = 8.5;
const STAFF_HEIGHT = LINE_GAP * 4;
const SYSTEM_STAFF_GAP = 108;
const SYSTEM_TOP_FIRST = 62;
const SYSTEM_HEIGHT = 258;

const CLEF_GLYPH = {
  treble: '𝄞',
  bass: '𝄢',
};

const ACCIDENTAL_TEXT = {
  sharp: '♯',
  flat: '♭',
  natural: '♮',
  'double-sharp': '𝄪',
  'double-flat': '♭♭',
};

const DURATION_HOLLOW = new Set(['1', '2']);
const DURATION_FLAGS = { '8': 1, '16': 2, '32': 3 };

// Complete 0–7 sharp & flat key signature accidental line steps (Treble & Bass)
const SHARP_STEPS_TREBLE = [12, 9, 13, 10, 7, 11, 8];
const FLAT_STEPS_TREBLE = [8, 11, 7, 10, 6, 9, 5];
const SHARP_STEPS_BASS = [10, 7, 11, 8, 5, 9, 6];
const FLAT_STEPS_BASS = [6, 9, 5, 8, 4, 7, 3];

/**
 * ProfessionalScoreCanvas — Mode-aware responsive Piano-only Grand Staff SVG
 * engraving surface. Enforces strict Select vs Input (Note/Rest) vs One-shot
 * Placement pointer dispatch so Measure background never intercepts Input clicks.
 * Supports 0–7 sharp/flat key signatures, per-measure width weights, Page Layout
 * presets (A4/Letter Portrait/Landscape), System View reflow, ledger lines,
 * pedal, ottava, fingerings, and text/Roman markings.
 *
 * @param {Record<string, any>} props
 */
export default function ProfessionalScoreCanvas({
  metadata,
  piano,
  measures = [],
  notes = [],
  selection = { kind: 'none', ids: [] },
  editorMode = 'select',
  inputType = 'note',
  connectionMode = null,
  tiePending = null,
  slurPending = null,
  pendingOneShotPlacement = null,
  activeVoiceByStaff = { 0: 1, 1: 1 },
  layoutMode = 'page',
  zoom = 1,
  activeMeasureNumber = 1,
  activeIssueMeasure = null,
  isPlaying = false,
  playbackMeasure = 1,
  showMargins = true,
  previewMode = false,
  highlightVoices = false,
  onSelectEntity,
  onContextEntity,
  onCanvasAddElement,
  onSetInputContext,
  onCompleteOneShotPlacement,
}) {
  const containerRef = useRef(null);
  const [measuredWidth, setMeasuredWidth] = useState(780);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const updateWidth = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 120) setMeasuredWidth(next);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const staves = piano?.staves?.length === 2
    ? piano.staves
    : [
        { id: 'staff-rh', index: 0, role: 'rh', name: 'Right Hand', clef: 'treble' },
        { id: 'staff-lh', index: 1, role: 'lh', name: 'Left Hand', clef: 'bass' },
      ];

  const keyAccidentalsCount = getKeySignatureAccidentals(metadata.initialKey);
  const absKeys = Math.min(7, Math.abs(keyAccidentalsCount));
  const systemHeaderW = Math.max(58, 42 + absKeys * 7 + 18);
  const measuresStartX = STAFF_LEFT + systemHeaderW;

  const isSystemView = layoutMode === 'system';
  const layoutPreset =
    PAGE_LAYOUT_PRESETS.find((p) => p.id === metadata.pageLayout) || PAGE_LAYOUT_PRESETS[0];

  // Reflow density cleanly in System View; honor Page Layout preset in Page View
  let measuresPerSystem = layoutPreset.measuresPerSystem;
  if (isSystemView) {
    if (measuredWidth < 420) measuresPerSystem = 1;
    else if (measuredWidth < 680) measuresPerSystem = 2;
    else if (measuredWidth < 960) measuresPerSystem = 3;
    else measuresPerSystem = 4;
  }

  const systemPadRight = 24;
  const availableSvgWidth = isSystemView
    ? Math.max(280, Math.min(840, measuredWidth - (measuredWidth < 640 ? 22 : 48)))
    : layoutPreset.width;

  const baseMeasureW = isSystemView
    ? Math.max(150, Math.floor((availableSvgWidth - measuresStartX - systemPadRight) / measuresPerSystem))
    : Math.max(145, Math.floor((layoutPreset.width - measuresStartX - systemPadRight) / measuresPerSystem));

  const systemsCount = Math.max(1, Math.ceil(measures.length / measuresPerSystem));

  // Build per-system cumulative measure offsets respecting each measure's widthWeight
  const systemLayouts = Array.from({ length: systemsCount }).map((_, sysIdx) => {
    const startIdx = sysIdx * measuresPerSystem;
    const slice = measures.slice(startIdx, startIdx + measuresPerSystem);
    let cursorX = measuresStartX;
    const boxes = slice.map((m) => {
      const w = Math.round(baseMeasureW * (m.widthWeight || 1));
      const box = { measure: m, startX: cursorX, width: w, endX: cursorX + w };
      cursorX += w;
      return box;
    });
    return {
      sysIdx,
      boxes,
      totalEndX: cursorX,
    };
  });

  const maxSystemEndX = Math.max(
    measuresStartX + baseMeasureW,
    ...systemLayouts.map((s) => s.totalEndX)
  );
  const folioWidth = maxSystemEndX + systemPadRight;
  const svgHeight = SYSTEM_TOP_FIRST + systemsCount * SYSTEM_HEIGHT + 24;
  const scaledWidth = Math.round(folioWidth * zoom);
  const scaledHeight = Math.round(svgHeight * zoom);

  const selectedNoteSet = new Set(
    selection.kind === 'note' || selection.kind === 'rest' || selection.kind === 'multi'
      ? selection.ids || []
      : []
  );

  const getSystemStaffTop = (systemIdx, staffIdx) =>
    SYSTEM_TOP_FIRST + systemIdx * SYSTEM_HEIGHT + staffIdx * SYSTEM_STAFF_GAP;

  const getNoteY = (systemIdx, staffIdx, step) => {
    const top = getSystemStaffTop(systemIdx, staffIdx);
    return top + (8 - step) * (LINE_GAP / 2) + LINE_GAP * 2;
  };

  const getMeasureBox = (measureIdx) => {
    const sysIdx = Math.floor(measureIdx / measuresPerSystem);
    const sys = systemLayouts[sysIdx];
    const found = sys?.boxes.find((b) => b.measure.index === measureIdx);
    if (found) return { sysIdx, ...found };
    const colIdx = measureIdx % measuresPerSystem;
    const startX = measuresStartX + colIdx * baseMeasureW;
    return { sysIdx, startX, width: baseMeasureW, endX: startX + baseMeasureW };
  };

  const scaleMeasureX = (rawX = 40, width = 160) => {
    const clamped = Math.max(18, Math.min(144, rawX));
    return Math.round((clamped / 160) * width);
  };

  const getNotePosition = (note) => {
    const mIdx = Math.max(0, note.measure || 0);
    const { sysIdx, startX, width } = getMeasureBox(mIdx);
    const staffIdx = note.staff === 1 ? 1 : 0;
    const x = startX + Math.max(18, Math.min(width - 14, scaleMeasureX(note.x ?? 40, width)));
    const y = getNoteY(sysIdx, staffIdx, note.step ?? 4);
    return { x, y, sysIdx, staffIdx };
  };

  // Map SVG pointer coordinates cleanly into (measureIndex, staffIndex, normX, step)
  const resolvePointerHit = (e) => {
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const ox = ((e.clientX - rect.left) * folioWidth) / rect.width;
    const oy = ((e.clientY - rect.top) * svgHeight) / rect.height;
    const sysIdx = Math.max(0, Math.min(systemsCount - 1, Math.floor((oy - 20) / SYSTEM_HEIGHT)));
    const sys = systemLayouts[sysIdx];
    if (!sys || sys.boxes.length === 0) return null;

    const firstStaffTop = getSystemStaffTop(sysIdx, 0);
    const braceBottom = getSystemStaffTop(sysIdx, 1) + STAFF_HEIGHT;
    const withinVerticalStaff = oy >= firstStaffTop - 32 && oy <= braceBottom + 48;
    const withinHorizMeasures = ox >= measuresStartX - 6 && ox <= sys.totalEndX + 10;
    if (!withinVerticalStaff || !withinHorizMeasures) return null;

    const localY = oy - (SYSTEM_TOP_FIRST + sysIdx * SYSTEM_HEIGHT);
    const staffIdx = localY > SYSTEM_STAFF_GAP / 2 + 12 ? 1 : 0;

    let hitBox = sys.boxes.find((b) => ox >= b.startX && ox <= b.endX);
    if (!hitBox) {
      hitBox = ox < measuresStartX ? sys.boxes[0] : sys.boxes[sys.boxes.length - 1];
    }

    const relPx = Math.max(12, Math.min(hitBox.width - 12, ox - hitBox.startX));
    const normX = Math.max(18, Math.min(142, Math.round((relPx / hitBox.width) * 160)));
    const staffTop = getSystemStaffTop(sysIdx, staffIdx);
    const step = Math.max(-2, Math.min(16, Math.round(8 - (oy - staffTop - LINE_GAP * 2) / (LINE_GAP / 2))));
    return {
      measureIndex: hitBox.measure.index,
      staffIndex: staffIdx,
      normX,
      step,
    };
  };

  // Unified SVG Click Dispatcher (Select vs Input Note/Rest vs One-shot Placement)
  const handleSvgClick = (e) => {
    if (previewMode) return;

    if (pendingOneShotPlacement) {
      const hit = resolvePointerHit(e);
      if (hit) {
        onCompleteOneShotPlacement?.(hit);
      }
      return;
    }

    if (editorMode === 'input') {
      const hit = resolvePointerHit(e);
      if (hit) {
        onCanvasAddElement?.({
          staff: hit.staffIndex,
          measure: hit.measureIndex,
          x: hit.normX,
          step: inputType === 'rest' ? 6 : hit.step,
          type: inputType,
        });
      }
      return;
    }

    // Select mode fallback (blank background clears selection)
    onSelectEntity?.({ kind: 'none', ids: [] });
  };

  // Independent Tie and Slur connection list (both can coexist on the same source Note)
  const connectionSelectable =
    editorMode === 'select' && !previewMode && !pendingOneShotPlacement && !connectionMode;

  const evalQuad = (t, a, b, c) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
  const subCtrl = (t0, t1, a, b, c) => (1 - t0) * (1 - t1) * a + (t0 * (1 - t1) + t1 * (1 - t0)) * b + t0 * t1 * c;

  const noteById = new Map(notes.map((n) => [n.id, n]));
  const connections = [];
  for (const n of notes) {
    if (n.type === 'rest') continue;
    if (n.tieTo) {
      const target = noteById.get(n.tieTo);
      if (target && target.id !== n.id) {
        connections.push({ kind: 'tie', source: n, target });
      }
    }
    if (n.slurTo) {
      const target = noteById.get(n.slurTo);
      if (target && target.id !== n.id) {
        connections.push({ kind: 'slur', source: n, target });
      }
    }
  }

  return (
    <div
      ref={containerRef}
      className={cn(isSystemView ? 'w-full' : 'mx-auto w-fit')}
      data-qa="editor-score-folio"
      data-page-layout={layoutPreset.id}
    >
      <div
        className={cn(
          'rounded-container border border-line-subtle bg-surface-panel shadow-control transition-colors',
          isSystemView && 'mx-auto w-full max-w-4xl',
          selection.kind === 'score' && !previewMode && 'border-brand ring-1 ring-brand'
        )}
      >
        <div
          className={cn(
            'relative',
            isSystemView
              ? 'px-2.5 pt-5 pb-4 sm:px-6 sm:pt-7 sm:pb-6'
              : layoutPreset.orientation === 'Landscape'
                ? 'px-8 pt-6 pb-5'
                : 'px-6 pt-8 pb-6 sm:px-10',
            showMargins && !previewMode && 'border-b border-line-subtle/40'
          )}
        >
          {/* Optional page margin guides (Page View) */}
          {showMargins && !previewMode && !isSystemView && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-control border border-dashed border-line-subtle/70"
            />
          )}

          {/* Active One-shot Placement or Tie/Slur Connection Guide Banner */}
          {pendingOneShotPlacement && !previewMode && (
            <div
              className="mb-3 rounded-control border border-brand bg-brand-soft px-3 py-2 type-detail font-medium text-brand-soft-foreground text-center"
              data-qa="canvas-oneshot-banner"
            >
              Click a measure on the canvas to place &ldquo;{pendingOneShotPlacement.label}&rdquo; once (Esc to cancel)
            </div>
          )}
          {!pendingOneShotPlacement && connectionMode && !previewMode && (
            <div
              className="mb-3 rounded-control border border-brand bg-brand-soft px-3 py-2 type-detail font-medium text-brand-soft-foreground text-center"
              data-qa="canvas-connection-banner"
            >
              {connectionMode === 'tie'
                ? tiePending
                  ? 'Select destination note to complete tie (Esc to cancel)'
                  : 'Select source note to start tie (Esc to cancel)'
                : slurPending
                  ? 'Select destination note to complete slur phrase (Esc to cancel)'
                  : 'Select source note to start slur phrase (Esc to cancel)'}
            </div>
          )}

          {/* Score Title & Editorial Header (Click selects Score Inspector) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (!previewMode && !pendingOneShotPlacement && !connectionMode) {
                onSelectEntity?.({ kind: 'score', id: 'score-root' });
              }
            }}
            data-qa="canvas-score-header"
            className="block w-full rounded-control px-2 py-1 text-left transition-colors hover:bg-neutral-hover/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand md:text-center"
          >
            <h2 className="type-workspace-title text-ink-primary">{metadata.title}</h2>
            {metadata.subtitle && (
              <p className="mt-1 type-body-small text-ink-secondary">{metadata.subtitle}</p>
            )}
            <div className="mt-3 flex flex-wrap items-end justify-between gap-2 text-left">
              <div className="type-metadata text-ink-secondary">
                <span className="font-medium text-ink-primary">
                  ♩ = {metadata.initialTempo}
                </span>
                <span className="ml-2 italic">{metadata.tempoText}</span>
              </div>
              <div className="md:text-right type-metadata text-ink-secondary">
                <p className="font-medium text-ink-primary">{metadata.composer}</p>
                {metadata.arranger && (
                  <p className="type-detail text-ink-tertiary">{metadata.arranger}</p>
                )}
              </div>
            </div>
          </button>

          {/* Engraved Piano Grand Staff Multi-System SVG */}
          <div className="mt-4 flex justify-center overflow-x-auto">
            <svg
              width={scaledWidth}
              height={scaledHeight}
              viewBox={`0 0 ${folioWidth} ${svgHeight}`}
              onClick={handleSvgClick}
              className={cn(
                'select-none overflow-visible',
                pendingOneShotPlacement
                  ? 'cursor-crosshair'
                  : editorMode === 'input'
                    ? 'cursor-cell'
                    : 'cursor-default'
              )}
              data-qa="professional-score-svg"
            >
              {systemLayouts.map(({ sysIdx, boxes, totalEndX }) => {
                const firstStaffTop = getSystemStaffTop(sysIdx, 0);
                const lastStaffTop = getSystemStaffTop(sysIdx, 1);
                const braceBottom = lastStaffTop + STAFF_HEIGHT;

                return (
                  <g key={`sys-${sysIdx}`} data-qa={`score-system-${sysIdx + 1}`}>
                    {/* Fixed Piano label on System 1 */}
                    {sysIdx === 0 && (
                      <text
                        x={16}
                        y={firstStaffTop + 63}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="600"
                        fill="hsl(var(--ink-secondary))"
                      >
                        Piano
                      </text>
                    )}

                    {/* Grand Staff Piano Brace + Left Barline */}
                    <path
                      d={`M ${STAFF_LEFT - 5} ${firstStaffTop} C ${STAFF_LEFT - 14} ${firstStaffTop + 26}, ${STAFF_LEFT - 8} ${(firstStaffTop + braceBottom) / 2 - 4}, ${STAFF_LEFT - 16} ${(firstStaffTop + braceBottom) / 2} C ${STAFF_LEFT - 8} ${(firstStaffTop + braceBottom) / 2 + 4}, ${STAFF_LEFT - 14} ${braceBottom - 26}, ${STAFF_LEFT - 5} ${braceBottom}`}
                      fill="none"
                      stroke="hsl(var(--ink-primary))"
                      strokeWidth={1.7}
                    />
                    <line
                      x1={STAFF_LEFT}
                      x2={STAFF_LEFT}
                      y1={firstStaffTop}
                      y2={braceBottom}
                      stroke="hsl(var(--ink-primary))"
                      strokeWidth={1.4}
                    />
                    <line
                      x1={measuresStartX}
                      x2={measuresStartX}
                      y1={firstStaffTop}
                      y2={braceBottom}
                      stroke="hsl(var(--line-control) / 0.55)"
                      strokeWidth={0.8}
                    />

                    {/* Measure regions & measure-level markings */}
                    {boxes.map(({ measure: m, startX: mx, width: mWidth }) => {
                      const mHeight = braceBottom - firstStaffTop + 18;
                      const isMeasureSelected = selection.kind === 'measure' && selection.measureIndex === m.index;
                      const isPlaybackCurrent = isPlaying && playbackMeasure === m.number;
                      const isIssue = activeIssueMeasure === m.number;
                      const isFocused = activeMeasureNumber === m.number && !isMeasureSelected && !isPlaying;

                      return (
                        <g
                          key={`m-bg-${m.index}`}
                          onClick={(e) => {
                            if (previewMode || pendingOneShotPlacement || editorMode === 'input') {
                              // Never block Input Mode or One-shot Placement! Let event bubble cleanly to SVG dispatcher
                              return;
                            }
                            e.stopPropagation();
                            onSelectEntity?.({ kind: 'measure', measureIndex: m.index });
                          }}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (!previewMode) {
                              onSelectEntity?.({ kind: 'measure', measureIndex: m.index });
                              onContextEntity?.({
                                kind: 'measure',
                                measureIndex: m.index,
                                x: e.clientX,
                                y: e.clientY,
                              });
                            }
                          }}
                          className={pendingOneShotPlacement ? 'cursor-crosshair' : editorMode === 'input' ? 'cursor-cell' : 'cursor-pointer'}
                          data-qa={`canvas-measure-${m.number}`}
                          data-measure-width={m.widthWeight || 1}
                        >
                          <rect
                            x={mx}
                            y={firstStaffTop - 9}
                            width={mWidth}
                            height={mHeight}
                            rx={3}
                            fill={
                              isIssue
                                ? 'hsl(var(--warning-soft))'
                                : isMeasureSelected
                                  ? 'hsl(var(--brand) / 0.11)'
                                  : isPlaybackCurrent
                                    ? 'hsl(var(--brand) / 0.08)'
                                    : isFocused
                                      ? 'hsl(var(--neutral-hover) / 0.45)'
                                      : 'transparent'
                            }
                            stroke={
                              isMeasureSelected && !previewMode
                                ? 'hsl(var(--brand))'
                                : isIssue
                                  ? 'hsl(var(--warning))'
                                  : 'none'
                            }
                            strokeWidth={1.2}
                          />

                          {isPlaybackCurrent && (
                            <line
                              x1={mx + 22}
                              x2={mx + 22}
                              y1={firstStaffTop - 10}
                              y2={braceBottom + 8}
                              stroke="hsl(var(--brand))"
                              strokeWidth={2}
                              strokeDasharray="3 2"
                            />
                          )}

                          {/* Measure Number */}
                          <text x={mx + 4} y={firstStaffTop - 16} fontSize="9.5" fontWeight="500" fill="hsl(var(--ink-tertiary))">
                            {m.number}
                          </text>

                          {/* Rehearsal Mark */}
                          {m.rehearsalMark && (
                            <g>
                              <rect
                                x={mx + 20}
                                y={firstStaffTop - 37}
                                width={16}
                                height={15}
                                rx={2}
                                fill="hsl(var(--surface-panel))"
                                stroke="hsl(var(--ink-primary))"
                                strokeWidth={1.1}
                              />
                              <text
                                x={mx + 28}
                                y={firstStaffTop - 26}
                                textAnchor="middle"
                                fontSize="9.5"
                                fontWeight="700"
                                fill="hsl(var(--ink-primary))"
                              >
                                {m.rehearsalMark}
                              </text>
                            </g>
                          )}

                          {/* Mid-score Tempo Expression or System Text */}
                          {(m.tempoMark || m.systemText) && (
                            <text
                              x={mx + (m.rehearsalMark ? 42 : 20)}
                              y={firstStaffTop - 26}
                              fontSize="10"
                              fontStyle="italic"
                              fontWeight="600"
                              fill="hsl(var(--ink-primary))"
                            >
                              {m.tempoMark || m.systemText}
                            </text>
                          )}

                          {/* Ottava brackets (8va/15ma above RH; 8vb/15mb below LH) */}
                          {(m.ottava === '8va' || m.ottava === '15ma') && (
                            <g>
                              <text
                                x={mx + 14}
                                y={firstStaffTop - 14}
                                fontSize="9.5"
                                fontStyle="italic"
                                fontWeight="700"
                                fill="hsl(var(--ink-primary))"
                              >
                                {m.ottava}
                              </text>
                              <path
                                d={`M ${mx + 38} ${firstStaffTop - 17} H ${mx + mWidth - 6} V ${firstStaffTop - 12}`}
                                fill="none"
                                stroke="hsl(var(--ink-primary))"
                                strokeWidth={1}
                                strokeDasharray="3 2.5"
                              />
                            </g>
                          )}
                          {(m.ottava === '8vb' || m.ottava === '15mb') && (
                            <g>
                              <text
                                x={mx + 14}
                                y={braceBottom + 56}
                                fontSize="9.5"
                                fontStyle="italic"
                                fontWeight="700"
                                fill="hsl(var(--ink-primary))"
                              >
                                {m.ottava}
                              </text>
                              <path
                                d={`M ${mx + 38} ${braceBottom + 52} H ${mx + mWidth - 6} V ${braceBottom + 47}`}
                                fill="none"
                                stroke="hsl(var(--ink-primary))"
                                strokeWidth={1}
                                strokeDasharray="3 2.5"
                              />
                            </g>
                          )}
                          {m.ottava === 'loco' && (
                            <text
                              x={mx + 14}
                              y={firstStaffTop - 14}
                              fontSize="9"
                              fontStyle="italic"
                              fontWeight="600"
                              fill="hsl(var(--ink-secondary))"
                            >
                              loco
                            </text>
                          )}

                          {/* Chord Symbol */}
                          {m.chordSymbol && !m.ottava && (
                            <text
                              x={mx + (m.handHint ? 48 : 22)}
                              y={firstStaffTop - 11}
                              fontSize="10"
                              fontWeight="600"
                              fill="hsl(var(--ink-secondary))"
                            >
                              {m.chordSymbol}
                            </text>
                          )}

                          {/* Hand Distribution Hint (R.H. / L.H.) */}
                          {m.handHint && (
                            <text
                              x={mx + 22}
                              y={m.handHint === 'L.H.' ? lastStaffTop - 8 : firstStaffTop - 11}
                              fontSize="9"
                              fontWeight="700"
                              fill="hsl(var(--ink-secondary))"
                            >
                              {m.handHint}
                            </text>
                          )}

                          {/* Expression / Staff Text between staves */}
                          {(m.expressionText || m.staffText) && (
                            <text
                              x={mx + 56}
                              y={firstStaffTop + STAFF_HEIGHT + 30}
                              fontSize="9.5"
                              fontStyle="italic"
                              fill="hsl(var(--ink-secondary))"
                            >
                              {m.expressionText || m.staffText}
                            </text>
                          )}

                          {/* Roman Numeral harmonic analysis below LH */}
                          {m.romanNumeral && (
                            <text
                              x={mx + 44}
                              y={braceBottom + 24}
                              fontSize="10"
                              fontWeight="600"
                              fontFamily="serif"
                              fill="hsl(var(--ink-secondary))"
                            >
                              {m.romanNumeral}
                            </text>
                          )}

                          {/* Volta bracket */}
                          {(m.repeat === 'volta-1' || m.repeat === 'volta-2') && (
                            <g>
                              <path
                                d={`M ${mx + 2} ${firstStaffTop - 14} V ${firstStaffTop - 26} H ${mx + mWidth - 2}`}
                                fill="none"
                                stroke="hsl(var(--ink-primary))"
                                strokeWidth={1.1}
                              />
                              <text x={mx + 7} y={firstStaffTop - 16} fontSize="9" fontWeight="700" fill="hsl(var(--ink-primary))">
                                {m.repeat === 'volta-1' ? '1.' : '2.'}
                              </text>
                            </g>
                          )}

                          {/* Repeat Navigation Badges */}
                          {(m.repeat === 'segno' || m.repeat === 'coda' || m.repeat === 'fine' || m.repeat === 'dc' || m.repeat === 'ds') && (
                            <text x={mx + mWidth - 10} y={firstStaffTop - 14} textAnchor="end" fontSize="10.5" fontWeight="700" fill="hsl(var(--ink-primary))">
                              {m.repeat === 'segno' ? '𝄋' : m.repeat === 'coda' ? '𝄌' : m.repeat.toUpperCase()}
                            </text>
                          )}

                          {/* Dynamic or Hairpin between RH & LH staves */}
                          {m.hairpin === 'cresc' ? (
                            <path
                              d={`M ${mx + 22} ${firstStaffTop + STAFF_HEIGHT + (SYSTEM_STAFF_GAP - STAFF_HEIGHT) / 2 + 6} L ${mx + mWidth - 18} ${firstStaffTop + STAFF_HEIGHT + (SYSTEM_STAFF_GAP - STAFF_HEIGHT) / 2 + 2} M ${mx + 22} ${firstStaffTop + STAFF_HEIGHT + (SYSTEM_STAFF_GAP - STAFF_HEIGHT) / 2 + 6} L ${mx + mWidth - 18} ${firstStaffTop + STAFF_HEIGHT + (SYSTEM_STAFF_GAP - STAFF_HEIGHT) / 2 + 10}`}
                              fill="none"
                              stroke="hsl(var(--ink-primary))"
                              strokeWidth={1.1}
                            />
                          ) : m.hairpin === 'dim' ? (
                            <path
                              d={`M ${mx + 22} ${firstStaffTop + STAFF_HEIGHT + (SYSTEM_STAFF_GAP - STAFF_HEIGHT) / 2 + 2} L ${mx + mWidth - 18} ${firstStaffTop + STAFF_HEIGHT + (SYSTEM_STAFF_GAP - STAFF_HEIGHT) / 2 + 6} M ${mx + 22} ${firstStaffTop + STAFF_HEIGHT + (SYSTEM_STAFF_GAP - STAFF_HEIGHT) / 2 + 10} L ${mx + mWidth - 18} ${firstStaffTop + STAFF_HEIGHT + (SYSTEM_STAFF_GAP - STAFF_HEIGHT) / 2 + 6}`}
                              fill="none"
                              stroke="hsl(var(--ink-primary))"
                              strokeWidth={1.1}
                            />
                          ) : m.dynamic ? (
                            <text
                              x={mx + 20}
                              y={firstStaffTop + STAFF_HEIGHT + (SYSTEM_STAFF_GAP - STAFF_HEIGHT) / 2 + 10}
                              fontSize="11.5"
                              fontStyle="italic"
                              fontFamily="serif"
                              fontWeight="700"
                              fill="hsl(var(--ink-primary))"
                            >
                              {m.dynamic}
                            </text>
                          ) : null}

                          {/* Sustain Pedal & Una Corda below LH */}
                          {m.pedal === 'ped-start' && (
                            <text
                              x={mx + 8}
                              y={braceBottom + 46}
                              fontSize="11.5"
                              fontStyle="italic"
                              fontFamily="serif"
                              fontWeight="700"
                              fill="hsl(var(--ink-primary))"
                            >
                              Ped.
                            </text>
                          )}
                          {m.pedal === 'ped-stop' && (
                            <text
                              x={mx + mWidth - 16}
                              y={braceBottom + 49}
                              fontSize="15"
                              fontWeight="700"
                              fill="hsl(var(--ink-primary))"
                            >
                              *
                            </text>
                          )}
                          {(m.pedal === 'una-corda' || m.pedal === 'tre-corde') && (
                            <text
                              x={mx + 8}
                              y={braceBottom + 46}
                              fontSize="9.5"
                              fontStyle="italic"
                              fontFamily="serif"
                              fontWeight="600"
                              fill="hsl(var(--ink-secondary))"
                            >
                              {m.pedal === 'una-corda' ? 'una corda' : 'tre corde'}
                            </text>
                          )}
                        </g>
                      );
                    })}

                    {/* Two Fixed Piano Staves: RH (0) + LH (1) */}
                    {staves.map((staff, sIdx) => {
                      const stTop = getSystemStaffTop(sysIdx, sIdx);
                      const isStaffSelected = selection.kind === 'staff' && selection.staffId === staff.id;
                      const clefChar = CLEF_GLYPH[staff.clef] || (sIdx === 0 ? '𝄞' : '𝄢');
                      const keySteps =
                        staff.clef === 'bass'
                          ? keyAccidentalsCount > 0 ? SHARP_STEPS_BASS : FLAT_STEPS_BASS
                          : keyAccidentalsCount > 0 ? SHARP_STEPS_TREBLE : FLAT_STEPS_TREBLE;

                      return (
                        <g key={`sys-${sysIdx}-staff-${staff.id}`}>
                          {isStaffSelected && !previewMode && (
                            <rect
                              x={STAFF_LEFT}
                              y={stTop - 4}
                              width={totalEndX - STAFF_LEFT}
                              height={STAFF_HEIGHT + 8}
                              rx={3}
                              fill="hsl(var(--brand) / 0.08)"
                              stroke="hsl(var(--brand))"
                              strokeWidth={1}
                              className="pointer-events-none"
                            />
                          )}

                          {/* 5 Horizontal Staff Lines */}
                          {Array.from({ length: 5 }).map((_, li) => (
                            <line
                              key={`line-${li}`}
                              x1={STAFF_LEFT}
                              x2={totalEndX}
                              y1={stTop + li * LINE_GAP}
                              y2={stTop + li * LINE_GAP}
                              stroke="hsl(var(--line-control) / 0.65)"
                              strokeWidth={0.95}
                              className="pointer-events-none"
                            />
                          ))}

                          {/* Clickable Clef & Staff header zone -> Staff Inspector (and Right-Click Staff Menu) */}
                          <g
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!previewMode && !pendingOneShotPlacement) {
                                onSelectEntity?.({ kind: 'staff', staffId: staff.id, staffIndex: staff.index });
                              }
                            }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              if (!previewMode) {
                                onSelectEntity?.({ kind: 'staff', staffId: staff.id, staffIndex: staff.index });
                                onContextEntity?.({
                                  kind: 'staff',
                                  staffId: staff.id,
                                  staffIndex: staff.index,
                                  staffName: staff.name,
                                  clef: staff.clef,
                                  x: e.clientX,
                                  y: e.clientY,
                                });
                              }
                            }}
                            className="cursor-pointer"
                            data-qa={`canvas-staff-${staff.index}`}
                          >
                            <rect
                              x={STAFF_LEFT}
                              y={stTop - 4}
                              width={32}
                              height={STAFF_HEIGHT + 8}
                              rx={3}
                              fill={isStaffSelected && !previewMode ? 'hsl(var(--brand-soft))' : 'transparent'}
                            />
                            <text
                              x={STAFF_LEFT + 5}
                              y={stTop + (staff.clef === 'bass' ? 27 : 31)}
                              fontSize={staff.clef === 'bass' ? '21' : '27'}
                              fill="hsl(var(--ink-primary))"
                            >
                              {clefChar}
                            </text>
                          </g>

                          {/* Full 0–7 Sharps / Flats Key Signature */}
                          {absKeys > 0 && Array.from({ length: absKeys }).map((_, ki) => {
                            const accStep = keySteps[ki] ?? 8;
                            const accY = getNoteY(sysIdx, sIdx, accStep) + 4;
                            return (
                              <text
                                key={`ks-${ki}`}
                                x={STAFF_LEFT + 26 + ki * 6.5}
                                y={accY}
                                fontSize="11.5"
                                fill="hsl(var(--ink-primary))"
                                className="pointer-events-none"
                                data-qa={`canvas-keysig-${sysIdx}-${sIdx}-${ki}`}
                              >
                                {keyAccidentalsCount > 0 ? '♯' : '♭'}
                              </text>
                            );
                          })}

                          {/* Initial Time Signature on System 1 */}
                          {sysIdx === 0 && (() => {
                            const initMeter = metadata.initialTime || '3/4';
                            const [initNum, initDen] = initMeter.includes('/') ? initMeter.split('/') : [initMeter, ''];
                            const tx = STAFF_LEFT + 32 + absKeys * 6.5;
                            return (
                              <g className="pointer-events-none">
                                <text x={tx} y={stTop + 16} fontSize="14.5" fontWeight="700" fontFamily="serif" fill="hsl(var(--ink-primary))">
                                  {initNum}
                                </text>
                                {initDen && (
                                  <text x={tx} y={stTop + 32} fontSize="14.5" fontWeight="700" fontFamily="serif" fill="hsl(var(--ink-primary))">
                                    {initDen}
                                  </text>
                                )}
                              </g>
                            );
                          })()}

                          {/* Mid-score Key/Time overrides & Barlines per measure */}
                          {boxes.map(({ measure: m, startX: mStartX, endX: mEndX }) => {
                            const showMidMeter = Boolean(m.timeSignature && m.index > 0);
                            const meterText = m.timeSignature || '';
                            const [num, den] = meterText.includes('/') ? meterText.split('/') : [meterText, ''];
                            const midKeyCount = m.keySignature && m.index > 0 ? getKeySignatureAccidentals(m.keySignature) : 0;

                            return (
                              <g key={`bar-${m.index}-${staff.id}`} className="pointer-events-none">
                                {midKeyCount !== 0 && (
                                  <text x={mStartX + 4} y={stTop + 18} fontSize="11" fontWeight="600" fill="hsl(var(--ink-primary))">
                                    {midKeyCount > 0 ? `${midKeyCount}♯` : `${Math.abs(midKeyCount)}♭`}
                                  </text>
                                )}
                                {showMidMeter && (
                                  <g>
                                    <text x={mStartX + (midKeyCount ? 22 : 6)} y={stTop + 16} fontSize="14" fontWeight="700" fontFamily="serif" fill="hsl(var(--ink-primary))">
                                      {num}
                                    </text>
                                    {den && (
                                      <text x={mStartX + (midKeyCount ? 22 : 6)} y={stTop + 32} fontSize="14" fontWeight="700" fontFamily="serif" fill="hsl(var(--ink-primary))">
                                        {den}
                                      </text>
                                    )}
                                  </g>
                                )}

                                {m.barline === 'repeat-start' && (
                                  <g>
                                    <line x1={mStartX + 2} x2={mStartX + 2} y1={stTop} y2={stTop + STAFF_HEIGHT} stroke="hsl(var(--ink-primary))" strokeWidth={2.4} />
                                    <circle cx={mStartX + 8} cy={stTop + LINE_GAP * 1.5} r={1.6} fill="hsl(var(--ink-primary))" />
                                    <circle cx={mStartX + 8} cy={stTop + LINE_GAP * 2.5} r={1.6} fill="hsl(var(--ink-primary))" />
                                  </g>
                                )}

                                {m.barline === 'final' ? (
                                  <g>
                                    <line x1={mEndX - 4} x2={mEndX - 4} y1={stTop} y2={stTop + STAFF_HEIGHT} stroke="hsl(var(--ink-primary))" strokeWidth={1} />
                                    <line x1={mEndX} x2={mEndX} y1={stTop} y2={stTop + STAFF_HEIGHT} stroke="hsl(var(--ink-primary))" strokeWidth={3} />
                                  </g>
                                ) : m.barline === 'double' ? (
                                  <g>
                                    <line x1={mEndX - 3.5} x2={mEndX - 3.5} y1={stTop} y2={stTop + STAFF_HEIGHT} stroke="hsl(var(--ink-primary))" strokeWidth={1.1} />
                                    <line x1={mEndX} x2={mEndX} y1={stTop} y2={stTop + STAFF_HEIGHT} stroke="hsl(var(--ink-primary))" strokeWidth={1.1} />
                                  </g>
                                ) : m.barline === 'repeat-end' ? (
                                  <g>
                                    <circle cx={mEndX - 8} cy={stTop + LINE_GAP * 1.5} r={1.6} fill="hsl(var(--ink-primary))" />
                                    <circle cx={mEndX - 8} cy={stTop + LINE_GAP * 2.5} r={1.6} fill="hsl(var(--ink-primary))" />
                                    <line x1={mEndX - 3.5} x2={mEndX - 3.5} y1={stTop} y2={stTop + STAFF_HEIGHT} stroke="hsl(var(--ink-primary))" strokeWidth={1} />
                                    <line x1={mEndX} x2={mEndX} y1={stTop} y2={stTop + STAFF_HEIGHT} stroke="hsl(var(--ink-primary))" strokeWidth={2.6} />
                                  </g>
                                ) : (
                                  <line
                                    x1={mEndX}
                                    x2={mEndX}
                                    y1={stTop}
                                    y2={stTop + STAFF_HEIGHT}
                                    stroke="hsl(var(--ink-primary))"
                                    strokeWidth={1}
                                    strokeDasharray={m.barline === 'dashed' ? '3 2.5' : undefined}
                                  />
                                )}
                              </g>
                            );
                          })}
                        </g>
                      );
                    })}
                  </g>
                );
              })}

              {/* Horizontal Beam Connectors */}
              {notes.map((n, idx) => {
                if (n.type === 'rest' || n.beam !== 'start') return null;
                const p1 = getNotePosition(n);
                let endNote = null;
                for (let j = idx + 1; j < notes.length; j += 1) {
                  if (notes[j].measure !== n.measure || notes[j].staff !== n.staff) break;
                  if (notes[j].beam === 'end') {
                    endNote = notes[j];
                    break;
                  }
                }
                if (!endNote) return null;
                const p2 = getNotePosition(endNote);
                if (p1.sysIdx !== p2.sysIdx) return null;
                const stemUp = n.stem && n.stem !== 'auto' ? n.stem === 'up' : (n.voice && n.voice > 1 ? n.voice % 2 === 1 : n.step < 8);
                const x1 = p1.x + (stemUp ? 4.3 : -4.3);
                const x2 = p2.x + (stemUp ? 4.3 : -4.3);
                const y1 = p1.y + (stemUp ? -24 : 24);
                const y2 = p2.y + (stemUp ? -24 : 24);
                return (
                  <g key={`beam-${n.id}`} className="pointer-events-none">
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="hsl(var(--ink-primary))" strokeWidth={2.8} strokeLinecap="round" />
                    {n.duration === '16' && (
                      <line x1={x1} y1={y1 + (stemUp ? 4.2 : -4.2)} x2={x2} y2={y2 + (stemUp ? 4.2 : -4.2)} stroke="hsl(var(--ink-primary))" strokeWidth={2.2} strokeLinecap="round" />
                    )}
                  </g>
                );
              })}

              {/* Individual Notes & Rests */}
              {notes.map((n) => {
                if (n.measure >= measures.length) return null;
                const { x, y, sysIdx, staffIdx } = getNotePosition(n);
                const isSel = selectedNoteSet.has(n.id) && !previewMode;
                const isRest = n.type === 'rest';
                const isWhole = n.duration === '1';
                const isHollow = DURATION_HOLLOW.has(n.duration);
                const flagsCount = n.beam ? 0 : DURATION_FLAGS[n.duration] || 0;
                const effectiveVoice = n.voice || activeVoiceByStaff[staffIdx] || 1;
                const stemUp =
                  n.stem && n.stem !== 'auto'
                    ? n.stem === 'up'
                    : effectiveVoice === 2 || effectiveVoice === 4
                      ? false
                      : effectiveVoice === 3
                        ? true
                        : n.step < 8;
                const voiceColor =
                  isSel
                    ? 'hsl(var(--brand))'
                    : highlightVoices && effectiveVoice > 1
                      ? effectiveVoice === 2
                        ? 'hsl(var(--success))'
                        : 'hsl(var(--brand))'
                      : 'hsl(var(--ink-primary))';

                const ledgerSteps = [];
                if (!isRest) {
                  if (n.step <= 2) {
                    for (let l = 2; l >= n.step; l -= 2) ledgerSteps.push(l);
                  } else if (n.step >= 14) {
                    for (let l = 14; l <= n.step; l += 2) ledgerSteps.push(l);
                  }
                }

                return (
                  <g
                    key={n.id}
                    onClick={(e) => {
                      if (previewMode || pendingOneShotPlacement) return;
                      e.stopPropagation();
                      if (editorMode === 'input') {
                        // In Input mode: clicking an existing note/rest ONLY updates input cursor/context without modifying or deleting it
                        onSetInputContext?.(n);
                        return;
                      }
                      onSelectEntity?.(
                        { kind: isRest ? 'rest' : 'note', id: n.id },
                        e.shiftKey
                      );
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (previewMode) return;
                      onSelectEntity?.({ kind: isRest ? 'rest' : 'note', id: n.id }, false);
                      onContextEntity?.({
                        kind: isRest ? 'rest' : 'note',
                        id: n.id,
                        item: n,
                        x: e.clientX,
                        y: e.clientY,
                      });
                    }}
                    className={pendingOneShotPlacement ? 'cursor-crosshair' : 'cursor-pointer'}
                    data-qa={`canvas-element-${n.id}`}
                    data-voice={effectiveVoice}
                    data-grace={n.grace ? (n.graceType || 'acciaccatura') : undefined}
                  >
                    {isSel && (
                      <rect
                        x={x - 11}
                        y={y - 28}
                        width={22}
                        height={54}
                        rx={4}
                        fill="hsl(var(--brand) / 0.1)"
                        stroke="hsl(var(--brand))"
                        strokeWidth={1.3}
                      />
                    )}

                    {/* Larger touch-friendly hit area */}
                    <rect x={x - 17} y={y - 24} width={34} height={48} fill="transparent" />

                    {ledgerSteps.map((ls) => {
                      const ly = getNoteY(sysIdx, staffIdx, ls);
                      return (
                        <line key={`ledger-${ls}`} x1={x - 8} x2={x + 8} y1={ly} y2={ly} stroke="hsl(var(--ink-primary))" strokeWidth={1.05} />
                      );
                    })}

                    {isRest ? (
                      <g fill={voiceColor} stroke={voiceColor}>
                        {n.duration === '1' && <rect x={x - 4.5} y={y - 8} width={9} height={3.5} />}
                        {n.duration === '2' && <rect x={x - 4.5} y={y - 3.5} width={9} height={3.5} />}
                        {(n.duration === '4' || !['1', '2', '8', '16', '32'].includes(n.duration)) && (
                          <path d={`M ${x - 2} ${y - 8} L ${x + 3} ${y - 3} L ${x - 2} ${y + 2} L ${x + 2} ${y + 6}`} fill="none" strokeWidth={1.7} strokeLinecap="round" />
                        )}
                        {(n.duration === '8' || n.duration === '16' || n.duration === '32') && (
                          <g>
                            <circle cx={x - 1} cy={y - 4} r={1.6} />
                            <path d={`M ${x} ${y - 4} L ${x + 3} ${y - 5} L ${x - 1.5} ${y + 6}`} fill="none" strokeWidth={1.4} />
                          </g>
                        )}
                        {n.dotted && <circle cx={x + 8} cy={y - 2} r={1.4} fill={voiceColor} stroke="none" />}
                        {n.doubleDotted && (
                          <>
                            <circle cx={x + 8} cy={y - 2} r={1.3} fill={voiceColor} stroke="none" />
                            <circle cx={x + 12} cy={y - 2} r={1.3} fill={voiceColor} stroke="none" />
                          </>
                        )}
                      </g>
                    ) : (
                      <g>
                        {n.ornament === 'arpeggio' && (
                          <path
                            d={`M ${x - 10} ${y - 9} Q ${x - 13} ${y - 4}, ${x - 10} ${y} Q ${x - 7} ${y + 4}, ${x - 10} ${y + 9}`}
                            fill="none"
                            stroke={voiceColor}
                            strokeWidth={1.1}
                          />
                        )}

                        {n.accidental && ACCIDENTAL_TEXT[n.accidental] && (
                          <text x={x - 13} y={y + 4} fontSize="13" fill={voiceColor}>
                            {ACCIDENTAL_TEXT[n.accidental]}
                          </text>
                        )}

                        {(() => {
                          const headX = n.grace ? x - 2 : x;
                          const stemX = headX + (stemUp ? (n.grace ? 2.9 : 4.3) : (n.grace ? -2.9 : -4.3));
                          const stemLen = n.grace ? 16 : 24;
                          const stemEndY = y + (stemUp ? -stemLen : stemLen);
                          return (
                            <>
                              <ellipse
                                cx={headX}
                                cy={y}
                                rx={n.grace ? 3 : 4.5}
                                ry={n.grace ? 2.1 : 3.2}
                                transform={`rotate(-18 ${headX} ${y})`}
                                fill={isHollow && !n.grace ? 'hsl(var(--surface-panel))' : voiceColor}
                                stroke={voiceColor}
                                strokeWidth={isHollow && !n.grace ? 1.5 : 1}
                              />

                              {n.dotted && <circle cx={headX + 8} cy={y - 1} r={1.4} fill={voiceColor} />}
                              {n.doubleDotted && (
                                <>
                                  <circle cx={headX + 8} cy={y - 1} r={1.3} fill={voiceColor} />
                                  <circle cx={headX + 12} cy={y - 1} r={1.3} fill={voiceColor} />
                                </>
                              )}

                              {!isWhole && (
                                <line
                                  x1={stemX}
                                  x2={stemX}
                                  y1={y}
                                  y2={stemEndY}
                                  stroke={voiceColor}
                                  strokeWidth={n.grace ? 1.05 : 1.25}
                                />
                              )}

                              {n.grace && (
                                <>
                                  <path
                                    d={
                                      stemUp
                                        ? `M ${stemX} ${stemEndY} Q ${stemX + 5.5} ${stemEndY + 3}, ${stemX + 4} ${stemEndY + 8}`
                                        : `M ${stemX} ${stemEndY} Q ${stemX + 5.5} ${stemEndY - 3}, ${stemX + 4} ${stemEndY - 8}`
                                    }
                                    fill="none"
                                    stroke={voiceColor}
                                    strokeWidth={1.1}
                                  />
                                  {n.graceType !== 'appoggiatura' && (
                                    <line
                                      x1={stemX - 3.5}
                                      y1={stemUp ? y - 5 : y + 5}
                                      x2={stemX + 4.2}
                                      y2={stemUp ? y - 11.5 : y + 11.5}
                                      stroke={voiceColor}
                                      strokeWidth={1.2}
                                      strokeLinecap="round"
                                    />
                                  )}
                                </>
                              )}

                              {!n.grace && flagsCount > 0 && Array.from({ length: flagsCount }).map((_, fi) => (
                                <path
                                  key={`flag-${fi}`}
                                  d={
                                    stemUp
                                      ? `M ${x + 4.3} ${y - 24 + fi * 4.5} Q ${x + 11} ${y - 20 + fi * 4.5}, ${x + 8.5} ${y - 14 + fi * 4.5}`
                                      : `M ${x - 4.3} ${y + 24 - fi * 4.5} Q ${x + 2} ${y + 20 - fi * 4.5}, ${x} ${y + 14 - fi * 4.5}`
                                  }
                                  fill="none"
                                  stroke={voiceColor}
                                  strokeWidth={1.3}
                                />
                              ))}
                            </>
                          );
                        })()}

                        {n.articulation === 'staccato' && <circle cx={x} cy={y + (stemUp ? 8 : -8)} r={1.4} fill={voiceColor} />}
                        {n.articulation === 'staccatissimo' && <path d={`M ${x - 1.5} ${y - 11} L ${x + 1.5} ${y - 11} L ${x} ${y - 6} Z`} fill={voiceColor} />}
                        {n.articulation === 'tenuto' && <line x1={x - 4.5} x2={x + 4.5} y1={y + (stemUp ? 8 : -8)} y2={y + (stemUp ? 8 : -8)} stroke={voiceColor} strokeWidth={1.5} />}
                        {n.articulation === 'accent' && <path d={`M ${x - 4} ${y - 13} L ${x + 4} ${y - 10.5} L ${x - 4} ${y - 8}`} fill="none" stroke={voiceColor} strokeWidth={1.25} />}
                        {n.articulation === 'marcato' && <path d={`M ${x - 3.5} ${y - 8} L ${x} ${y - 14} L ${x + 3.5} ${y - 8}`} fill="none" stroke={voiceColor} strokeWidth={1.3} />}
                        {n.articulation === 'fermata' && (
                          <g>
                            <path d={`M ${x - 6} ${y - 10} C ${x - 6} ${y - 16}, ${x + 6} ${y - 16}, ${x + 6} ${y - 10}`} fill="none" stroke={voiceColor} strokeWidth={1.3} />
                            <circle cx={x} cy={y - 11.5} r={1.2} fill={voiceColor} />
                          </g>
                        )}

                        {n.ornament === 'trill' && <text x={x} y={y - 14} textAnchor="middle" fontSize="10" fontWeight="700" fontStyle="italic" fontFamily="serif" fill={voiceColor}>tr</text>}
                        {n.ornament === 'mordent' && <path d={`M ${x - 5} ${y - 12} L ${x - 2} ${y - 15} L ${x + 1} ${y - 12} L ${x + 4} ${y - 15} L ${x + 6} ${y - 12}`} fill="none" stroke={voiceColor} strokeWidth={1.1} />}
                        {n.ornament === 'turn' && <text x={x} y={y - 13} textAnchor="middle" fontSize="11" fill={voiceColor}>∽</text>}

                        {n.finger && n.finger !== '—' && (
                          <text x={x} y={y + (stemUp ? -28 : 34)} textAnchor="middle" fontSize="8.5" fontWeight="600" fill="hsl(var(--ink-tertiary))">
                            {n.fingerParenthesized ? `(${n.finger})` : n.finger}
                          </text>
                        )}

                        {n.lyric && (
                          <text x={x} y={y + 28} textAnchor="middle" fontSize="9.5" fontStyle="italic" fill="hsl(var(--ink-secondary))">
                            {n.lyric}
                          </text>
                        )}

                        {n.noteText && (
                          <text x={x} y={y + (stemUp ? 22 : -18)} textAnchor="middle" fontSize="8.5" fontStyle="italic" fill="hsl(var(--ink-secondary))">
                            {n.noteText}
                          </text>
                        )}
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Independent Ties and Slurs (rendered with wider SVG curve hit area clear of endpoint notes) */}
              {connections.map(({ kind, source, target }) => {
                const p1 = getNotePosition(source);
                const p2 = getNotePosition(target);
                if (p1.sysIdx !== p2.sysIdx) return null;
                const midX = (p1.x + p2.x) / 2;
                const curveOffset = kind === 'slur' ? -19 : -11;
                const y0 = p1.y - 5;
                const y2 = p2.y - 5;
                const midY = Math.min(p1.y, p2.y) + curveOffset;
                const dVisible = `M ${p1.x} ${y0} Q ${midX} ${midY} ${p2.x} ${y2}`;

                const t0 = 0.18;
                const t1 = 0.82;
                const h0x = evalQuad(t0, p1.x, midX, p2.x);
                const h0y = evalQuad(t0, y0, midY, y2);
                const h1x = subCtrl(t0, t1, p1.x, midX, p2.x);
                const h1y = subCtrl(t0, t1, y0, midY, y2);
                const h2x = evalQuad(t1, p1.x, midX, p2.x);
                const h2y = evalQuad(t1, y0, midY, y2);
                const dHit = `M ${h0x} ${h0y} Q ${h1x} ${h1y} ${h2x} ${h2y}`;

                const isSelected =
                  !previewMode &&
                  selection.kind === kind &&
                  selection.sourceNoteId === source.id &&
                  selection.targetNoteId === target.id;

                return (
                  <g
                    key={`conn-${kind}-${source.id}-${target.id}`}
                    data-qa={`canvas-${kind}-${source.id}-${target.id}`}
                    data-selected={isSelected ? 'true' : undefined}
                    className={connectionSelectable ? 'cursor-pointer' : undefined}
                    onClick={(e) => {
                      if (!connectionSelectable) return;
                      e.stopPropagation();
                      onSelectEntity?.({
                        kind,
                        sourceNoteId: source.id,
                        targetNoteId: target.id,
                      });
                    }}
                  >
                    {isSelected && (
                      <path
                        d={dVisible}
                        fill="none"
                        stroke="hsl(var(--brand) / 0.25)"
                        strokeWidth={6}
                        strokeLinecap="round"
                        className="pointer-events-none"
                      />
                    )}
                    <path
                      d={dVisible}
                      fill="none"
                      stroke={isSelected ? 'hsl(var(--brand))' : 'hsl(var(--ink-primary))'}
                      strokeWidth={isSelected ? 2.2 : kind === 'slur' ? 1.25 : 1.1}
                      className="pointer-events-none"
                    />
                    <path
                      d={dHit}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      strokeLinecap="butt"
                      pointerEvents={connectionSelectable ? 'stroke' : 'none'}
                      data-qa={`canvas-${kind}-hit-${source.id}-${target.id}`}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Score Footer Metadata */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line-subtle/50 type-detail text-ink-tertiary">
            <span>{metadata.copyright}</span>
            <span>
              {measures.length} measures · Piano · {metadata.initialTime} · {metadata.initialKey} · {layoutPreset.label}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
