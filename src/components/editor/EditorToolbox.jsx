import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Trash2, Eye, EyeOff, ArrowUp, ArrowDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  TOOLBOX_CATEGORIES,
  CLEF_TOOLS,
  CLEF_APPLY_TARGETS,
  KEY_SIGNATURE_TOOLS,
  TIME_SIGNATURE_TOOLS,
  ACCIDENTALS,
  MEASURE_ACTION_TOOLS,
  BARLINE_TOOLS,
  REPEAT_TOOLS,
  DYNAMICS_TOOLS,
  TEMPO_TOOLS,
  ARTICULATION_TOOLS,
  ORNAMENT_TOOLS,
  TEXT_LYRIC_TOOLS,
} from '@/lib/editorConfig';
import { NotationGlyph } from './NotationGlyph';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

/**
 * EditorToolbox — Left 8-category professional notation toolbox inspired by
 * Steinberg Dorico & MuseScore Studio Palettes, structured cleanly for Yueora.
 */
export default function EditorToolbox({
  metadata,
  parts = [],
  activeStaffIndex = 0,
  activeToolboxTool = null,
  onOpenScoreInfo,
  onOpenInstrumentPicker,
  onRemoveInstrument,
  onAddStaffToPart,
  onRemoveStaffFromPart,
  onToggleStaffVisibility,
  onReorderParts,
  onSelectPart,
  onApplyClef,
  onSelectKeySignature,
  onSelectTimeSignature,
  onSelectAccidental,
  onMeasureAction,
  onApplyBarline,
  onApplyRepeat,
  onApplyDynamic,
  onApplyTempo,
  onApplyArticulation,
  onApplyOrnament,
  onApplyTextTool,
}) {
  const [expanded, setExpanded] = useState(() => new Set(['metadata', 'clefs']));
  const [clefTarget, setClefTarget] = useState('staff');
  const [cat8Tab, setCat8Tab] = useState('articulations');

  const toggleCat = (id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderTileButton = ({ id, label, glyph, active, onClick, qa }) => (
    <button
      key={id}
      type="button"
      onClick={onClick}
      data-qa={qa}
      aria-pressed={active}
      className={cn(
        'flex items-center gap-2 rounded-control border px-2 py-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
        active
          ? 'border-brand bg-brand-soft text-brand-soft-foreground'
          : 'border-line-subtle bg-surface-canvas text-ink-secondary hover:bg-neutral-hover hover:text-ink-primary'
      )}
    >
      <span className={active ? 'text-brand' : 'text-ink-secondary'}>
        <NotationGlyph name={glyph} />
      </span>
      <span className="truncate type-detail font-medium">{label}</span>
    </button>
  );

  return (
    <div className="space-y-1.5" data-qa="editor-toolbox">
      <div className="flex items-center justify-between px-1 pb-1">
        <p className="type-caption text-ink-tertiary">Notation Toolbox</p>
        <Badge variant="outline" shape="pill">8 Panels</Badge>
      </div>

      {TOOLBOX_CATEGORIES.map((cat, idx) => {
        const isOpen = expanded.has(cat.id);
        return (
          <div
            key={cat.id}
            className="rounded-control border border-line-subtle bg-surface-panel"
            data-qa={`toolbox-category-${cat.id}`}
          >
            <button
              type="button"
              onClick={() => toggleCat(cat.id)}
              aria-expanded={isOpen}
              data-qa={`toolbox-toggle-${cat.id}`}
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-neutral-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <span className="truncate type-label font-medium text-ink-primary">
                {idx + 1}. {cat.label}
              </span>
              {isOpen ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
              )}
            </button>

            {isOpen && (
              <div className="border-t border-line-subtle px-2.5 py-2.5 space-y-2.5">
                {/* Category 1: Score & Metadata */}
                {cat.id === 'metadata' && (
                  <div className="space-y-2">
                    <Button
                      intent="secondary"
                      size="xs"
                      className="w-full"
                      onClick={onOpenScoreInfo}
                      data-qa="toolbox-score-info-btn"
                    >
                      Score Information
                    </Button>
                    <div className="space-y-1 type-detail text-ink-secondary">
                      <MetaLine label="Title" value={metadata.title} onClick={onOpenScoreInfo} />
                      <MetaLine label="Subtitle" value={metadata.subtitle || '—'} onClick={onOpenScoreInfo} />
                      <MetaLine label="Composer" value={metadata.composer} onClick={onOpenScoreInfo} />
                      <MetaLine label="Lyricist" value={metadata.lyricist || '—'} onClick={onOpenScoreInfo} />
                      <MetaLine label="Arranger" value={metadata.arranger || '—'} onClick={onOpenScoreInfo} />
                      <MetaLine label="Copyright" value={metadata.copyright || '—'} onClick={onOpenScoreInfo} />
                      <MetaLine label="Initial Tempo" value={`♩ = ${metadata.initialTempo}`} onClick={onOpenScoreInfo} />
                      <MetaLine label="Initial Key" value={metadata.initialKey} onClick={onOpenScoreInfo} />
                      <MetaLine label="Initial Time" value={metadata.initialTime} onClick={onOpenScoreInfo} />
                      <MetaLine label="Page Settings" value={metadata.pageLayout} onClick={onOpenScoreInfo} />
                    </div>
                  </div>
                )}

                {/* Category 2: Instruments & Staves */}
                {cat.id === 'instruments' && (
                  <div className="space-y-2">
                    <Button
                      intent="primary"
                      size="xs"
                      className="w-full"
                      onClick={onOpenInstrumentPicker}
                      data-qa="toolbox-add-instrument-btn"
                    >
                      <Plus className="icon-xs" aria-hidden="true" />
                      <span>Add Instrument</span>
                    </Button>

                    <div className="space-y-1.5">
                      {parts.map((part, pIdx) => (
                        <div
                          key={part.id}
                          className="rounded-control border border-line-subtle bg-surface-canvas p-2 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <button
                              type="button"
                              onClick={() => onSelectPart(part.id)}
                              className="truncate type-label font-semibold text-ink-primary hover:text-brand"
                            >
                              {part.name}
                            </button>
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => onReorderParts(pIdx, -1)}
                                disabled={pIdx === 0}
                                aria-label={`Move ${part.name} up`}
                                className="rounded p-1 text-ink-tertiary hover:bg-neutral-hover disabled:opacity-30"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onReorderParts(pIdx, 1)}
                                disabled={pIdx === parts.length - 1}
                                aria-label={`Move ${part.name} down`}
                                className="rounded p-1 text-ink-tertiary hover:bg-neutral-hover disabled:opacity-30"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveInstrument(part.id)}
                                disabled={parts.length <= 1}
                                aria-label={`Remove ${part.name}`}
                                className="rounded p-1 text-ink-tertiary hover:text-danger disabled:opacity-30"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                          <p className="type-detail text-ink-tertiary">
                            {part.family} · {part.transposition}
                          </p>
                          <div className="space-y-1">
                            {part.staves.map((st, sIdx) => (
                              <div key={st.id} className="flex items-center justify-between type-caption text-ink-secondary">
                                <span>
                                  Staff {sIdx + 1}: {st.clef === 'treble' ? 'Treble Staff' : st.clef === 'bass' ? 'Bass Staff' : `${st.clef} Staff`}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onToggleStaffVisibility(part.id, st.id)}
                                  aria-label={`Toggle visibility for ${st.name}`}
                                  className="rounded p-0.5 text-ink-tertiary hover:text-ink-primary"
                                >
                                  {st.visible !== false ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                                </button>
                              </div>
                            ))}
                          </div>
                          <div className="flex flex-wrap gap-1 pt-1">
                            <button
                              type="button"
                              onClick={() => onAddStaffToPart(part.id, 'treble')}
                              className="rounded border border-line-subtle bg-surface-panel px-1.5 py-0.5 type-detail text-ink-secondary hover:bg-neutral-hover"
                            >
                              + Add Staff
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveStaffFromPart(part.id)}
                              disabled={part.staves.length <= 1}
                              className="rounded border border-line-subtle bg-surface-panel px-1.5 py-0.5 type-detail text-ink-secondary hover:bg-neutral-hover disabled:opacity-40"
                            >
                              Remove Staff
                            </button>
                            <button
                              type="button"
                              onClick={() => onAddStaffToPart(part.id, 'grand')}
                              className="rounded border border-line-subtle bg-surface-panel px-1.5 py-0.5 type-detail text-ink-secondary hover:bg-neutral-hover"
                            >
                              Grand Staff
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Category 3: Clefs */}
                {cat.id === 'clefs' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-1.5">
                      {CLEF_TOOLS.map((clef) =>
                        renderTileButton({
                          id: clef.id,
                          label: clef.label.replace(' Clef', ''),
                          glyph: clef.glyph,
                          active: activeToolboxTool === `clef:${clef.id}`,
                          onClick: () => onApplyClef(clef.id, activeStaffIndex, clefTarget),
                          qa: `toolbox-clef-${clef.id}`,
                        })
                      )}
                    </div>
                    <div className="space-y-1">
                      <p className="type-detail text-ink-tertiary">Apply clef to:</p>
                      <div className="flex flex-wrap gap-1">
                        {CLEF_APPLY_TARGETS.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setClefTarget(t.id)}
                            className={cn(
                              'rounded-control border px-1.5 py-0.5 type-detail transition-colors',
                              clefTarget === t.id
                                ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                                : 'border-line-subtle text-ink-secondary hover:bg-neutral-hover'
                            )}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Category 4: Key & Meter */}
                {cat.id === 'key-meter' && (
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <p className="type-detail text-ink-tertiary">Key Signatures</p>
                      <div className="grid grid-cols-1 gap-1">
                        {KEY_SIGNATURE_TOOLS.map((ks) =>
                          renderTileButton({
                            id: ks.id,
                            label: ks.label,
                            glyph: ks.glyph,
                            active: metadata.initialKey === ks.id || activeToolboxTool === `key:${ks.id}`,
                            onClick: () => onSelectKeySignature(ks.id),
                            qa: `toolbox-key-${ks.id}`,
                          })
                        )}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="type-detail text-ink-tertiary">Time Signatures</p>
                      <div className="grid grid-cols-2 gap-1">
                        {TIME_SIGNATURE_TOOLS.map((ts) =>
                          renderTileButton({
                            id: ts.id,
                            label: ts.label,
                            glyph: ts.glyph,
                            active: metadata.initialTime === ts.id || activeToolboxTool === `time:${ts.id}`,
                            onClick: () => onSelectTimeSignature(ts.id),
                            qa: `toolbox-time-${ts.id}`,
                          })
                        )}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="type-detail text-ink-tertiary">Note Accidentals (Selected Note)</p>
                      <div className="grid grid-cols-2 gap-1">
                        {ACCIDENTALS.map((acc) =>
                          renderTileButton({
                            id: acc.id,
                            label: acc.label,
                            glyph: acc.glyph,
                            active: activeToolboxTool === `acc:${acc.id}`,
                            onClick: () => onSelectAccidental(acc.id),
                            qa: `toolbox-acc-${acc.id}`,
                          })
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Category 5: Measures & Barlines */}
                {cat.id === 'measures' && (
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <p className="type-detail text-ink-tertiary">Measures</p>
                      <div className="grid grid-cols-1 gap-1">
                        {MEASURE_ACTION_TOOLS.map((mAct) =>
                          renderTileButton({
                            id: mAct.id,
                            label: mAct.label,
                            glyph: mAct.glyph,
                            active: activeToolboxTool === `measure:${mAct.id}`,
                            onClick: () => onMeasureAction(mAct.id),
                            qa: `toolbox-measure-${mAct.id}`,
                          })
                        )}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="type-detail text-ink-tertiary">Barlines</p>
                      <div className="grid grid-cols-2 gap-1">
                        {BARLINE_TOOLS.map((bar) =>
                          renderTileButton({
                            id: bar.id,
                            label: bar.label.replace(' Barline', ''),
                            glyph: bar.glyph,
                            active: activeToolboxTool === `bar:${bar.id}`,
                            onClick: () => onApplyBarline(bar.id),
                            qa: `toolbox-bar-${bar.id}`,
                          })
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Category 6: Repeats */}
                {cat.id === 'repeats' && (
                  <div className="grid grid-cols-2 gap-1.5">
                    {REPEAT_TOOLS.map((rep) =>
                      renderTileButton({
                        id: rep.id,
                        label: rep.label,
                        glyph: rep.glyph,
                        active: activeToolboxTool === `repeat:${rep.id}`,
                        onClick: () => onApplyRepeat(rep.id),
                        qa: `toolbox-repeat-${rep.id}`,
                      })
                    )}
                  </div>
                )}

                {/* Category 7: Dynamics & Tempo */}
                {cat.id === 'dynamics-tempo' && (
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <p className="type-detail text-ink-tertiary">Dynamics</p>
                      <div className="grid grid-cols-2 gap-1">
                        {DYNAMICS_TOOLS.map((dyn) =>
                          renderTileButton({
                            id: dyn.id,
                            label: dyn.label,
                            glyph: dyn.glyph,
                            active: activeToolboxTool === `dyn:${dyn.id}`,
                            onClick: () => onApplyDynamic(dyn.id),
                            qa: `toolbox-dyn-${dyn.id}`,
                          })
                        )}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="type-detail text-ink-tertiary">
                        Mid-score Tempo Markings (Initial: ♩ = {metadata.initialTempo})
                      </p>
                      <div className="grid grid-cols-2 gap-1">
                        {TEMPO_TOOLS.map((t) =>
                          renderTileButton({
                            id: t.id,
                            label: t.label,
                            glyph: t.glyph,
                            active: activeToolboxTool === `tempo:${t.id}`,
                            onClick: () => onApplyTempo(t),
                            qa: `toolbox-tempo-${t.id}`,
                          })
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Category 8: Articulations, Ornaments & Text (3 sub-tabs) */}
                {cat.id === 'articulations-text' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-1 rounded-control bg-neutral-muted p-0.5">
                      {[
                        { id: 'articulations', label: 'Artic.' },
                        { id: 'ornaments', label: 'Ornam.' },
                        { id: 'text', label: 'Text' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setCat8Tab(tab.id)}
                          data-qa={`toolbox-cat8-tab-${tab.id}`}
                          className={cn(
                            'rounded-control px-1.5 py-1 type-detail font-medium transition-colors',
                            cat8Tab === tab.id
                              ? 'bg-surface-panel text-ink-primary shadow-control'
                              : 'text-ink-tertiary hover:text-ink-primary'
                          )}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {cat8Tab === 'articulations' && (
                      <div className="grid grid-cols-2 gap-1">
                        {ARTICULATION_TOOLS.map((art) =>
                          renderTileButton({
                            id: art.id,
                            label: art.label,
                            glyph: art.glyph,
                            active: activeToolboxTool === `art:${art.id}`,
                            onClick: () => onApplyArticulation(art.id),
                            qa: `toolbox-art-${art.id}`,
                          })
                        )}
                      </div>
                    )}

                    {cat8Tab === 'ornaments' && (
                      <div className="grid grid-cols-2 gap-1">
                        {ORNAMENT_TOOLS.map((orn) =>
                          renderTileButton({
                            id: orn.id,
                            label: orn.label,
                            glyph: orn.glyph,
                            active: activeToolboxTool === `orn:${orn.id}`,
                            onClick: () => onApplyOrnament(orn.id),
                            qa: `toolbox-orn-${orn.id}`,
                          })
                        )}
                      </div>
                    )}

                    {cat8Tab === 'text' && (
                      <div className="grid grid-cols-2 gap-1">
                        {TEXT_LYRIC_TOOLS.map((txt) =>
                          renderTileButton({
                            id: txt.id,
                            label: txt.label,
                            glyph: txt.glyph,
                            active: activeToolboxTool === `txt:${txt.id}`,
                            onClick: () => onApplyTextTool(txt.id),
                            qa: `toolbox-txt-${txt.id}`,
                          })
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function MetaLine({ label, value, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between gap-2 rounded px-1.5 py-0.5 text-left hover:bg-neutral-hover"
    >
      <span className="shrink-0 text-ink-tertiary">{label}</span>
      <span className="truncate font-medium text-ink-primary">{value}</span>
    </button>
  );
}
