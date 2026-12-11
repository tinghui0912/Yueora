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
 * EditorToolbox — Seven-category Piano-only Create & Apply palette.
 * Follows One-shot First semantics: buttons execute immediate commands or start
 * a single-use placement (never sticky multi-placement modes or persistent
 * active tool highlights). Category 1 (Score & Metadata) is strictly read-only
 * navigation into Score Properties Inspector.
 *
 * @param {Record<string, any>} props
 */
export default function EditorToolbox({
  metadata,
  piano,
  selectedStaffId = null,
  selectedMeasureNumber = null,
  fingerParenthesized = false,
  onToggleFingerParenthesized,
  onOpenScoreInspector,
  onSelectStaff,
  onApplyClef,
  onApplyKeySignature,
  onOpenCustomKey,
  onOpenMidScoreKeyChange,
  onApplyTimeSignature,
  onOpenCustomTime,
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

  const renderActionTile = ({ id, label, glyph, onClick, qa, active = false }) => (
    <button
      key={id}
      type="button"
      onClick={onClick}
      data-qa={qa}
      aria-pressed={active || undefined}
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
                {/* 1. Score & Metadata (Read-only summary -> navigates to Score Properties Inspector) */}
                {cat.id === 'metadata' && (
                  <div className="space-y-2" data-qa="toolbox-metadata-readonly">
                    <Button
                      intent="secondary"
                      size="xs"
                      className="w-full"
                      onClick={onOpenScoreInspector}
                      data-qa="toolbox-score-info-btn"
                    >
                      Edit Score Properties
                    </Button>
                    <button
                      type="button"
                      onClick={onOpenScoreInspector}
                      className="w-full space-y-1 rounded-control border border-line-subtle bg-surface-canvas p-2 text-left type-detail text-ink-secondary transition-colors hover:bg-neutral-hover"
                      data-qa="toolbox-metadata-summary-card"
                    >
                      <MetaRow label="Title" value={metadata.title} />
                      <MetaRow label="Subtitle" value={metadata.subtitle || '—'} />
                      <MetaRow label="Composer" value={metadata.composer} />
                      <MetaRow label="Lyricist" value={metadata.lyricist || '—'} />
                      <MetaRow label="Arranger" value={metadata.arranger || '—'} />
                      <MetaRow label="Copyright" value={metadata.copyright || '—'} />
                      <MetaRow label="Initial Tempo" value={`♩ = ${metadata.initialTempo}`} />
                      <MetaRow label="Initial Key" value={metadata.initialKey} />
                      <MetaRow label="Initial Time" value={metadata.initialTime} />
                      <MetaRow label="Page Settings" value={metadata.pageLayout} />
                    </button>
                  </div>
                )}

                {/* 2. Piano Staves & Clefs (Select target RH/LH staff + One-shot Clef command) */}
                {cat.id === 'staves-clefs' && (
                  <div className="space-y-2" data-qa="toolbox-piano-staves">
                    <div className="space-y-1">
                      <p className="type-detail text-ink-tertiary">Target Piano Staff</p>
                      <div className="grid grid-cols-2 gap-1">
                        {staves.map((staff) => {
                          const isSelected = selectedStaffId === staff.id;
                          return (
                            <button
                              key={staff.id}
                              type="button"
                              onClick={() => onSelectStaff(staff)}
                              data-qa={`toolbox-staff-${staff.role}`}
                              aria-pressed={isSelected}
                              className={cn(
                                'rounded-control border px-2 py-1.5 text-left transition-colors',
                                isSelected
                                  ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                                  : 'border-line-subtle bg-surface-canvas text-ink-secondary hover:bg-neutral-hover hover:text-ink-primary'
                              )}
                            >
                              <p className="truncate type-detail font-semibold">{staff.name}</p>
                              <p className="type-detail text-ink-tertiary">
                                {staff.clef === 'bass' ? 'Bass' : 'Treble'} clef
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1 border-t border-line-subtle pt-2">
                      <p className="type-detail text-ink-tertiary">
                        {selectedStaffId ? 'Set Clef on Selected Staff' : 'Select RH or LH staff to set clef'}
                      </p>
                      <div className="grid grid-cols-2 gap-1">
                        {PIANO_CLEF_TOOLS.map((clef) =>
                          renderActionTile({
                            id: `apply-clef-${clef.id}`,
                            label: clef.label.replace(' Clef', ''),
                            glyph: clef.glyph,
                            onClick: () => onApplyClef(clef.id, selectedStaffId),
                            qa: `toolbox-clef-${clef.id}`,
                          })
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. Key & Time (Mid-score measure changes; Initial values live in Score Properties) */}
                {cat.id === 'key-time' && (
                  <div className="space-y-2.5">
                    <p className="type-detail text-ink-tertiary">
                      {selectedMeasureNumber
                        ? `Target: Measure ${selectedMeasureNumber} (Initial settings in Score Properties)`
                        : 'Select a measure to apply mid-score key/time changes'}
                    </p>
                    <div className="space-y-1">
                      <p className="type-detail text-ink-tertiary">Key Signatures (0–7♯ / 0–7♭)</p>
                      <div className="grid grid-cols-1 gap-1 max-h-56 overflow-y-auto pr-0.5">
                        {KEY_SIGNATURE_TOOLS.map((ks) =>
                          renderActionTile({
                            id: ks.id,
                            label: ks.label,
                            glyph: ks.glyph,
                            onClick: () => {
                              if (ks.id === 'custom-key') onOpenCustomKey();
                              else if (ks.id === 'change-key') onOpenMidScoreKeyChange();
                              else onApplyKeySignature(ks.id);
                            },
                            qa: `toolbox-key-${ks.id}`,
                          })
                        )}
                      </div>
                    </div>
                    <div className="space-y-1 border-t border-line-subtle pt-2">
                      <p className="type-detail text-ink-tertiary">Time Signatures</p>
                      <div className="grid grid-cols-2 gap-1">
                        {TIME_SIGNATURE_TOOLS.map((ts) =>
                          renderActionTile({
                            id: ts.id,
                            label: ts.label,
                            glyph: ts.glyph,
                            onClick: () => {
                              if (ts.id === 'custom-time') onOpenCustomTime();
                              else onApplyTimeSignature(ts.id);
                            },
                            qa: `toolbox-time-${ts.id}`,
                          })
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. Measures & Barlines (+ Repeats & Navigation — all require selected Measure) */}
                {cat.id === 'measures' && (
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <p className="type-detail text-ink-tertiary">Measure Commands</p>
                      <div className="grid grid-cols-1 gap-1">
                        {MEASURE_ACTION_TOOLS.map((mAct) =>
                          renderActionTile({
                            id: mAct.id,
                            label: mAct.label,
                            glyph: mAct.glyph,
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
                          renderActionTile({
                            id: bar.id,
                            label: bar.label.replace(' Barline', ''),
                            glyph: bar.glyph,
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
                          renderActionTile({
                            id: rep.id,
                            label: rep.label,
                            glyph: rep.glyph,
                            onClick: () => onApplyRepeat(rep.id),
                            qa: `toolbox-repeat-${rep.id}`,
                          })
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* 5. Dynamics & Tempo (Dynamics require measure; Tempo applies to measure or starts One-shot Placement) */}
                {cat.id === 'dynamics-tempo' && (
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <p className="type-detail text-ink-tertiary">Dynamics (Selected Measure)</p>
                      <div className="grid grid-cols-2 gap-1">
                        {DYNAMICS_TOOLS.map((dyn) =>
                          renderActionTile({
                            id: dyn.id,
                            label: dyn.label,
                            glyph: dyn.glyph,
                            onClick: () => onApplyDynamic(dyn.id),
                            qa: `toolbox-dyn-${dyn.id}`,
                          })
                        )}
                      </div>
                    </div>
                    <div className="space-y-1.5 border-t border-line-subtle pt-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="type-detail text-ink-tertiary">Mid-score Tempo</p>
                        <button
                          type="button"
                          onClick={onOpenScoreInspector}
                          className="rounded px-1.5 py-0.5 type-detail text-brand transition-colors hover:bg-neutral-hover"
                          data-qa="toolbox-initial-tempo-link"
                        >
                          Initial BPM (♩={metadata.initialTempo})
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {TEMPO_TOOLS.map((t) =>
                          renderActionTile({
                            id: t.id,
                            label: t.label,
                            glyph: t.glyph,
                            onClick: () => onApplyTempo(t),
                            qa: `toolbox-tempo-${t.id}`,
                          })
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* 6. Articulations & Ornaments (Strict Note-only batch One-shot) */}
                {cat.id === 'articulations-ornaments' && (
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <p className="type-detail text-ink-tertiary">Articulations (Notes)</p>
                      <div className="grid grid-cols-2 gap-1">
                        {ARTICULATION_TOOLS.map((art) =>
                          renderActionTile({
                            id: art.id,
                            label: art.label,
                            glyph: art.glyph,
                            onClick: () => onApplyArticulation(art.id),
                            qa: `toolbox-art-${art.id}`,
                          })
                        )}
                      </div>
                    </div>
                    <div className="space-y-1 border-t border-line-subtle pt-2">
                      <p className="type-detail text-ink-tertiary">Ornaments (Notes)</p>
                      <div className="grid grid-cols-2 gap-1">
                        {ORNAMENT_TOOLS.map((orn) =>
                          renderActionTile({
                            id: orn.id,
                            label: orn.label,
                            glyph: orn.glyph,
                            onClick: () => onApplyOrnament(orn.id),
                            qa: `toolbox-orn-${orn.id}`,
                          })
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* 7. Piano Techniques & Text (3 internal tabs) */}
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
                              className="flex h-8 items-center justify-center rounded-control border border-line-subtle bg-surface-canvas type-body-small font-semibold text-ink-primary transition-colors hover:bg-neutral-hover"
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
                      </div>
                    )}

                    {pianoTextTab === 'techniques' && (
                      <div className="grid grid-cols-2 gap-1">
                        {PIANO_TECHNIQUE_TOOLS.map((tech) =>
                          renderActionTile({
                            id: tech.id,
                            label: tech.shortLabel,
                            glyph: tech.glyph,
                            onClick: () => onApplyPianoTechnique(tech),
                            qa: `toolbox-tech-${tech.id}`,
                          })
                        )}
                      </div>
                    )}

                    {pianoTextTab === 'text' && (
                      <div className="grid grid-cols-2 gap-1">
                        {TEXT_LYRIC_TOOLS.map((txt) =>
                          renderActionTile({
                            id: txt.id,
                            label: txt.label,
                            glyph: txt.glyph,
                            onClick: () => onApplyTextTool(txt),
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

function MetaRow({ label, value }) {
  return (
    <div className="flex w-full items-center justify-between gap-2 px-1 py-0.5">
      <span className="shrink-0 text-ink-tertiary">{label}</span>
      <span className="truncate font-medium text-ink-primary">{value}</span>
    </div>
  );
}
