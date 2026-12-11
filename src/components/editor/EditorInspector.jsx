import React from 'react';
import { Music2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  NoteInspectorPanel,
  RestInspectorPanel,
  MeasureInspectorPanel,
  StaffInspectorPanel,
  PartInspectorPanel,
  ScoreInspectorPanel,
  MultiSelectionInspectorPanel,
} from './InspectorPanels';

/**
 * EditorInspector — Context-aware Right Inspector hosting all 8 selection states:
 * A: No Selection, B: Note, C: Rest, D: Measure, E: Staff, F: Part, G: Score, H: Multi-selection.
 * Also preserves backwards compatibility if called standalone with { note, onChange }.
 */
export default function EditorInspector({
  selection = undefined,
  note = null,
  onChange = undefined,
  notes = [],
  measures = [],
  parts = [],
  metadata = null,
  onSelectEntity = undefined,
  onUpdateNote = undefined,
  onDeleteNote = undefined,
  onChangeMeasure = undefined,
  onMeasureAction = undefined,
  onChangeStaff = undefined,
  onChangePart = undefined,
  onRemovePart = undefined,
  onChangeMetadata = undefined,
  onOpenScoreInfo = undefined,
  onBatchDuration = undefined,
  onBatchVoice = undefined,
  onBatchArticulation = undefined,
  onCopySelected = undefined,
  onDeleteSelected = undefined,
}) {
  // Legacy standalone mode (e.g. direct { note, onChange } usage)
  if (!selection && note && onChange) {
    return (
      <div className="space-y-3">
        <p className="type-caption text-ink-tertiary">Inspector</p>
        {note.type === 'rest' ? (
          <RestInspectorPanel rest={note} onChange={onChange} />
        ) : (
          <NoteInspectorPanel note={note} onChange={onChange} />
        )}
      </div>
    );
  }

  const sel = selection || { kind: 'none', ids: [] };
  const selectedIds = sel.ids || [];
  const selectedItems = notes.filter((n) => selectedIds.includes(n.id));
  const singleNote = selectedItems[0] || note || null;

  const headingByKind = {
    none: 'Inspector',
    note: 'Note Properties',
    rest: 'Rest Properties',
    measure: 'Measure Properties',
    staff: 'Staff Properties',
    part: 'Instrument / Part',
    score: 'Score Properties',
    multi: 'Multi-Selection',
  };

  return (
    <div className="space-y-3" data-qa="editor-context-inspector">
      <div className="flex items-center justify-between gap-2">
        <p className="type-caption text-ink-tertiary">{headingByKind[sel.kind] || 'Inspector'}</p>
        {sel.kind !== 'none' && onSelectEntity && (
          <Button intent="link" size="xs" onClick={() => onSelectEntity({ kind: 'none', ids: [] })}>
            Clear
          </Button>
        )}
      </div>

      {/* State H: Multi-selection */}
      {(sel.kind === 'multi' || selectedItems.length > 1) && (
        <MultiSelectionInspectorPanel
          selectedItems={selectedItems}
          onChangeDuration={onBatchDuration}
          onChangeVoice={onBatchVoice}
          onChangeArticulation={onBatchArticulation}
          onCopy={onCopySelected}
          onDeleteSelected={onDeleteSelected}
        />
      )}

      {/* State B / C: Single Note or Rest */}
      {(sel.kind === 'note' || sel.kind === 'rest') && selectedItems.length <= 1 && singleNote && (
        singleNote.type === 'rest' ? (
          <RestInspectorPanel
            rest={singleNote}
            onChange={onUpdateNote || onChange}
            onDelete={onDeleteNote}
          />
        ) : (
          <NoteInspectorPanel
            note={singleNote}
            onChange={onUpdateNote || onChange}
            onDelete={onDeleteNote}
          />
        )
      )}

      {/* State D: Measure */}
      {sel.kind === 'measure' && measures[sel.measureIndex] && (
        <MeasureInspectorPanel
          measure={measures[sel.measureIndex]}
          onChangeMeasure={onChangeMeasure}
          onMeasureAction={onMeasureAction}
        />
      )}

      {/* State E: Staff */}
      {sel.kind === 'staff' && (() => {
        const ownerPart = parts.find((p) => p.staves.some((s) => s.id === sel.staffId)) || parts[0];
        const staff = ownerPart?.staves.find((s) => s.id === sel.staffId) || ownerPart?.staves[0];
        if (!ownerPart || !staff) return null;
        return (
          <StaffInspectorPanel
            part={ownerPart}
            staff={staff}
            onChangeStaff={onChangeStaff}
          />
        );
      })()}

      {/* State F: Part / Instrument */}
      {sel.kind === 'part' && (() => {
        const part = parts.find((p) => p.id === sel.id) || parts[0];
        if (!part) return null;
        return (
          <PartInspectorPanel
            part={part}
            canRemove={parts.length > 1}
            onChangePart={onChangePart}
            onRemovePart={onRemovePart}
          />
        );
      })()}

      {/* State G: Score */}
      {sel.kind === 'score' && metadata && (
        <ScoreInspectorPanel
          metadata={metadata}
          onChangeMetadata={onChangeMetadata}
          onOpenScoreInfo={onOpenScoreInfo}
        />
      )}

      {/* State A: No Selection */}
      {(sel.kind === 'none' || (!singleNote && (sel.kind === 'note' || sel.kind === 'rest'))) && (
        <div className="space-y-4 py-6 text-center" data-qa="inspector-empty">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-neutral-muted text-ink-tertiary">
            <Music2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="type-body-small font-medium text-ink-primary">No Selection</p>
            <p className="type-detail text-ink-secondary">
              Select a note, measure or staff to edit its properties.
            </p>
          </div>
          {onSelectEntity && (
            <div className="flex flex-wrap justify-center gap-1.5 pt-2">
              <Button intent="secondary" size="xs" onClick={() => onSelectEntity({ kind: 'score', id: 'score-root' })}>
                Score Properties
              </Button>
              {parts[0] && (
                <Button intent="secondary" size="xs" onClick={() => onSelectEntity({ kind: 'part', id: parts[0].id })}>
                  Part: {parts[0].name}
                </Button>
              )}
              {measures[0] && (
                <Button intent="secondary" size="xs" onClick={() => onSelectEntity({ kind: 'measure', measureIndex: 0 })}>
                  Measure 1
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
