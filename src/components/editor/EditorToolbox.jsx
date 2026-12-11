import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  TOOLBOX_CATEGORIES,
  PIANO_CLEF_TOOLS,
  KEY_SIGNATURE_TOOLS,
  TIME_SIGNATURE_TOOLS,
  MEASURE_ACTION_TOOLS,
  BARLINE_TOOLS,
  REPEAT_TOOLS,
  DYNAMICS_TOOLS,
  TEMPO_TOOLS,
  ARTICULATION_TOOLS,
  ORNAMENT_TOOLS,
  FINGERING_NUMBERS,
  PIANO_TECHNIQUE_TOOLS,
  TEXT_LYRIC_TOOLS,
} from '@/lib/editorConfig';
import { NotationGlyph } from './NotationGlyph';
import { Button } from '@/components/ui/button';

/**
 * EditorToolbox — Seven-category Piano-only notation palette for Yueora
 * Professional Score Editor. Zero category numbering, zero panel count badges,
 * zero multi-instrument controls.
 *
 * @param {Record<string, any>} props
 */
export default function EditorToolbox({
  metadata,
  piano,
  activeToolboxTool = null,
  fingerParenthesized = false,
  onToggleFingerParenthesized,
  onOpenScoreInfo,
  onSelectStaff,
  onApplyClef,
  onSelectKeySignature,
  onSelectTimeSignature,
  onMeasureAction,
  onApplyBarline,
  onApplyRepeat,
  onApplyDynamic,
  onApplyTempo,
  onApplyArticulation,
  onApplyOrnament,
  onApplyFingering,
  onApplyPianoTechnique,
  onApplyTextTool,
}) {
  const [expanded, setExpanded] = useState(() => new Set(['metadata', 'staves-clefs']));
  const [pianoTextTab, setPianoTextTab] = useState('fingering');

  const staves = piano?.staves || [
    { id: 'staff-rh', index: 0, role: 'rh', name: 'Right Hand', clef: 'treble' },
    { id: 'staff-lh', index: 1, role: 'lh', name: 'Left Hand', clef: 'bass' },
  ];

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
        <span className="type-detail text-ink-tertiary">Piano</span>
      </div>

      {TOOLBOX_CATEGORIES.map((cat) => {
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
                {cat.label}
              </span>
              {isOpen ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
              )}
            </button>

            {isOpen && (
              <div className="border-t border-line-subtle px-2.5 py-2.5 space-y-2.5">
                {/* 1. Score & Metadata */}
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

                {/* 2. Piano Staves & Clefs */}
                {cat.id === 'staves-clefs' && (
                  <div className="space-y-2" data-qa="toolbox-piano-staves">
                    {staves.map((staff) => (
                      <div
                        key={staff.id}
                        className="rounded-control border border-line-subtle bg-surface-canvas p-2 space-y-1.5"
                        data-qa={`toolbox-staff-${staff.role}`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectStaff(staff)}
                          className="flex w-full items-center justify-between gap-2 text-left hover:text-brand"
                        >
                          <span className="type-label font-semibold text-ink-primary">{staff.name}</span>
                          <span className="type-caption text-ink-tertiary">{staff.role}</span>
                        </button>
                        <div className="grid grid-cols-2 gap-1">
                          {PIANO_CLEF_TOOLS.map((clef) =>
                            renderTileButton({
                              id: `${staff.id}-${clef.id}`,
                              label: clef.label.replace(' Clef', ''),
                              glyph: clef.glyph,
                              active: staff.clef === clef.id,
                              onClick: () => onApplyClef(clef.id, staff.id),
                              qa: `toolbox-clef-${staff.role}-${clef.id}`,
                            })
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* 3. Key & Time */}
                {cat.id === 'key-time' && (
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
                  </div>
                )}

                {/* 4. Measures & Barlines (+ separated Repeats & Navigation) */}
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
                    <div className="space-y-1 border-t border-line-subtle pt-2">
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
                    <div className="space-y-1 border-t border-line-subtle pt-2">
                      <p className="type-detail text-ink-tertiary">Repeats &amp; Navigation</p>
                      <div className="grid grid-cols-2 gap-1">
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
                    </div>
                  </div>
                )}

                {/* 5. Dynamics & Tempo */}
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
                    <div className="space-y-1.5 border-t border-line-subtle pt-2">
                      <p className="type-detail text-ink-tertiary">Initial Score Tempo</p>
                      {TEMPO_TOOLS.filter((t) => t.isInitial).map((t) =>
                        renderTileButton({
                          id: t.id,
                          label: `♩ = ${metadata.initialTempo} (Edit Initial)`,
                          glyph: t.glyph,
                          active: false,
                          onClick: () => onApplyTempo(t),
                          qa: `toolbox-tempo-${t.id}`,
                        })
                      )}
                      <p className="pt-1 type-detail text-ink-tertiary">Mid-score Tempo Markings</p>
                      <div className="grid grid-cols-2 gap-1">
                        {TEMPO_TOOLS.filter((t) => !t.isInitial).map((t) =>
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

                {/* 6. Articulations & Ornaments */}
                {cat.id === 'articulations-ornaments' && (
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <p className="type-detail text-ink-tertiary">Articulations</p>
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
                    </div>
                    <div className="space-y-1 border-t border-line-subtle pt-2">
                      <p className="type-detail text-ink-tertiary">Ornaments</p>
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
                    </div>
                  </div>
                )}

                {/* 7. Piano Techniques & Text (3 internal subsections) */}
                {cat.id === 'piano-text' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-3 gap-1 rounded-control bg-neutral-muted p-0.5">
                      {[
                        { id: 'fingering', label: 'Fingering' },
                        { id: 'techniques', label: 'Pedal / 8va' },
                        { id: 'text', label: 'Text' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setPianoTextTab(tab.id)}
                          data-qa={`toolbox-piano-tab-${tab.id}`}
                          className={cn(
                            'rounded-control px-1.5 py-1 type-detail font-medium transition-colors',
                            pianoTextTab === tab.id
                              ? 'bg-surface-panel text-ink-primary shadow-control'
                              : 'text-ink-tertiary hover:text-ink-primary'
                          )}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {pianoTextTab === 'fingering' && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-5 gap-1">
                          {FINGERING_NUMBERS.map((num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => onApplyFingering(num)}
                              data-qa={`toolbox-finger-${num}`}
                              className={cn(
                                'flex h-8 items-center justify-center rounded-control border type-body-small font-semibold transition-colors',
                                activeToolboxTool === `finger:${num}`
                                  ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                                  : 'border-line-subtle bg-surface-canvas text-ink-primary hover:bg-neutral-hover'
                              )}
                            >
                              {fingerParenthesized ? `(${num})` : num}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={onToggleFingerParenthesized}
                          aria-pressed={fingerParenthesized}
                          data-qa="toolbox-finger-paren-toggle"
                          className={cn(
                            'flex w-full items-center justify-between rounded-control border px-2.5 py-1.5 type-detail transition-colors',
                            fingerParenthesized
                              ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                              : 'border-line-subtle bg-surface-canvas text-ink-secondary hover:bg-neutral-hover'
                          )}
                        >
                          <span>Parenthesized (n)</span>
                          <span className="font-semibold">{fingerParenthesized ? 'On' : 'Off'}</span>
                        </button>
                        <div className="grid grid-cols-2 gap-1">
                          {TEXT_LYRIC_TOOLS.filter((t) => t.id === 'rh' || t.id === 'lh').map((t) =>
                            renderTileButton({
                              id: t.id,
                              label: t.id === 'rh' ? 'R.H.' : 'L.H.',
                              glyph: t.glyph,
                              active: activeToolboxTool === `txt:${t.id}`,
                              onClick: () => onApplyTextTool(t.id),
                              qa: `toolbox-hand-${t.id}`,
                            })
                          )}
                        </div>
                      </div>
                    )}

                    {pianoTextTab === 'techniques' && (
                      <div className="grid grid-cols-2 gap-1">
                        {PIANO_TECHNIQUE_TOOLS.map((tech) =>
                          renderTileButton({
                            id: tech.id,
                            label: tech.shortLabel,
                            glyph: tech.glyph,
                            active: activeToolboxTool === `tech:${tech.id}`,
                            onClick: () => onApplyPianoTechnique(tech),
                            qa: `toolbox-tech-${tech.id}`,
                          })
                        )}
                      </div>
                    )}

                    {pianoTextTab === 'text' && (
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
