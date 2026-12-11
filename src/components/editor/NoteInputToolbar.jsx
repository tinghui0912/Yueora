import React, { useState } from 'react';
import {
  MousePointer2,
  Music2,
  Trash2,
  Undo2,
  Redo2,
  Copy,
  SlidersHorizontal,
  Sliders,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  NOTE_DURATIONS,
  REST_DURATIONS,
  RHYTHM_MODIFIERS,
  ACCIDENTALS,
  ADDITIONAL_NOTE_TOOLS,
  VOICE_OPTIONS,
} from '@/lib/editorConfig';
import { NotationGlyph } from './NotationGlyph';
import { Surface } from '@/components/patterns/Surface';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';

/**
 * NoteInputToolbar — Contextual Input & Quick Edit ribbon.
 * Primary modes are strictly `Select` and `Input`. `Note` and `Rest` live inside
 * `Input` as mutually exclusive sub-states. Voice obeys MuseScore contextual
 * semantics: sets `Input Voice` (per RH/LH staff) in Input mode, or executes
 * `Move Selection to Voice` in Select mode when compatible elements are selected.
 *
 * @param {Record<string, any>} props
 */
export default function NoteInputToolbar({
  editorMode = 'select',
  inputType = 'note',
  activeNoteDuration = '4',
  activeRestDuration = '4',
  activeRhythm = null,
  activeAccidental = null,
  activeBeam = 'auto',
  chordMode = false,
  graceMode = false,
  activeVoice = 1,
  activeInputStaff = 0,
  selectionContext = 'none',
  selectedItems = [],
  canUndo = false,
  canRedo = false,
  hasSelection = false,
  canDeleteSelection = false,
  onSelectMode,
  onSelectInputType,
  onSelectNoteDuration,
  onSelectRestDuration,
  onToggleRhythm,
  onSelectAccidental,
  onToggleChordMode,
  onToggleGraceMode,
  onCycleBeam,
  onVoiceAction,
  onUndo,
  onRedo,
  onCopy,
  onDelete,
  onOpenMobileInspector,
  onOpenToolbox,
}) {
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const isInput = editorMode === 'input';
  const isNoteSelection = selectionContext === 'note';
  const isRestSelection = selectionContext === 'rest';
  const isMixedElementSelection = selectionContext === 'mixed';
  const hasNoteOrRestSel = isNoteSelection || isRestSelection || isMixedElementSelection;

  // Determine which Duration list & active value apply without ever cross-converting
  const showRestDurations = isInput ? inputType === 'rest' : isRestSelection;
  const durationTools = showRestDurations ? REST_DURATIONS : NOTE_DURATIONS;

  const selectedDurs = new Set(selectedItems.map((n) => n.duration));
  const selectModeDurValue = selectedDurs.size === 1 ? Array.from(selectedDurs)[0] : null;
  const currentDurationValue = isInput
    ? (inputType === 'rest' ? activeRestDuration : activeNoteDuration)
    : hasNoteOrRestSel
      ? selectModeDurValue
      : null;

  const canEditDurations = isInput || hasNoteOrRestSel;
  const canEditRhythm = isInput || hasNoteOrRestSel;
  const canEditAccidentals = (isInput && inputType === 'note') || (!isInput && isNoteSelection);
  const canEditPitchExtras = (isInput && inputType === 'note') || (!isInput && isNoteSelection);
  const canUseVoice = isInput || hasNoteOrRestSel;

  const selectedVoices = new Set(selectedItems.map((n) => n.voice ?? 1));
  const currentVoiceValue = isInput
    ? activeVoice
    : selectedVoices.size === 1
      ? Array.from(selectedVoices)[0]
      : null;

  const staffHandShort = activeInputStaff === 1 ? 'LH' : 'RH';
  const voiceGroupLabel = isInput
    ? `Input Voice (${staffHandShort})`
    : hasNoteOrRestSel
      ? 'Move Selection to Voice'
      : 'Voice (Select notes/rests)';

  const handleExtraToolClick = (toolId) => {
    if (!canEditPitchExtras && toolId !== 'beam') return;
    if (toolId === 'chord') onToggleChordMode();
    else if (toolId === 'grace') onToggleGraceMode();
    else if (toolId === 'beam') onCycleBeam();
    else onSelectMode?.('select', toolId);
  };

  const renderPrimaryModes = (compact = false) => (
    <div
      className="flex shrink-0 items-center gap-0.5 rounded-control bg-neutral-muted p-0.5"
      role="group"
      aria-label="Primary editing mode"
    >
      <button
        type="button"
        onClick={() => onSelectMode('select')}
        aria-pressed={editorMode === 'select'}
        data-qa={compact ? 'mobile-toolbar-mode-select' : 'toolbar-mode-select'}
        className={cn(
          'inline-flex h-8 items-center gap-1 rounded-control px-2.5 type-detail font-medium transition-colors',
          editorMode === 'select'
            ? 'bg-brand text-brand-foreground shadow-control'
            : 'text-ink-secondary hover:bg-neutral-hover hover:text-ink-primary'
        )}
      >
        <MousePointer2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Select</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectMode('input')}
        aria-pressed={editorMode === 'input'}
        data-qa={compact ? 'mobile-toolbar-mode-input' : 'toolbar-mode-input'}
        className={cn(
          'inline-flex h-8 items-center gap-1 rounded-control px-2.5 type-detail font-medium transition-colors',
          editorMode === 'input'
            ? 'bg-brand text-brand-foreground shadow-control'
            : 'text-ink-secondary hover:bg-neutral-hover hover:text-ink-primary'
        )}
      >
        <Music2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Input</span>
      </button>
    </div>
  );

  const renderInputTypeSegmented = (qaPrefix = 'toolbar-input-type') => {
    if (!isInput) return null;
    return (
      <div
        className="flex shrink-0 items-center gap-0.5 rounded-control border border-line-subtle bg-surface-canvas p-0.5"
        role="group"
        aria-label="Input element type"
        data-qa={qaPrefix}
      >
        {[
          { id: 'note', label: 'Note' },
          { id: 'rest', label: 'Rest' },
        ].map((t) => {
          const active = inputType === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectInputType(t.id)}
              aria-pressed={active}
              data-qa={`${qaPrefix}-${t.id}`}
              className={cn(
                'inline-flex h-7 items-center rounded-control px-2 type-detail font-medium transition-colors',
                active
                  ? 'bg-brand-soft text-brand-soft-foreground'
                  : 'text-ink-secondary hover:bg-neutral-hover hover:text-ink-primary'
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>
    );
  };

  const renderVoiceGroup = (qaPrefix = 'toolbar-voice') => (
    <div
      className="flex shrink-0 items-center gap-0.5 rounded-control border border-line-subtle bg-surface-canvas p-0.5"
      role="group"
      aria-label={voiceGroupLabel}
      data-qa={`${qaPrefix}-group`}
    >
      {VOICE_OPTIONS.map((v) => {
        const selected = currentVoiceValue === v.id;
        return (
          <Tooltip key={v.id}>
            <TooltipTrigger asChild>
              <button
                type="button"
                disabled={!canUseVoice}
                onClick={() => onVoiceAction(v.id)}
                data-qa={`${qaPrefix}-${v.id}`}
                aria-pressed={selected}
                aria-label={isInput ? `Input ${v.label} (${staffHandShort})` : `Move selection to ${v.label}`}
                className={cn(
                  'inline-flex h-7 min-w-7 items-center justify-center rounded-control px-1.5 type-caption transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-40',
                  selected
                    ? 'bg-brand text-brand-foreground'
                    : 'text-ink-secondary hover:bg-neutral-hover hover:text-ink-primary'
                )}
              >
                {v.shortLabel}
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {isInput
                ? `Input Voice (${staffHandShort}): ${v.label} (${v.shortcut})`
                : hasNoteOrRestSel
                  ? `Move Selection to ${v.label} (${v.shortcut})`
                  : 'Select notes or rests to move Voice'}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );

  const handleDurationClick = (durId) => {
    if (!canEditDurations) return;
    if (showRestDurations) onSelectRestDuration(durId);
    else onSelectNoteDuration(durId);
  };

  return (
    <div data-qa="note-input-toolbar-shell">
      {/* Desktop Single-Row Ribbon (>=1280px) */}
      <Surface
        tone="panel"
        radius="none"
        border="none"
        className="hidden xl:flex min-h-12 shrink-0 items-center gap-1.5 overflow-x-auto px-3 py-1.5 no-scrollbar 2xl:gap-2 2xl:px-4"
        data-qa="note-input-toolbar"
      >
        {renderPrimaryModes(false)}
        {renderInputTypeSegmented('toolbar-input-type')}

        <Separator orientation="vertical" className="h-5 shrink-0" />

        {/* Contextual Durations (Note or Rest based on Input sub-state or Select target) */}
        <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label={showRestDurations ? 'Rest durations' : 'Note durations'}>
          {durationTools.map((dur) => (
            <ToolIconTip
              key={`dur-${dur.id}`}
              label={dur.label}
              shortcut={dur.shortcut}
              active={canEditDurations && currentDurationValue === dur.id}
              disabled={!canEditDurations}
              onClick={() => handleDurationClick(dur.id)}
              qa={`toolbar-${showRestDurations ? 'rest' : 'note'}-dur-${dur.id}`}
            >
              <NotationGlyph name={dur.glyph} />
            </ToolIconTip>
          ))}
        </div>

        <Separator orientation="vertical" className="h-5 shrink-0" />

        {/* Rhythm Modifiers */}
        <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Rhythm modifiers">
          {RHYTHM_MODIFIERS.map((r) => {
            const isSelRhythm =
              isInput
                ? activeRhythm === r.id
                : hasNoteOrRestSel && selectedItems.some((n) => (r.id === 'dot1' ? n.dotted : r.id === 'dot2' ? n.doubleDotted : n.tuplet));
            return (
              <ToolIconTip
                key={r.id}
                label={r.label}
                shortcut={r.shortcut}
                active={Boolean(isSelRhythm)}
                disabled={!canEditRhythm}
                onClick={() => onToggleRhythm(r.id)}
                qa={`toolbar-rhythm-${r.id}`}
              >
                <NotationGlyph name={r.glyph} />
              </ToolIconTip>
            );
          })}
        </div>

        <Separator orientation="vertical" className="h-5 shrink-0" />

        {/* Accidentals (Note Input or Selected Note only; disabled for Rests & empty Select) */}
        <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Accidentals">
          {ACCIDENTALS.map((acc) => {
            const isSelAcc = isInput ? activeAccidental === acc.id : isNoteSelection && selectedItems.some((n) => n.accidental === acc.id);
            return (
              <ToolIconTip
                key={acc.id}
                label={acc.label}
                shortcut={acc.shortcut}
                active={Boolean(isSelAcc)}
                disabled={!canEditAccidentals}
                onClick={() => onSelectAccidental(acc.id)}
                qa={`toolbar-acc-${acc.id}`}
              >
                <NotationGlyph name={acc.glyph} />
              </ToolIconTip>
            );
          })}
        </div>

        <Separator orientation="vertical" className="h-5 shrink-0" />

        {/* Additional Note Tools */}
        <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Additional note tools">
          {ADDITIONAL_NOTE_TOOLS.map((tool) => {
            const isExtraActive = isInput && inputType === 'note'
              ? (tool.id === 'chord' && chordMode) || (tool.id === 'grace' && graceMode) || (tool.id === 'beam' && activeBeam !== 'auto')
              : isNoteSelection && (
                (tool.id === 'grace' && selectedItems.some((n) => n.grace)) ||
                (tool.id === 'beam' && selectedItems.some((n) => Boolean(n.beam)))
              );
            const disabled = tool.id === 'beam' ? (!canEditDurations || showRestDurations) : !canEditPitchExtras;

            return (
              <ToolIconTip
                key={tool.id}
                label={tool.id === 'beam' ? `Beam (${activeBeam})` : tool.label}
                shortcut={tool.shortcut}
                active={Boolean(isExtraActive)}
                disabled={disabled}
                onClick={() => handleExtraToolClick(tool.id)}
                qa={`toolbar-extra-${tool.id}`}
              >
                <NotationGlyph name={tool.glyph} />
              </ToolIconTip>
            );
          })}
        </div>

        <Separator orientation="vertical" className="h-5 shrink-0" />

        {/* Contextual MuseScore Voice Selector */}
        {renderVoiceGroup('toolbar-voice')}
      </Surface>

      {/* Tablet Two-Row Structured Toolbar (768px–1279px) */}
      <Surface
        tone="panel"
        radius="none"
        border="none"
        className="hidden md:flex xl:hidden flex-col gap-1.5 px-3 py-2"
        data-qa="note-input-toolbar-tablet"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {renderPrimaryModes(false)}
            {renderInputTypeSegmented('tablet-input-type')}
            <Separator orientation="vertical" className="h-5 shrink-0" />
            <div className="flex items-center gap-0.5">
              {durationTools.map((dur) => (
                <ToolIconTip
                  key={`tb-dur-${dur.id}`}
                  label={dur.label}
                  shortcut={dur.shortcut}
                  active={canEditDurations && currentDurationValue === dur.id}
                  disabled={!canEditDurations}
                  onClick={() => handleDurationClick(dur.id)}
                  qa={`tablet-dur-${dur.id}`}
                >
                  <NotationGlyph name={dur.glyph} />
                </ToolIconTip>
              ))}
            </div>
          </div>
          {renderVoiceGroup('tablet-voice')}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5">
              {RHYTHM_MODIFIERS.slice(0, 3).map((r) => (
                <ToolIconTip
                  key={`tb-rhy-${r.id}`}
                  label={r.label}
                  shortcut={r.shortcut}
                  active={Boolean(isInput && activeRhythm === r.id)}
                  disabled={!canEditRhythm}
                  onClick={() => onToggleRhythm(r.id)}
                  qa={`tablet-rhythm-${r.id}`}
                >
                  <NotationGlyph name={r.glyph} />
                </ToolIconTip>
              ))}
            </div>
            <Separator orientation="vertical" className="h-5 shrink-0" />
            <div className="flex items-center gap-0.5">
              {ACCIDENTALS.slice(0, 3).map((acc) => (
                <ToolIconTip
                  key={`tb-acc-${acc.id}`}
                  label={acc.label}
                  shortcut={acc.shortcut}
                  active={Boolean(isInput && activeAccidental === acc.id)}
                  disabled={!canEditAccidentals}
                  onClick={() => onSelectAccidental(acc.id)}
                  qa={`tablet-acc-${acc.id}`}
                >
                  <NotationGlyph name={acc.glyph} />
                </ToolIconTip>
              ))}
            </div>
            <Separator orientation="vertical" className="h-5 shrink-0" />
            <div className="flex items-center gap-0.5">
              {ADDITIONAL_NOTE_TOOLS.map((tool) => (
                <ToolIconTip
                  key={`tb-ex-${tool.id}`}
                  label={tool.label}
                  shortcut={tool.shortcut}
                  active={false}
                  disabled={!canEditPitchExtras && tool.id !== 'beam'}
                  onClick={() => handleExtraToolClick(tool.id)}
                  qa={`tablet-extra-${tool.id}`}
                >
                  <NotationGlyph name={tool.glyph} />
                </ToolIconTip>
              ))}
            </div>
          </div>
        </div>
      </Surface>

      {/* Mobile Two-Level Contextual Docked Toolbar (<768px) */}
      <Surface
        tone="panel"
        radius="none"
        border="none"
        className="flex md:hidden flex-col gap-1.5 px-2.5 py-2"
        data-qa="note-input-toolbar-mobile"
      >
        {/* Row 1: Fixed Select / Input modes + Undo / Redo (Delete when deletable item selected) */}
        <div className="flex items-center justify-between gap-1.5">
          {renderPrimaryModes(true)}
          <div className="flex shrink-0 items-center gap-1">
            {canDeleteSelection && !isInput && (
              <button
                type="button"
                onClick={onDelete}
                aria-label="Delete selected"
                data-qa="mobile-quick-delete"
                className="inline-flex h-8 w-8 items-center justify-center rounded-control border border-line-subtle bg-surface-canvas text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Undo"
              data-qa="mobile-undo-btn"
              className="inline-flex h-8 w-8 items-center justify-center rounded-control border border-line-subtle bg-surface-canvas text-ink-secondary disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label="Redo"
              data-qa="mobile-redo-btn"
              className="inline-flex h-8 w-8 items-center justify-center rounded-control border border-line-subtle bg-surface-canvas text-ink-secondary disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Row 2 in Input Mode: [Note|Rest] + Durations + Voice + More Bottom Sheet */}
        {isInput && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5 no-scrollbar" data-qa="mobile-contextual-input-row">
            {renderInputTypeSegmented('mobile-input-type')}

            {durationTools.map((dur) => (
              <button
                key={`mob-dur-${dur.id}`}
                type="button"
                onClick={() => handleDurationClick(dur.id)}
                aria-label={dur.label}
                aria-pressed={currentDurationValue === dur.id}
                data-qa={`mobile-${inputType}-dur-${dur.id}`}
                className={cn(
                  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border transition-colors',
                  currentDurationValue === dur.id
                    ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                    : 'border-line-subtle bg-surface-canvas text-ink-secondary'
                )}
              >
                <NotationGlyph name={dur.glyph} />
              </button>
            ))}

            {renderVoiceGroup('mobile-voice')}

            <Button
              intent="secondary"
              size="xs"
              className="shrink-0"
              onClick={() => setMobileMoreOpen(true)}
              data-qa="mobile-more-notation-btn"
            >
              <Sliders className="icon-xs" aria-hidden="true" />
              <span>More</span>
            </Button>
          </div>
        )}

        {/* Row 2 in Select Mode: shown ONLY when an element/selection exists */}
        {!isInput && hasSelection && (
          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5" data-qa="mobile-contextual-selection-row">
            <div className="flex items-center gap-1">
              {hasNoteOrRestSel && (
                <Button intent="secondary" size="xs" onClick={onCopy} data-qa="mobile-ctx-copy">
                  <Copy className="icon-xs" aria-hidden="true" />
                  <span>Copy</span>
                </Button>
              )}
              {canDeleteSelection && (
                <Button intent="danger" size="xs" onClick={onDelete} data-qa="mobile-ctx-delete">
                  <Trash2 className="icon-xs" aria-hidden="true" />
                  <span>Delete</span>
                </Button>
              )}
            </div>
            <Button intent="primary" size="xs" onClick={onOpenMobileInspector} data-qa="mobile-ctx-properties">
              <SlidersHorizontal className="icon-xs" aria-hidden="true" />
              <span>Properties</span>
            </Button>
          </div>
        )}
      </Surface>

      {/* Mobile More Input Modifiers Bottom Sheet */}
      <Sheet open={mobileMoreOpen} onOpenChange={setMobileMoreOpen}>
        <SheetContent side="bottom" className="max-h-[75dvh] overflow-y-auto" data-qa="mobile-more-notation-sheet">
          <SheetHeader className="text-left pb-3">
            <SheetTitle className="type-subsection">
              {inputType === 'rest' ? 'Rest Input Modifiers' : 'Note Input Modifiers'}
            </SheetTitle>
          </SheetHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <p className="type-detail text-ink-tertiary">Rhythm Modifiers</p>
              <div className="flex flex-wrap gap-1.5">
                {RHYTHM_MODIFIERS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onToggleRhythm(r.id)}
                    className={cn(
                      'flex items-center gap-1.5 rounded-control border px-2.5 py-2 type-detail',
                      activeRhythm === r.id
                        ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                        : 'border-line-subtle bg-surface-canvas text-ink-primary'
                    )}
                  >
                    <NotationGlyph name={r.glyph} />
                    <span>{r.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {inputType === 'note' && (
              <>
                <div className="space-y-1.5">
                  <p className="type-detail text-ink-tertiary">Accidentals</p>
                  <div className="flex flex-wrap gap-1.5">
                    {ACCIDENTALS.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => onSelectAccidental(acc.id)}
                        className={cn(
                          'flex items-center gap-1.5 rounded-control border px-2.5 py-2 type-detail',
                          activeAccidental === acc.id
                            ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                            : 'border-line-subtle bg-surface-canvas text-ink-primary'
                        )}
                      >
                        <NotationGlyph name={acc.glyph} />
                        <span>{acc.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="type-detail text-ink-tertiary">Note Tools</p>
                  <div className="grid grid-cols-2 gap-2">
                    {ADDITIONAL_NOTE_TOOLS.map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => {
                          handleExtraToolClick(tool.id);
                          setMobileMoreOpen(false);
                        }}
                        className="flex items-center gap-2 rounded-control border border-line-subtle bg-surface-canvas px-3 py-2 text-left type-body-small text-ink-primary"
                      >
                        <NotationGlyph name={tool.glyph} />
                        <span>{tool.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <Button
              intent="secondary"
              size="sm"
              className="w-full"
              onClick={() => {
                setMobileMoreOpen(false);
                onOpenToolbox?.();
              }}
            >
              Open Piano Toolbox
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <Separator />
    </div>
  );
}

function ToolIconTip({ label, shortcut, active, disabled = false, onClick, qa, children }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          aria-label={label}
          aria-pressed={active}
          data-qa={qa}
          className={cn(
            'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-40 disabled:pointer-events-none',
            active
              ? 'border-brand bg-brand-soft text-brand-soft-foreground'
              : 'border-transparent text-ink-secondary hover:bg-neutral-hover hover:text-ink-primary'
          )}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent>
        {label} {shortcut ? `(${shortcut})` : ''}
      </TooltipContent>
    </Tooltip>
  );
}
