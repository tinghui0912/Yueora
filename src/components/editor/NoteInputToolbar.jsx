import React from 'react';
import {
  MousePointer2,
  Music2,
  Copy,
  ClipboardPaste,
  Trash2,
  Undo2,
  Redo2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  NOTE_DURATIONS,
  RHYTHM_MODIFIERS,
  ACCIDENTALS,
  ADDITIONAL_NOTE_TOOLS,
  VOICE_OPTIONS,
} from '@/lib/editorConfig';
import { NotationGlyph } from './NotationGlyph';
import { Surface } from '@/components/patterns/Surface';
import { Separator } from '@/components/ui/separator';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';

/**
 * NoteInputToolbar — Unified & persistent editing ribbon across Desktop, Tablet, and Mobile.
 * Arrangement: Select | Input | Duration | Rhythm | Accidentals | Additional Note Tools | Voice | Copy | Paste | Delete.
 * Structure, order, and visible controls remain identical between Select and Input modes;
 * inapplicable tools use disabled states rather than hiding or swapping tool palettes.
 * Internal Rest Input (`0` key) and Note Input (`N` key) remain supported without a visible toggle.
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
  connectionMode = null,
  activeVoice = 1,
  activeInputStaff = 0,
  selectionContext = 'none',
  selectedItems = [],
  canUndo = false,
  canRedo = false,
  hasClipboard = false,
  canDeleteSelection = false,
  onSelectMode,
  onSelectDuration,
  onToggleRhythm,
  onSelectAccidental,
  onToggleChordMode,
  onCycleBeam,
  onVoiceAction,
  onUndo,
  onRedo,
  onCopy,
  onPaste,
  onDelete,
}) {
  const isInput = editorMode === 'input';
  const isNoteSelection = selectionContext === 'note';
  const isRestSelection = selectionContext === 'rest';
  const isMixedElementSelection = selectionContext === 'mixed';
  const hasNoteOrRestSel = isNoteSelection || isRestSelection || isMixedElementSelection;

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
  const canToggleChord = isInput && inputType === 'note';
  const canStartConnection = !(isInput && inputType === 'rest') && !(!isInput && (isRestSelection || isMixedElementSelection));
  const canUseVoice = isInput || hasNoteOrRestSel;
  const canCopySelection = hasNoteOrRestSel;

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
    if (toolId === 'tie' || toolId === 'slur') {
      if (!canStartConnection) return;
      onSelectMode?.('select', toolId);
      return;
    }
    if (toolId === 'chord') {
      if (!canToggleChord) return;
      onToggleChordMode();
      return;
    }
    if (!canEditPitchExtras) return;
    if (toolId === 'beam') onCycleBeam();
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

  const renderDurationsGroup = (qaPrefix = 'toolbar') => (
    <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Durations">
      {NOTE_DURATIONS.map((dur) => (
        <ToolIconTip
          key={`${qaPrefix}-dur-${dur.id}`}
          label={dur.label}
          shortcut={dur.shortcut}
          active={canEditDurations && currentDurationValue === dur.id}
          disabled={!canEditDurations}
          onClick={() => onSelectDuration?.(dur.id)}
          qa={`${qaPrefix}-dur-${dur.id}`}
        >
          <NotationGlyph name={dur.glyph} />
        </ToolIconTip>
      ))}
    </div>
  );

  const renderRhythmGroup = (qaPrefix = 'toolbar') => (
    <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Rhythm modifiers">
      {RHYTHM_MODIFIERS.map((r) => {
        const isSelRhythm =
          isInput
            ? activeRhythm === r.id
            : hasNoteOrRestSel &&
              selectedItems.some((n) => (r.id === 'dot1' ? n.dotted : r.id === 'dot2' ? n.doubleDotted : n.tuplet));
        return (
          <ToolIconTip
            key={`${qaPrefix}-rhy-${r.id}`}
            label={r.label}
            shortcut={r.shortcut}
            active={Boolean(isSelRhythm)}
            disabled={!canEditRhythm}
            onClick={() => onToggleRhythm(r.id)}
            qa={`${qaPrefix}-rhythm-${r.id}`}
          >
            <NotationGlyph name={r.glyph} />
          </ToolIconTip>
        );
      })}
    </div>
  );

  const renderAccidentalsGroup = (qaPrefix = 'toolbar') => (
    <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Accidentals">
      {ACCIDENTALS.map((acc) => {
        const isSelAcc = isInput
          ? inputType === 'note' && activeAccidental === acc.id
          : isNoteSelection && selectedItems.some((n) => n.accidental === acc.id);
        return (
          <ToolIconTip
            key={`${qaPrefix}-acc-${acc.id}`}
            label={acc.label}
            shortcut={acc.shortcut}
            active={Boolean(isSelAcc)}
            disabled={!canEditAccidentals}
            onClick={() => onSelectAccidental(acc.id)}
            qa={`${qaPrefix}-acc-${acc.id}`}
          >
            <NotationGlyph name={acc.glyph} />
          </ToolIconTip>
        );
      })}
    </div>
  );

  const renderExtrasGroup = (qaPrefix = 'toolbar') => (
    <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Additional note tools">
      {ADDITIONAL_NOTE_TOOLS.map((tool) => {
        const isConnTool = tool.id === 'tie' || tool.id === 'slur';
        const isChordTool = tool.id === 'chord';
        const isExtraActive = isConnTool
          ? connectionMode === tool.id
          : isChordTool
            ? canToggleChord && chordMode
            : isInput && inputType === 'note'
              ? tool.id === 'beam' && activeBeam !== 'auto'
              : isNoteSelection && tool.id === 'beam' && selectedItems.some((n) => Boolean(n.beam));
        const disabled = isConnTool
          ? !canStartConnection
          : isChordTool
            ? !canToggleChord
            : !canEditPitchExtras;

        return (
          <ToolIconTip
            key={`${qaPrefix}-ex-${tool.id}`}
            label={
              tool.id === 'beam'
                ? `Beam (${activeBeam})`
                : isChordTool
                  ? 'Chord Mode (stack notes on same beat in Input)'
                  : tool.label
            }
            shortcut={tool.shortcut}
            active={Boolean(isExtraActive)}
            disabled={disabled}
            onClick={() => handleExtraToolClick(tool.id)}
            qa={`${qaPrefix}-extra-${tool.id}`}
          >
            <NotationGlyph name={tool.glyph} />
          </ToolIconTip>
        );
      })}
    </div>
  );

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
                  'inline-flex h-7 min-w-7 items-center justify-center rounded-control px-1.5 type-caption transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-40 disabled:pointer-events-none',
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

  const renderClipboardGroup = (qaPrefix = 'toolbar', compact = false) => (
    <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Clipboard and deletion">
      <ToolIconTip
        label="Copy"
        shortcut="Ctrl+C"
        active={false}
        disabled={!canCopySelection}
        onClick={onCopy}
        qa={`${qaPrefix}-copy-btn`}
        compact={compact}
      >
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
      </ToolIconTip>
      <ToolIconTip
        label="Paste"
        shortcut="Ctrl+V"
        active={false}
        disabled={!hasClipboard}
        onClick={onPaste}
        qa={`${qaPrefix}-paste-btn`}
        compact={compact}
      >
        <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
      </ToolIconTip>
      <ToolIconTip
        label="Delete selection"
        shortcut="Del"
        active={false}
        disabled={!canDeleteSelection}
        onClick={onDelete}
        qa={`${qaPrefix}-delete-btn`}
        compact={compact}
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
      </ToolIconTip>
    </div>
  );

  return (
    <div data-qa="note-input-toolbar-shell">
      {/* Desktop Single-Row Unified Ribbon (>=1280px) */}
      <Surface
        tone="panel"
        radius="none"
        border="none"
        className="hidden xl:flex min-h-12 shrink-0 items-center gap-1.5 overflow-x-auto px-3 py-1.5 no-scrollbar 2xl:gap-2 2xl:px-4"
        data-qa="note-input-toolbar"
      >
        {renderPrimaryModes(false)}

        <Separator orientation="vertical" className="h-5 shrink-0" />
        {renderDurationsGroup('toolbar')}

        <Separator orientation="vertical" className="h-5 shrink-0" />
        {renderRhythmGroup('toolbar')}

        <Separator orientation="vertical" className="h-5 shrink-0" />
        {renderAccidentalsGroup('toolbar')}

        <Separator orientation="vertical" className="h-5 shrink-0" />
        {renderExtrasGroup('toolbar')}

        <Separator orientation="vertical" className="h-5 shrink-0" />
        {renderVoiceGroup('toolbar-voice')}

        <Separator orientation="vertical" className="h-5 shrink-0" />
        {renderClipboardGroup('toolbar')}
      </Surface>

      {/* Tablet Two-Row Persistent Unified Toolbar (768px–1279px) */}
      <Surface
        tone="panel"
        radius="none"
        border="none"
        className="hidden md:flex xl:hidden flex-col gap-1.5 px-3 py-2"
        data-qa="note-input-toolbar-tablet"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {renderPrimaryModes(false)}
            <Separator orientation="vertical" className="h-5 shrink-0" />
            {renderDurationsGroup('tablet')}
          </div>
          <div className="flex items-center gap-1.5">
            {renderVoiceGroup('tablet-voice')}
            <Separator orientation="vertical" className="h-5 shrink-0" />
            {renderClipboardGroup('tablet')}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {renderRhythmGroup('tablet')}
          <Separator orientation="vertical" className="h-5 shrink-0" />
          {renderAccidentalsGroup('tablet')}
          <Separator orientation="vertical" className="h-5 shrink-0" />
          {renderExtrasGroup('tablet')}
        </div>
      </Surface>

      {/* Mobile Persistent Two-Row Toolbar (<768px) — identical controls across Select and Input */}
      <Surface
        tone="panel"
        radius="none"
        border="none"
        className="flex md:hidden flex-col gap-1.5 px-2.5 py-2"
        data-qa="note-input-toolbar-mobile"
      >
        {/* Row 1: Fixed Select / Input + Always-visible Copy / Paste / Delete + Undo / Redo */}
        <div className="flex items-center justify-between gap-1">
          {renderPrimaryModes(true)}
          <div className="flex shrink-0 items-center gap-0.5">
            {renderClipboardGroup('mobile', true)}
            <Separator orientation="vertical" className="mx-0.5 h-4 shrink-0" />
            <ToolIconTip
              label="Undo"
              shortcut="Ctrl+Z"
              active={false}
              disabled={!canUndo}
              onClick={onUndo}
              qa="mobile-undo-btn"
              compact
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            </ToolIconTip>
            <ToolIconTip
              label="Redo"
              shortcut="Ctrl+Y"
              active={false}
              disabled={!canRedo}
              onClick={onRedo}
              qa="mobile-redo-btn"
              compact
            >
              <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
            </ToolIconTip>
          </div>
        </div>

        {/* Row 2: Persistent Horizontally Scrollable Notation Tools (Duration | Rhythm | Accidentals | Extras | Voice) */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pt-0.5 no-scrollbar"
          data-qa="mobile-notation-tools-row"
        >
          {renderDurationsGroup('mobile')}
          <Separator orientation="vertical" className="h-5 shrink-0" />
          {renderRhythmGroup('mobile')}
          <Separator orientation="vertical" className="h-5 shrink-0" />
          {renderAccidentalsGroup('mobile')}
          <Separator orientation="vertical" className="h-5 shrink-0" />
          {renderExtrasGroup('mobile')}
          <Separator orientation="vertical" className="h-5 shrink-0" />
          {renderVoiceGroup('mobile-voice')}
        </div>
      </Surface>

      <Separator />
    </div>
  );
}

function ToolIconTip({ label, shortcut, active, disabled = false, onClick, qa, compact = false, children }) {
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
            'inline-flex shrink-0 items-center justify-center rounded-control border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-40 disabled:pointer-events-none',
            compact ? 'h-8 w-7' : 'h-8 w-8',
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
