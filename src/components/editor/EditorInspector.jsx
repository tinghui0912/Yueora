import React from 'react';
import { X, Layers, Music2, Sliders, FileText } from 'lucide-react';
import { IconButton } from '@/components/ui/icon-button';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
  NoteInspectorPanel,
  RestInspectorPanel,
  MeasureInspectorPanel,
  StaffInspectorPanel,
  ScoreInspectorPanel,
  MultiSelectionInspectorPanel,
} from './InspectorPanels';

const EMPTY_SELECTIONS = [
  { kind: 'score', label: 'Score Properties', icon: FileText },
  { kind: 'measure', label: 'Current Measure', icon: Sliders },
  { kind: 'staff-rh', label: 'Right Hand Staff', icon: Layers },
  { kind: 'staff-lh', label: 'Left Hand Staff', icon: Layers },
];

/**
 * Shared Inspector body rendered inside the Desktop collapsible dock and the
 * Tablet/Mobile Sheet drawer. Strictly scoped to Piano Grand Staff entities.
 *
 * @param {Record<string, any>} props
 */
export function InspectorPanelBody({
  selection,
  notes = [],
  measures = [],
  piano,
  metadata,
  onSelectEntity,
  onChangeNote,
  onDeleteNote,
  onChangeMeasure,
  onMeasureAction,
  onChangeStaff,
  onChangeMetadata,
  onBulkUpdateNotes,
  onBulkDeleteNotes,
  onCopySelected,
  onOpenScoreInfo,
}) {
  const selectedIds = selection?.ids || (selection?.id ? [selection.id] : []);
  const selectedNotes = notes.filter((n) => selectedIds.includes(n.id));
  const selectedMeasure =
    selection?.kind === 'measure'
      ? measures.find((m) => m.index === selection.measureIndex)
      : null;

  const staves = piano?.staves || [];
  const selectedStaff =
    selection?.kind === 'staff'
      ? staves.find((s) => s.id === selection.staffId) || staves[selection.staffIndex || 0]
      : null;

  return (
    <div className="space-y-3" data-qa="editor-inspector-body">
      {selection?.kind === 'multi' && selectedNotes.length > 1 && (
        <MultiSelectionInspectorPanel
          selectedItems={selectedNotes}
          onChangeDuration={(dur) => onBulkUpdateNotes(selectedIds, { duration: dur })}
          onChangeVoice={(v) => onBulkUpdateNotes(selectedIds, { voice: v })}
          onChangeArticulation={(art) => onBulkUpdateNotes(selectedIds, { articulation: art })}
          onCopy={onCopySelected}
          onDeleteSelected={() => onBulkDeleteNotes(selectedIds)}
        />
      )}

      {(selection?.kind === 'note' || (selection?.kind === 'multi' && selectedNotes.length === 1)) && selectedNotes[0] && (
        <NoteInspectorPanel
          note={selectedNotes[0]}
          onChange={(updated) => onChangeNote(updated)}
          onDelete={onDeleteNote}
        />
      )}

      {selection?.kind === 'rest' && selectedNotes[0] && (
        <RestInspectorPanel
          rest={selectedNotes[0]}
          onChange={(updated) => onChangeNote(updated)}
          onDelete={onDeleteNote}
        />
      )}

      {selection?.kind === 'measure' && selectedMeasure && (
        <MeasureInspectorPanel
          measure={selectedMeasure}
          onChangeMeasure={onChangeMeasure}
          onMeasureAction={onMeasureAction}
        />
      )}

      {selection?.kind === 'staff' && selectedStaff && (
        <StaffInspectorPanel
          staff={selectedStaff}
          onChangeStaff={onChangeStaff}
        />
      )}

      {selection?.kind === 'score' && (
        <ScoreInspectorPanel
          metadata={metadata}
          onChangeMetadata={onChangeMetadata}
          onOpenScoreInfo={onOpenScoreInfo}
        />
      )}

      {(!selection || selection.kind === 'none') && (
        <div className="space-y-3" data-qa="inspector-empty">
          <div className="rounded-container border border-dashed border-line-subtle bg-surface-canvas p-4 text-center">
            <div className="mx-auto mb-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-surface-panel text-ink-tertiary">
              <Music2 className="h-4 w-4" />
            </div>
            <p className="type-body-small font-medium text-ink-primary">No notation element selected</p>
            <p className="mt-1 type-detail text-ink-tertiary">
              Tap a note, rest, measure bar, clef, or title header on the Piano Grand Staff to edit its properties.
            </p>
          </div>

          <div className="space-y-1.5">
            <p className="type-detail font-medium text-ink-tertiary">Inspect directly</p>
            <div className="grid grid-cols-1 gap-1.5">
              {EMPTY_SELECTIONS.map((q) => {
                const Icon = q.icon;
                return (
                  <button
                    key={q.kind}
                    type="button"
                    onClick={() => {
                      if (q.kind === 'score') onSelectEntity?.({ kind: 'score', id: 'score-root' });
                      else if (q.kind === 'measure') onSelectEntity?.({ kind: 'measure', measureIndex: 0 });
                      else if (q.kind === 'staff-rh' && staves[0]) {
                        onSelectEntity?.({ kind: 'staff', staffId: staves[0].id, staffIndex: 0 });
                      } else if (q.kind === 'staff-lh' && staves[1]) {
                        onSelectEntity?.({ kind: 'staff', staffId: staves[1].id, staffIndex: 1 });
                      }
                    }}
                    className="flex items-center gap-2 rounded-control border border-line-subtle bg-surface-panel px-3 py-2 text-left type-body-small text-ink-secondary transition-colors hover:bg-neutral-hover hover:text-ink-primary"
                  >
                    <Icon className="h-3.5 w-3.5 text-ink-tertiary" />
                    <span>{q.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * EditorInspector — Collapsible right properties dock on Desktop (>=1280px)
 * and controlled Sheet drawer on Tablet/Mobile (<1280px). No always-visible
 * bottom trigger strip on mobile.
 *
 * @param {Record<string, any>} props
 */
export default function EditorInspector({
  open,
  onClose,
  tabletOpen = false,
  onTabletOpenChange,
  selection,
  notes = [],
  measures = [],
  piano,
  metadata,
  onSelectEntity,
  onChangeNote,
  onDeleteNote,
  onChangeMeasure,
  onMeasureAction,
  onChangeStaff,
  onChangeMetadata,
  onBulkUpdateNotes,
  onBulkDeleteNotes,
  onCopySelected,
  onOpenScoreInfo,
}) {
  const headingByKind = {
    note: 'Note Properties',
    rest: 'Rest Properties',
    measure: 'Measure Properties',
    staff: 'Piano Staff & Clef',
    score: 'Score Properties',
    multi: `Selection (${selection?.ids?.length || 0})`,
    none: 'Inspector',
  };
  const title = headingByKind[selection?.kind || 'none'] || 'Inspector';

  const bodyEl = (
    <InspectorPanelBody
      selection={selection}
      notes={notes}
      measures={measures}
      piano={piano}
      metadata={metadata}
      onSelectEntity={onSelectEntity}
      onChangeNote={onChangeNote}
      onDeleteNote={onDeleteNote}
      onChangeMeasure={onChangeMeasure}
      onMeasureAction={onMeasureAction}
      onChangeStaff={onChangeStaff}
      onChangeMetadata={onChangeMetadata}
      onBulkUpdateNotes={onBulkUpdateNotes}
      onBulkDeleteNotes={onBulkDeleteNotes}
      onCopySelected={onCopySelected}
      onOpenScoreInfo={onOpenScoreInfo}
    />
  );

  return (
    <>
      {open && (
        <>
          <Separator orientation="vertical" className="hidden xl:block" />
          <aside
            className="hidden xl:flex w-[300px] shrink-0 flex-col bg-surface-panel"
            data-qa="editor-inspector-desktop"
          >
            <div className="flex items-center justify-between border-b border-line-subtle px-4 py-3">
              <h3 className="type-label font-semibold text-ink-primary">{title}</h3>
              <IconButton icon={X} label="Collapse Inspector" tone="quiet" size="xs" onClick={onClose} />
            </div>
            <div className="flex-1 overflow-y-auto p-3.5">
              {bodyEl}
            </div>
          </aside>
        </>
      )}

      {/* Tablet / Mobile Properties Sheet Drawer (triggered from Header on Tablet or contextual 'Properties' on Mobile) */}
      <Sheet open={tabletOpen} onOpenChange={onTabletOpenChange}>
        <SheetContent side="right" className="w-[320px] sm:w-[360px] overflow-y-auto" data-qa="editor-inspector-drawer">
          <SheetHeader className="border-b border-line-subtle pb-3 text-left">
            <SheetTitle className="type-subsection">{title}</SheetTitle>
          </SheetHeader>
          <div className="pt-4">
            {bodyEl}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
