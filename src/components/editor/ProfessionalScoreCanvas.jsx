import React from 'react';
import { cn } from '@/lib/utils';

const MEASURES_PER_SYSTEM = 4;
const STAFF_LEFT = 54;
const SYSTEM_HEADER_W = 58;
const MEASURES_START_X = STAFF_LEFT + SYSTEM_HEADER_W;
const MEASURE_W = 160;
const LINE_GAP = 8.5;
const STAFF_HEIGHT = LINE_GAP * 4;
const SYSTEM_STAFF_GAP = 94;
const SYSTEM_TOP_FIRST = 56;
const SYSTEM_HEIGHT = 216;
const FOLIO_WIDTH = MEASURES_START_X + MEASURES_PER_SYSTEM * MEASURE_W + 28;

const CLEF_GLYPH = {
  treble: '𝄞',
  'treble-8va': '𝄞',
  bass: '𝄢',
  'bass-8vb': '𝄢',
  alto: '𝄡',
  tenor: '𝄡',
  percussion: '𝄁',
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

/**
 * ProfessionalScoreCanvas — Multi-system SVG engraving preview surface for
 * Yueora Professional Score Editor. Supports direct hit selection for Notes,
 * Rests, Measures, Staves, Parts, and Score metadata, Shift multi-select,
 * right-click context menus, simulated playhead cursor, and lossless SVG zoom.
 *
 * @param {Record<string, any>} props
 */
export default function ProfessionalScoreCanvas({
  metadata,
  parts = [],
  measures = [],
  notes = [],
  selection = { kind: 'none', ids: [] },
  activeTool = 'select',
  activeVoice = 1,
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
  onDeleteNote,
}) {
  const primaryPart = parts[0] || {
    id: 'part-piano',
    name: 'Piano',
    visible: true,
    staves: [
      { id: 'staff-0', index: 0, clef: 'treble', visible: true },
      { id: 'staff-1', index: 1, clef: 'bass', visible: true },
    ],
  };

  const staves = primaryPart.staves?.filter((s) => s.visible !== false) || [];
  const systemsCount = Math.max(1, Math.ceil(measures.length / MEASURES_PER_SYSTEM));
  const svgHeight = SYSTEM_TOP_FIRST + systemsCount * SYSTEM_HEIGHT + 16;
  const scaledWidth = Math.round(FOLIO_WIDTH * zoom);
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

  const getNotePosition = (note) => {
    const mIdx = Math.max(0, note.measure || 0);
    const sysIdx = Math.floor(mIdx / MEASURES_PER_SYSTEM);
    const colIdx = mIdx % MEASURES_PER_SYSTEM;
    const staffIdx = Math.min(Math.max(0, note.staff || 0), Math.max(0, staves.length - 1));
    const x = MEASURES_START_X + colIdx * MEASURE_W + Math.max(18, Math.min(MEASURE_W - 16, note.x ?? 40));
    const y = getNoteY(sysIdx, staffIdx, note.step ?? 4);
    return { x, y, sysIdx, colIdx, staffIdx };
  };

  const handleSvgClick = (e) => {
    if (previewMode) return;
    if (activeTool === 'note' || activeTool === 'rest') {
      const svg = e.currentTarget;
      const rect = svg.getBoundingClientRect();
      const ox = ((e.clientX - rect.left) * FOLIO_WIDTH) / rect.width;
      const oy = ((e.clientY - rect.top) * svgHeight) / rect.height;
      const sysIdx = Math.max(0, Math.min(systemsCount - 1, Math.floor((oy - 20) / SYSTEM_HEIGHT)));
      const localY = oy - (SYSTEM_TOP_FIRST + sysIdx * SYSTEM_HEIGHT);
      const staffIdx = staves.length > 1 && localY > SYSTEM_STAFF_GAP / 2 + 12 ? 1 : 0;
      const colIdx = Math.max(0, Math.min(MEASURES_PER_SYSTEM - 1, Math.floor((ox - MEASURES_START_X) / MEASURE_W)));
      const mIdx = Math.min(measures.length - 1, sysIdx * MEASURES_PER_SYSTEM + colIdx);
      const relX = Math.max(18, Math.min(MEASURE_W - 18, Math.round(ox - MEASURES_START_X - colIdx * MEASURE_W)));
      const staffTop = getSystemStaffTop(sysIdx, staffIdx);
      const step = Math.max(0, Math.min(9, Math.round(8 - (oy - staffTop - LINE_GAP * 2) / (LINE_GAP / 2))));
      onCanvasAddElement?.({
        staff: staffIdx,
        measure: mIdx,
        x: relX,
        step: activeTool === 'rest' ? 4 : step,
        type: activeTool === 'rest' ? 'rest' : 'note',
      });
      return;
    }
    onSelectEntity?.({ kind: 'none', ids: [] });
  };

  const keyAccidentalsCount =
    metadata.initialKey?.includes('1♯') ? 1 :
    metadata.initialKey?.includes('2♯') ? 2 :
    metadata.initialKey?.includes('1♭') ? -1 :
    metadata.initialKey?.includes('2♭') ? -2 : 0;

  return (
    <div
      className="mx-auto w-fit"
      data-qa="editor-score-folio"
    >
      <div
        className={cn(
          'rounded-container border border-line-subtle bg-surface-panel shadow-control transition-colors',
          selection.kind === 'score' && !previewMode && 'border-brand ring-1 ring-brand'
        )}
      >
        <div
          className={cn(
            'relative px-6 pt-8 pb-6 sm:px-10',
            showMargins && !previewMode && 'border-b border-line-subtle/40'
          )}
        >
          {/* Optional page margin guides */}
          {showMargins && !previewMode && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-control border border-dashed border-line-subtle/70"
            />
          )}

          {/* Score Title & Editorial Header (Click selects Score Inspector) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (!previewMode) onSelectEntity?.({ kind: 'score', id: 'score-root' });
            }}
            data-qa="canvas-score-header"
            className="block w-full rounded-control px-2 py-1 text-left transition-colors hover:bg-neutral-hover/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand md:text-center"
          >
            <h2 className="type-workspace-title text-ink-primary">{metadata.title}</h2>
            {metadata.subtitle && (
              <p className="mt-1 type-body-small text-ink-secondary">{metadata.subtitle}</p>
            )}
            <div className="mt-3 flex flex-wrap items-end justify-between gap-3 text-left">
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
                {metadata.lyricist && metadata.lyricist !== '—' && (
                  <p className="type-detail text-ink-tertiary">Words: {metadata.lyricist}</p>
                )}
              </div>
            </div>
          </button>

          {/* Engraved Multi-System SVG */}
          <div className="mt-4 flex justify-center">
            <svg
              width={scaledWidth}
              height={scaledHeight}
              viewBox={`0 0 ${FOLIO_WIDTH} ${svgHeight}`}
              onClick={handleSvgClick}
              className={cn(
                'select-none overflow-visible',
                activeTool === 'delete' ? 'cursor-crosshair' : activeTool === 'note' || activeTool === 'rest' ? 'cursor-cell' : 'cursor-default'
              )}
              data-qa="professional-score-svg"
            >
              {/* Systems loop */}
              {Array.from({ length: systemsCount }).map((_, sysIdx) => {
                const startMeasureIdx = sysIdx * MEASURES_PER_SYSTEM;
                const systemMeasures = measures.slice(startMeasureIdx, startMeasureIdx + MEASURES_PER_SYSTEM);
                const firstStaffTop = getSystemStaffTop(sysIdx, 0);
                const lastStaffTop = getSystemStaffTop(sysIdx, Math.max(0, staves.length - 1));
                const braceBottom = lastStaffTop + STAFF_HEIGHT;

                return (
                  <g key={`sys-${sysIdx}`} data-qa={`score-system-${sysIdx + 1}`}>
                    {/* Clickable Part label on first system */}
                    {sysIdx === 0 && (
                      <g
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!previewMode) onSelectEntity?.({ kind: 'part', id: primaryPart.id });
                        }}
                        className="cursor-pointer"
                        data-qa="canvas-part-label"
                      >
                        {selection.kind === 'part' && !previewMode && (
                          <rect
                            x={0}
                            y={firstStaffTop + 48}
                            width={38}
                            height={22}
                            rx={4}
                            fill="hsl(var(--brand-soft))"
                            stroke="hsl(var(--brand))"
                            strokeWidth={1}
                          />
                        )}
                        <text
                          x={19}
                          y={firstStaffTop + 63}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="600"
                          fill={selection.kind === 'part' ? 'hsl(var(--brand))' : 'hsl(var(--ink-secondary))'}
                        >
                          {primaryPart.name}
                        </text>
                      </g>
                    )}

                    {/* System brace / left vertical connector */}
                    {staves.length > 1 && (
                      <path
                        d={`M ${STAFF_LEFT - 6} ${firstStaffTop} C ${STAFF_LEFT - 14} ${firstStaffTop + 26}, ${STAFF_LEFT - 8} ${(firstStaffTop + braceBottom) / 2 - 4}, ${STAFF_LEFT - 16} ${(firstStaffTop + braceBottom) / 2} C ${STAFF_LEFT - 8} ${(firstStaffTop + braceBottom) / 2 + 4}, ${STAFF_LEFT - 14} ${braceBottom - 26}, ${STAFF_LEFT - 6} ${braceBottom}`}
                        fill="none"
                        stroke="hsl(var(--ink-primary))"
                        strokeWidth={1.6}
                      />
                    )}
                    <line
                      x1={STAFF_LEFT}
                      x2={STAFF_LEFT}
                      y1={firstStaffTop}
                      y2={braceBottom}
                      stroke="hsl(var(--ink-primary))"
                      strokeWidth={1.4}
                    />
                    <line
                      x1={MEASURES_START_X}
                      x2={MEASURES_START_X}
                      y1={firstStaffTop}
                      y2={braceBottom}
                      stroke="hsl(var(--line-control) / 0.55)"
                      strokeWidth={0.8}
                    />

                    {/* Measure highlight boxes & measure-level annotations */}
                    {systemMeasures.map((m, colIdx) => {
                      const mx = MEASURES_START_X + colIdx * MEASURE_W;
                      const mHeight = braceBottom - firstStaffTop + 16;
                      const isMeasureSelected = selection.kind === 'measure' && selection.measureIndex === m.index;
                      const isPlaybackCurrent = isPlaying && playbackMeasure === m.number;
                      const isIssue = activeIssueMeasure === m.number;
                      const isFocused = activeMeasureNumber === m.number && !isMeasureSelected && !isPlaying;

                      return (
                        <g
                          key={`m-bg-${m.index}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!previewMode) {
                              onSelectEntity?.({ kind: 'measure', measureIndex: m.index });
                            }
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
                          className="cursor-pointer"
                          data-qa={`canvas-measure-${m.number}`}
                        >
                          <rect
                            x={mx}
                            y={firstStaffTop - 8}
                            width={MEASURE_W}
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

                          {/* Simulated playback cursor vertical line */}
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
                          <text
                            x={mx + 4}
                            y={firstStaffTop - 16}
                            fontSize="9.5"
                            fontWeight="500"
                            fill="hsl(var(--ink-tertiary))"
                          >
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

                          {/* Mid-score Tempo Expression */}
                          {m.tempoMark && (
                            <text
                              x={mx + (m.rehearsalMark ? 42 : 20)}
                              y={firstStaffTop - 26}
                              fontSize="10"
                              fontStyle="italic"
                              fontWeight="600"
                              fill="hsl(var(--ink-primary))"
                            >
                              {m.tempoMark}
                            </text>
                          )}

                          {/* Chord Symbol */}
                          {m.chordSymbol && (
                            <text
                              x={mx + 22}
                              y={firstStaffTop - 11}
                              fontSize="10"
                              fontWeight="600"
                              fill="hsl(var(--ink-secondary))"
                            >
                              {m.chordSymbol}
                            </text>
                          )}

                          {/* Volta bracket if present */}
                          {m.repeat === 'volta-1' || m.repeat === 'volta-2' ? (
                            <g>
                              <path
                                d={`M ${mx + 2} ${firstStaffTop - 14} V ${firstStaffTop - 26} H ${mx + MEASURE_W - 2}`}
                                fill="none"
                                stroke="hsl(var(--ink-primary))"
                                strokeWidth={1.1}
                              />
                              <text x={mx + 7} y={firstStaffTop - 16} fontSize="9" fontWeight="700" fill="hsl(var(--ink-primary))">
                                {m.repeat === 'volta-1' ? '1.' : '2.'}
                              </text>
                            </g>
                          ) : null}

                          {/* Segno / Coda / Fine badge */}
                          {(m.repeat === 'segno' || m.repeat === 'coda' || m.repeat === 'fine' || m.repeat === 'dc' || m.repeat === 'ds') && (
                            <text x={mx + MEASURE_W - 14} y={firstStaffTop - 14} textAnchor="end" fontSize="11" fontWeight="700" fill="hsl(var(--ink-primary))">
                              {m.repeat === 'segno' ? '𝄋' : m.repeat === 'coda' ? '𝄌' : m.repeat.toUpperCase()}
                            </text>
                          )}

                          {/* Dynamic marking placed between staves */}
                          {m.dynamic && (
                            <text
                              x={mx + 22}
                              y={staves.length > 1 ? firstStaffTop + STAFF_HEIGHT + (SYSTEM_STAFF_GAP - STAFF_HEIGHT) / 2 + 4 : firstStaffTop + STAFF_HEIGHT + 20}
                              fontSize="12"
                              fontStyle="italic"
                              fontFamily="serif"
                              fontWeight="700"
                              fill="hsl(var(--ink-primary))"
                            >
                              {m.dynamic}
                            </text>
                          )}
                        </g>
                      );
                    })}

                    {/* Staves inside system */}
                    {staves.map((staff, sIdx) => {
                      const stTop = getSystemStaffTop(sysIdx, sIdx);
                      const isStaffSelected = selection.kind === 'staff' && selection.staffId === staff.id;
                      const clefChar = CLEF_GLYPH[staff.clef] || '𝄞';

                      return (
                        <g key={`sys-${sysIdx}-staff-${staff.id}`}>
                          {/* Staff selection halo */}
                          {isStaffSelected && !previewMode && (
                            <rect
                              x={STAFF_LEFT}
                              y={stTop - 4}
                              width={systemMeasures.length * MEASURE_W}
                              height={STAFF_HEIGHT + 8}
                              rx={3}
                              fill="hsl(var(--brand) / 0.08)"
                              stroke="hsl(var(--brand))"
                              strokeWidth={1}
                            />
                          )}

                          {/* 5 horizontal staff lines */}
                          {Array.from({ length: 5 }).map((_, li) => (
                            <line
                              key={`line-${li}`}
                              x1={STAFF_LEFT}
                              x2={MEASURES_START_X + systemMeasures.length * MEASURE_W}
                              y1={stTop + li * LINE_GAP}
                              y2={stTop + li * LINE_GAP}
                              stroke="hsl(var(--line-control) / 0.65)"
                              strokeWidth={0.95}
                            />
                          ))}

                          {/* Clickable Clef & Staff header zone -> Staff Inspector */}
                          <g
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!previewMode) onSelectEntity?.({ kind: 'staff', staffId: staff.id, staffIndex: staff.index });
                            }}
                            className="cursor-pointer"
                            data-qa={`canvas-staff-${staff.index}`}
                          >
                            <rect
                              x={STAFF_LEFT + 2}
                              y={stTop - 2}
                              width={24}
                              height={STAFF_HEIGHT + 4}
                              rx={3}
                              fill={isStaffSelected && !previewMode ? 'hsl(var(--brand-soft))' : 'transparent'}
                            />
                            <text
                              x={STAFF_LEFT + 5}
                              y={stTop + (staff.clef?.startsWith('bass') ? 27 : 31)}
                              fontSize={staff.clef?.startsWith('bass') ? '21' : '27'}
                              fill="hsl(var(--ink-primary))"
                            >
                              {clefChar}
                            </text>
                            {(staff.clef === 'treble-8va' || staff.clef === 'bass-8vb') && (
                              <text x={STAFF_LEFT + 13} y={stTop + (staff.clef === 'treble-8va' ? -2 : STAFF_HEIGHT + 10)} fontSize="8.5" fontWeight="700" fill="hsl(var(--ink-secondary))">
                                8
                              </text>
                            )}
                          </g>

                          {/* Key signature indicators inside dedicated System Header */}
                          {keyAccidentalsCount !== 0 && Array.from({ length: Math.abs(keyAccidentalsCount) }).map((_, ki) => (
                            <text
                              key={`ks-${ki}`}
                              x={STAFF_LEFT + 26 + ki * 7}
                              y={stTop + (keyAccidentalsCount > 0 ? 10 + ki * 7 : 22 - ki * 7)}
                              fontSize="12"
                              fill="hsl(var(--ink-primary))"
                            >
                              {keyAccidentalsCount > 0 ? '♯' : '♭'}
                            </text>
                          ))}

                          {/* Initial Time Signature inside dedicated System Header (System 1) */}
                          {sysIdx === 0 && (() => {
                            const initMeter = metadata.initialTime || '3/4';
                            const [initNum, initDen] = initMeter.includes('/') ? initMeter.split('/') : [initMeter, ''];
                            const tx = STAFF_LEFT + 34 + Math.abs(keyAccidentalsCount) * 6;
                            return (
                              <g>
                                <text x={tx} y={stTop + 16} fontSize="15" fontWeight="700" fontFamily="serif" fill="hsl(var(--ink-primary))">
                                  {initNum}
                                </text>
                                {initDen && (
                                  <text x={tx} y={stTop + 32} fontSize="15" fontWeight="700" fontFamily="serif" fill="hsl(var(--ink-primary))">
                                    {initDen}
                                  </text>
                                )}
                              </g>
                            );
                          })()}

                          {/* Mid-score Time Signature overrides + Barlines per measure */}
                          {systemMeasures.map((m, colIdx) => {
                            const mEndX = MEASURES_START_X + (colIdx + 1) * MEASURE_W;
                            const mStartX = MEASURES_START_X + colIdx * MEASURE_W;
                            const showMidMeter = Boolean(m.timeSignature && m.index > 0);
                            const meterText = m.timeSignature || '';
                            const [num, den] = meterText.includes('/') ? meterText.split('/') : [meterText, ''];

                            return (
                              <g key={`bar-${m.index}-${staff.id}`}>
                                {showMidMeter && (
                                  <g>
                                    <text
                                      x={mStartX + 6}
                                      y={stTop + 16}
                                      fontSize="14"
                                      fontWeight="700"
                                      fontFamily="serif"
                                      fill="hsl(var(--ink-primary))"
                                    >
                                      {num}
                                    </text>
                                    {den && (
                                      <text
                                        x={mStartX + 6}
                                        y={stTop + 32}
                                        fontSize="14"
                                        fontWeight="700"
                                        fontFamily="serif"
                                        fill="hsl(var(--ink-primary))"
                                      >
                                        {den}
                                      </text>
                                    )}
                                  </g>
                                )}

                                {/* Repeat Start at measure start */}
                                {m.barline === 'repeat-start' && (
                                  <g>
                                    <line x1={mStartX + 2} x2={mStartX + 2} y1={stTop} y2={stTop + STAFF_HEIGHT} stroke="hsl(var(--ink-primary))" strokeWidth={2.4} />
                                    <circle cx={mStartX + 8} cy={stTop + LINE_GAP * 1.5} r={1.6} fill="hsl(var(--ink-primary))" />
                                    <circle cx={mStartX + 8} cy={stTop + LINE_GAP * 2.5} r={1.6} fill="hsl(var(--ink-primary))" />
                                  </g>
                                )}

                                {/* End Barlines */}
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

              {/* Ties and Slurs */}
              {notes.filter((n) => n.type !== 'rest').map((n) => {
                if (!n.tieTo && !n.slurTo) return null;
                const targetId = n.tieTo || n.slurTo;
                const target = notes.find((t) => t.id === targetId);
                if (!target) return null;
                const p1 = getNotePosition(n);
                const p2 = getNotePosition(target);
                if (p1.sysIdx !== p2.sysIdx) return null;
                const midX = (p1.x + p2.x) / 2;
                const curveOffset = n.slurTo ? -17 : -11;
                const midY = Math.min(p1.y, p2.y) + curveOffset;
                return (
                  <path
                    key={`arc-${n.id}`}
                    d={`M ${p1.x} ${p1.y - 5} Q ${midX} ${midY} ${p2.x} ${p2.y - 5}`}
                    fill="none"
                    stroke="hsl(var(--ink-primary))"
                    strokeWidth={n.slurTo ? 1.25 : 1.1}
                  />
                );
              })}

              {/* Horizontal Beam Connectors for grouped consecutive beamed notes */}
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
                const stemUp = n.stem ? n.stem === 'up' : n.step < 5;
                const x1 = p1.x + (stemUp ? 4.3 : -4.3);
                const x2 = p2.x + (stemUp ? 4.3 : -4.3);
                const y1 = p1.y + (stemUp ? -24 : 24);
                const y2 = p2.y + (stemUp ? -24 : 24);
                return (
                  <g key={`beam-${n.id}`}>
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
                const { x, y } = getNotePosition(n);
                const isSel = selectedNoteSet.has(n.id) && !previewMode;
                const isRest = n.type === 'rest';
                const isWhole = n.duration === '1';
                const isHollow = DURATION_HOLLOW.has(n.duration);
                const flagsCount = n.beam ? 0 : DURATION_FLAGS[n.duration] || 0;
                const stemUp = n.stem ? n.stem === 'up' : n.step < 5;
                const voiceColor =
                  isSel
                    ? 'hsl(var(--brand))'
                    : highlightVoices && (n.voice || activeVoice) > 1
                      ? 'hsl(var(--success))'
                      : 'hsl(var(--ink-primary))';

                return (
                  <g
                    key={n.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (previewMode) return;
                      if (activeTool === 'delete') {
                        onDeleteNote?.(n.id);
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
                        x: e.clientX,
                        y: e.clientY,
                      });
                    }}
                    className="cursor-pointer"
                    data-qa={`canvas-element-${n.id}`}
                  >
                    {/* Selection bounding ring */}
                    {isSel && (
                      <rect
                        x={x - 10}
                        y={y - 28}
                        width={20}
                        height={54}
                        rx={4}
                        fill="hsl(var(--brand) / 0.1)"
                        stroke="hsl(var(--brand))"
                        strokeWidth={1.3}
                      />
                    )}

                    {/* Larger invisible hit area */}
                    <rect x={x - 10} y={y - 24} width={20} height={48} fill="transparent" />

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
                      </g>
                    ) : (
                      <g>
                        {/* Arpeggio wavy vertical line */}
                        {n.ornament === 'arpeggio' && (
                          <path
                            d={`M ${x - 10} ${y - 9} Q ${x - 13} ${y - 4}, ${x - 10} ${y} Q ${x - 7} ${y + 4}, ${x - 10} ${y + 9}`}
                            fill="none"
                            stroke={voiceColor}
                            strokeWidth={1.1}
                          />
                        )}

                        {/* Accidental */}
                        {n.accidental && ACCIDENTAL_TEXT[n.accidental] && (
                          <text x={x - 13} y={y + 4} fontSize="13" fill={voiceColor}>
                            {ACCIDENTAL_TEXT[n.accidental]}
                          </text>
                        )}

                        {/* Notehead (grace notes slightly smaller) */}
                        <ellipse
                          cx={x}
                          cy={y}
                          rx={n.grace ? 3.2 : 4.5}
                          ry={n.grace ? 2.3 : 3.2}
                          transform={`rotate(-18 ${x} ${y})`}
                          fill={isHollow ? 'hsl(var(--surface-panel))' : voiceColor}
                          stroke={voiceColor}
                          strokeWidth={isHollow ? 1.5 : 1}
                        />

                        {/* Augmentation dot(s) */}
                        {n.dotted && <circle cx={x + 8} cy={y - 1} r={1.4} fill={voiceColor} />}
                        {n.doubleDotted && (
                          <>
                            <circle cx={x + 8} cy={y - 1} r={1.3} fill={voiceColor} />
                            <circle cx={x + 12} cy={y - 1} r={1.3} fill={voiceColor} />
                          </>
                        )}

                        {/* Stem & flags */}
                        {!isWhole && (
                          <line
                            x1={x + (stemUp ? 4.3 : -4.3)}
                            x2={x + (stemUp ? 4.3 : -4.3)}
                            y1={y}
                            y2={y + (stemUp ? -24 : 24)}
                            stroke={voiceColor}
                            strokeWidth={1.25}
                          />
                        )}
                        {flagsCount > 0 && Array.from({ length: flagsCount }).map((_, fi) => (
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

                        {/* Articulations */}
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

                        {/* Ornaments */}
                        {n.ornament === 'trill' && <text x={x} y={y - 14} textAnchor="middle" fontSize="10" fontWeight="700" fontStyle="italic" fontFamily="serif" fill={voiceColor}>tr</text>}
                        {n.ornament === 'mordent' && <path d={`M ${x - 5} ${y - 12} L ${x - 2} ${y - 15} L ${x + 1} ${y - 12} L ${x + 4} ${y - 15} L ${x + 6} ${y - 12}`} fill="none" stroke={voiceColor} strokeWidth={1.1} />}
                        {n.ornament === 'turn' && <text x={x} y={y - 13} textAnchor="middle" fontSize="11" fill={voiceColor}>∽</text>}

                        {/* Fingering */}
                        {n.finger && n.finger !== '—' && (
                          <text x={x} y={y + (stemUp ? -28 : 34)} textAnchor="middle" fontSize="8.5" fontWeight="600" fill="hsl(var(--ink-tertiary))">
                            {n.finger}
                          </text>
                        )}

                        {/* Lyric */}
                        {n.lyric && (
                          <text x={x} y={y + 42} textAnchor="middle" fontSize="9.5" fontStyle="italic" fill="hsl(var(--ink-secondary))">
                            {n.lyric}
                          </text>
                        )}
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Score Footer Metadata */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line-subtle/50 type-detail text-ink-tertiary">
            <span>{metadata.copyright}</span>
            <span>
              {measures.length} measures · {metadata.initialTime} · {metadata.initialKey}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
