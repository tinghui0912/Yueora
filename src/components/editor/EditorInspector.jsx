import React from 'react';
import { X, Music2 } from 'lucide-react';
import { IconButton } from '@/components/ui/icon-button';
import { Button } from '@/components/ui/button';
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

/**
 * Shared Inspector body rendered inside the Desktop collapsible dock and the
 * Tablet/Mobile Sheet drawer. Canonical full-property editor for Piano Grand Staff entities.
 *
 * @param {Record<string, any>} props
 */
export function InspectorPanelBody({
  selection,
  notes = [],
  measures = [],
  piano,
  metadata,
  focusTempoSignal = 0,
  onSelectEntity,
  onChangeNote,
  onDeleteNote,
  onConvertNoteToRest,
  onMoveToVoice,
  onChangeMeasure,
  onChangeStaff,
  onChangeMetadata,
  onOpenCustomKey,
  onOpenCustomTime,
  onBulkUpdateNotes,
  onBulkDeleteNotes,
  onCopySelected,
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
          onMoveToVoice={onMoveToVoice}
          onChangeArticulation={(art) => onBulkUpdateNotes(selectedIds, { articulation: art })}
          onCopy={onCopySelected}
          onDeleteSelected={() => onBulkDeleteNotes(selectedIds)}
        />
      )}

      {(selection?.kind === 'note' || (selection?.kind === 'multi' && selectedNotes.length === 1)) && selectedNotes[0] && (
        selectedNotes[0].type === 'rest' ? (
          <RestInspectorPanel
            rest={selectedNotes[0]}
            onChange={(updated) => onChangeNote(updated)}
            onMoveToVoice={onMoveToVoice}
            onDelete={onDeleteNote}
          />
        ) : (
          <NoteInspectorPanel
            note={selectedNotes[0]}
            onChange={(updated) => onChangeNote(updated)}
            onMoveToVoice={onMoveToVoice}
            onConvertToRest={onConvertNoteToRest}
            onDelete={onDeleteNote}
          />
        )
      )}

      {selection?.kind === 'rest' && selectedNotes[0] && (
        <RestInspectorPanel
          rest={selectedNotes[0]}
          onChange={(updated) => onChangeNote(updated)}
          onMoveToVoice={onMoveToVoice}
          onDelete={onDeleteNote}
        />
      )}

      {selection?.kind === 'measure' && selectedMeasure && (
        <MeasureInspectorPanel
          measure={selectedMeasure}
          onChangeMeasure={onChangeMeasure}
          onOpenCustomKey={() => onOpenCustomKey?.('measure')}
          onOpenCustomTime={() => onOpenCustomTime?.('measure')}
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
          focusTempoSignal={focusTempoSignal}
          onChangeMetadata={onChangeMetadata}
          onOpenCustomKey={() => onOpenCustomKey?.('score')}
          onOpenCustomTime={() => onOpenCustomTime?.('score')}
        />
      )}

      {(!selection || selection.kind === 'none') && (
        <div
          className="rounded-container border border-dashed border-line-subtle bg-surface-canvas p-5 text-center space-y-3"
          data-qa="inspector-empty"
        >
          <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-surface-panel text-ink-tertiary">
            <Music2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="type-body-small font-medium text-ink-primary">Select an element to inspect</p>
            <p className="type-detail text-ink-tertiary">
              Click any note, rest, measure, clef, or title on the Piano Grand Staff.
            </p>
          </div>
          <Button
            intent="secondary"
            size="xs"
            className="w-full"
            onClick={() => onSelectEntity?.({ kind: 'score', id: 'score-root' })}
            data-qa="inspector-open-score-btn"
          >
            Open Score Properties
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * EditorInspector — Collapsible right properties dock on Desktop (>=1280px)
 * and controlled Sheet drawer on Tablet/Mobile (<1280px).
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
  focusTempoSignal = 0,
  onSelectEntity,
  onChangeNote,
  onDeleteNote,
  onConvertNoteToRest,
  onMoveToVoice,
  onChangeMeasure,
  onChangeStaff,
  onChangeMetadata,
  onOpenCustomKey,
  onOpenCustomTime,
  onBulkUpdateNotes,
  onBulkDeleteNotes,
  onCopySelected,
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
      focusTempoSignal={focusTempoSignal}
      onSelectEntity={onSelectEntity}
      onChangeNote={onChangeNote}
      onDeleteNote={onDeleteNote}
      onConvertNoteToRest={onConvertNoteToRest}
      onMoveToVoice={onMoveToVoice}
      onChangeMeasure={onChangeMeasure}
      onChangeStaff={onChangeStaff}
      onChangeMetadata={onChangeMetadata}
      onOpenCustomKey={onOpenCustomKey}
      onOpenCustomTime={onOpenCustomTime}
      onBulkUpdateNotes={onBulkUpdateNotes}
      onBulkDeleteNotes={onBulkDeleteNotes}
      onCopySelected={onCopySelected}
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

      {/* Tablet / Mobile Properties Sheet Drawer */}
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
