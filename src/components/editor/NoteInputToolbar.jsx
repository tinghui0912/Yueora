import React, { useState } from 'react';
import {
  MousePointer2,
  Music2,
  Minus,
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from '@/components/ui/popover';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';

/**
 * NoteInputToolbar — Responsive multi-tier notation input bar directly below
 * EditorHeader.
 * - Desktop (>=1024px): single horizontal ribbon (Modes, Notes, Rests, Rhythm,
 *   Accidentals, Extras, canonical Voice 1–4 selector).
 * - Tablet (768–1023px): structured two-row compact toolbar.
 * - Mobile (<768px): two-level docked contextual bar (Row 1: fixed 4 modes + Undo/Redo;
 *   Row 2: switches contextually between Note, Rest, or Selection actions + More notation Sheet).
 *
 * @param {Record<string, any>} props
 */
export default function NoteInputToolbar({
  activeTool = 'select',
  activeDuration = '4',
  activeRhythm = null,
  activeAccidental = null,
  activeBeam = 'auto',
  chordMode = false,
  graceMode = false,
  activeVoice = 1,
  hasSelection = false,
  canUndo = false,
  canRedo = false,
  onSelectTool,
  onSelectNoteDuration,
  onSelectRestDuration,
  onToggleRhythm,
  onSelectAccidental,
  onToggleChordMode,
  onToggleGraceMode,
  onCycleBeam,
  onSelectVoice,
  onUndo,
  onRedo,
  onCopy,
  onDelete,
  onOpenMobileInspector,
  onOpenToolbox,
}) {
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const activeDurationObj =
    (activeTool === 'rest' ? REST_DURATIONS : NOTE_DURATIONS).find((d) => d.id === activeDuration) ||
    NOTE_DURATIONS[2];

  const handleExtraToolClick = (toolId) => {
    if (toolId === 'chord') onToggleChordMode();
    else if (toolId === 'grace') onToggleGraceMode();
    else if (toolId === 'beam') onCycleBeam();
    else onSelectTool(toolId);
  };

  const renderModesGroup = (compactLabels = false) => (
    <div className="flex shrink-0 items-center gap-0.5 rounded-control bg-neutral-muted p-0.5">
      {[
        { id: 'select', label: 'Select', short: 'Select', shortcut: 'Esc', icon: MousePointer2 },
        { id: 'note', label: 'Note Input', short: 'Note', shortcut: 'N', icon: Music2 },
        { id: 'rest', label: 'Rest Input', short: 'Rest', shortcut: '0', icon: Minus },
        { id: 'delete', label: 'Delete Element', short: 'Delete', shortcut: 'Del', icon: Trash2 },
      ].map((m) => {
        const Icon = m.icon;
        const active = activeTool === m.id;
        return compactLabels ? (
          <button
            key={m.id}
            type="button"
            onClick={() => onSelectTool(m.id)}
            aria-label={m.label}
            aria-pressed={active}
            data-qa={`mobile-toolbar-mode-${m.id}`}
            className={cn(
              'inline-flex h-8 items-center gap-1 rounded-control px-1.5 sm:px-2 type-detail font-medium transition-colors',
              active
                ? 'bg-brand text-brand-foreground shadow-control'
                : 'text-ink-secondary hover:bg-neutral-hover hover:text-ink-primary'
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{m.short}</span>
          </button>
        ) : (
          <ToolIconTip
            key={m.id}
            label={m.label}
            shortcut={m.shortcut}
            active={active}
            onClick={() => onSelectTool(m.id)}
            qa={`toolbar-mode-${m.id}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </ToolIconTip>
        );
      })}
    </div>
  );

  const renderVoiceSelector = (qaPrefix = 'toolbar-voice') => (
    <div
      className="flex shrink-0 items-center gap-0.5 rounded-control border border-line-subtle bg-surface-canvas p-0.5"
      role="group"
      aria-label="Voice selector"
    >
      {VOICE_OPTIONS.map((v) => {
        const selected = activeVoice === v.id;
        return (
          <Tooltip key={v.id}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onSelectVoice(v.id)}
                data-qa={`${qaPrefix}-${v.id}`}
                aria-pressed={selected}
                className={cn(
                  'inline-flex h-7 min-w-7 items-center justify-center rounded-control px-1.5 type-caption transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                  selected
                    ? 'bg-brand text-brand-foreground'
                    : 'text-ink-secondary hover:bg-neutral-hover hover:text-ink-primary'
                )}
              >
                {v.shortLabel}
              </button>
            </TooltipTrigger>
            <TooltipContent>{v.label} ({v.shortcut})</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );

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
        {renderModesGroup(false)}

        <Badge variant="secondary" shape="pill" className="hidden 2xl:inline-flex shrink-0" data-qa="toolbar-active-duration-label">
          {activeDurationObj.label} ({activeDurationObj.shortcut})
        </Badge>

        <Separator orientation="vertical" className="h-5 shrink-0" />

        <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Note durations">
          {NOTE_DURATIONS.map((dur) => (
            <ToolIconTip
              key={`note-${dur.id}`}
              label={dur.label}
              shortcut={dur.shortcut}
              active={activeTool !== 'rest' && activeDuration === dur.id}
              onClick={() => onSelectNoteDuration(dur.id)}
              qa={`toolbar-note-dur-${dur.id}`}
            >
              <NotationGlyph name={dur.glyph} />
            </ToolIconTip>
          ))}
        </div>

        <Separator orientation="vertical" className="h-5 shrink-0" />

        <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Rests">
          {REST_DURATIONS.map((rest) => (
            <ToolIconTip
              key={`rest-${rest.id}`}
              label={rest.label}
              shortcut={rest.shortcut}
              active={activeTool === 'rest' && activeDuration === rest.id}
              onClick={() => onSelectRestDuration(rest.id)}
              qa={`toolbar-rest-dur-${rest.id}`}
            >
              <NotationGlyph name={rest.glyph} />
            </ToolIconTip>
          ))}
        </div>

        <Separator orientation="vertical" className="h-5 shrink-0" />

        <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Rhythm modifiers">
          {RHYTHM_MODIFIERS.map((r) => (
            <ToolIconTip
              key={r.id}
              label={r.label}
              shortcut={r.shortcut}
              active={activeRhythm === r.id}
              onClick={() => onToggleRhythm(r.id)}
              qa={`toolbar-rhythm-${r.id}`}
            >
              <NotationGlyph name={r.glyph} />
            </ToolIconTip>
          ))}
        </div>

        <Separator orientation="vertical" className="h-5 shrink-0" />

        <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Accidentals">
          {ACCIDENTALS.map((acc) => (
            <ToolIconTip
              key={acc.id}
              label={acc.label}
              shortcut={acc.shortcut}
              active={activeAccidental === acc.id}
              onClick={() => onSelectAccidental(acc.id)}
              qa={`toolbar-acc-${acc.id}`}
            >
              <NotationGlyph name={acc.glyph} />
            </ToolIconTip>
          ))}
        </div>

        <Separator orientation="vertical" className="h-5 shrink-0" />

        <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Additional note tools">
          {ADDITIONAL_NOTE_TOOLS.map((tool) => {
            const isActive =
              (tool.id === 'chord' && chordMode) ||
              (tool.id === 'grace' && graceMode) ||
              (tool.id === 'tie' && activeTool === 'tie') ||
              (tool.id === 'slur' && activeTool === 'slur') ||
              (tool.id === 'beam' && activeBeam !== 'auto');

            return (
              <ToolIconTip
                key={tool.id}
                label={tool.id === 'beam' ? `Beam (${activeBeam})` : tool.label}
                shortcut={tool.shortcut}
                active={isActive}
                onClick={() => handleExtraToolClick(tool.id)}
                qa={`toolbar-extra-${tool.id}`}
              >
                <NotationGlyph name={tool.glyph} />
              </ToolIconTip>
            );
          })}
        </div>

        <Separator orientation="vertical" className="h-5 shrink-0" />

        {renderVoiceSelector('toolbar-voice')}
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
            {renderModesGroup(false)}
            <Separator orientation="vertical" className="h-5 shrink-0" />
            <div className="flex items-center gap-0.5">
              {NOTE_DURATIONS.map((dur) => (
                <ToolIconTip
                  key={`tb-note-${dur.id}`}
                  label={dur.label}
                  shortcut={dur.shortcut}
                  active={activeTool !== 'rest' && activeDuration === dur.id}
                  onClick={() => onSelectNoteDuration(dur.id)}
                  qa={`tablet-note-dur-${dur.id}`}
                >
                  <NotationGlyph name={dur.glyph} />
                </ToolIconTip>
              ))}
            </div>
          </div>
          {renderVoiceSelector('tablet-voice')}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-0.5">
            {REST_DURATIONS.slice(0, 4).map((rest) => (
              <ToolIconTip
                key={`tb-rest-${rest.id}`}
                label={rest.label}
                shortcut={rest.shortcut}
                active={activeTool === 'rest' && activeDuration === rest.id}
                onClick={() => onSelectRestDuration(rest.id)}
                qa={`tablet-rest-dur-${rest.id}`}
              >
                <NotationGlyph name={rest.glyph} />
              </ToolIconTip>
            ))}
          </div>
          <Separator orientation="vertical" className="h-5 shrink-0" />
          <div className="flex items-center gap-0.5">
            {RHYTHM_MODIFIERS.slice(0, 3).map((r) => (
              <ToolIconTip
                key={`tb-rhy-${r.id}`}
                label={r.label}
                shortcut={r.shortcut}
                active={activeRhythm === r.id}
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
                active={activeAccidental === acc.id}
                onClick={() => onSelectAccidental(acc.id)}
                qa={`tablet-acc-${acc.id}`}
              >
                <NotationGlyph name={acc.glyph} />
              </ToolIconTip>
            ))}
          </div>
          <Separator orientation="vertical" className="h-5 shrink-0" />
          <div className="flex items-center gap-0.5">
            {ADDITIONAL_NOTE_TOOLS.map((tool) => {
              const isActive =
                (tool.id === 'chord' && chordMode) ||
                (tool.id === 'grace' && graceMode) ||
                (tool.id === 'tie' && activeTool === 'tie') ||
                (tool.id === 'slur' && activeTool === 'slur') ||
                (tool.id === 'beam' && activeBeam !== 'auto');
              return (
                <ToolIconTip
                  key={`tb-ex-${tool.id}`}
                  label={tool.label}
                  shortcut={tool.shortcut}
                  active={isActive}
                  onClick={() => handleExtraToolClick(tool.id)}
                  qa={`tablet-extra-${tool.id}`}
                >
                  <NotationGlyph name={tool.glyph} />
                </ToolIconTip>
              );
            })}
          </div>
        </div>
      </Surface>

      {/* Mobile Two-Level Contextual Docked Toolbar (<768px) */}
      <Surface
        tone="panel"
        radius="none"
        border="none"
        className="flex md:hidden flex-col gap-1.5 px-2 py-2"
        data-qa="note-input-toolbar-mobile"
      >
        {/* Row 1: Always-fixed 4 primary modes + compact Undo/Redo */}
        <div className="flex items-center justify-between gap-1">
          {renderModesGroup(true)}
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Undo"
              data-qa="mobile-undo-btn"
              className="inline-flex h-7 w-7 items-center justify-center rounded-control border border-line-subtle bg-surface-canvas text-ink-secondary disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label="Redo"
              data-qa="mobile-redo-btn"
              className="inline-flex h-7 w-7 items-center justify-center rounded-control border border-line-subtle bg-surface-canvas text-ink-secondary disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Row 2: Contextual controls per active mode */}
        {activeTool === 'note' && (
          <div className="flex items-center gap-1 overflow-x-auto pt-0.5 no-scrollbar" data-qa="mobile-contextual-note-row">
            {NOTE_DURATIONS.map((dur) => (
              <button
                key={`mob-note-${dur.id}`}
                type="button"
                onClick={() => onSelectNoteDuration(dur.id)}
                aria-label={dur.label}
                aria-pressed={activeDuration === dur.id}
                data-qa={`mobile-note-dur-${dur.id}`}
                className={cn(
                  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border transition-colors',
                  activeDuration === dur.id
                    ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                    : 'border-line-subtle bg-surface-canvas text-ink-secondary'
                )}
              >
                <NotationGlyph name={dur.glyph} />
              </button>
            ))}

            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  data-qa="mobile-rhythm-popover-btn"
                  className={cn(
                    'inline-flex h-8 shrink-0 items-center gap-1 rounded-control border px-2 type-detail font-medium',
                    activeRhythm
                      ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                      : 'border-line-subtle bg-surface-canvas text-ink-secondary'
                  )}
                >
                  Rhythm
                </button>
              </PopoverTrigger>
              <PopoverContent align="center" className="w-auto">
                <div className="flex items-center gap-1">
                  {RHYTHM_MODIFIERS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onToggleRhythm(r.id)}
                      aria-label={r.label}
                      className={cn(
                        'inline-flex h-9 w-9 items-center justify-center rounded-control border',
                        activeRhythm === r.id
                          ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                          : 'border-line-subtle text-ink-secondary'
                      )}
                    >
                      <NotationGlyph name={r.glyph} />
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>

            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  data-qa="mobile-accidental-popover-btn"
                  className={cn(
                    'inline-flex h-8 shrink-0 items-center gap-1 rounded-control border px-2 type-detail font-medium',
                    activeAccidental
                      ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                      : 'border-line-subtle bg-surface-canvas text-ink-secondary'
                  )}
                >
                  ♯/♭
                </button>
              </PopoverTrigger>
              <PopoverContent align="center" className="w-auto">
                <div className="flex items-center gap-1">
                  {ACCIDENTALS.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => onSelectAccidental(acc.id)}
                      aria-label={acc.label}
                      className={cn(
                        'inline-flex h-9 w-9 items-center justify-center rounded-control border',
                        activeAccidental === acc.id
                          ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                          : 'border-line-subtle text-ink-secondary'
                      )}
                    >
                      <NotationGlyph name={acc.glyph} />
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>

            {renderVoiceSelector('mobile-voice')}

            <Button
              intent="secondary"
              size="xs"
              className="shrink-0"
              onClick={() => setMobileMoreOpen(true)}
              data-qa="mobile-more-notation-btn"
            >
              <Sliders className="icon-xs" aria-hidden="true" />
              <span>More notation</span>
            </Button>
          </div>
        )}

        {activeTool === 'rest' && (
          <div className="flex items-center gap-1 overflow-x-auto pt-0.5 no-scrollbar" data-qa="mobile-contextual-rest-row">
            {REST_DURATIONS.map((rest) => (
              <button
                key={`mob-rest-${rest.id}`}
                type="button"
                onClick={() => onSelectRestDuration(rest.id)}
                aria-label={rest.label}
                aria-pressed={activeDuration === rest.id}
                data-qa={`mobile-rest-dur-${rest.id}`}
                className={cn(
                  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border transition-colors',
                  activeDuration === rest.id
                    ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                    : 'border-line-subtle bg-surface-canvas text-ink-secondary'
                )}
              >
                <NotationGlyph name={rest.glyph} />
              </button>
            ))}
            <button
              type="button"
              onClick={() => onToggleRhythm('dot')}
              data-qa="mobile-rest-dot"
              className={cn(
                'inline-flex h-8 shrink-0 items-center rounded-control border px-2 type-detail font-medium',
                activeRhythm === 'dot'
                  ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                  : 'border-line-subtle bg-surface-canvas text-ink-secondary'
              )}
            >
              Dotted
            </button>
            {renderVoiceSelector('mobile-rest-voice')}
          </div>
        )}

        {(activeTool === 'select' || activeTool === 'delete') && hasSelection && (
          <div className="flex items-center justify-between gap-2 pt-0.5" data-qa="mobile-contextual-selection-row">
            <div className="flex items-center gap-1.5">
              <Button intent="secondary" size="xs" onClick={onCopy} data-qa="mobile-ctx-copy">
                <Copy className="icon-xs" aria-hidden="true" />
                <span>Copy</span>
              </Button>
              <Button intent="danger" size="xs" onClick={onDelete} data-qa="mobile-ctx-delete">
                <Trash2 className="icon-xs" aria-hidden="true" />
                <span>Delete</span>
              </Button>
            </div>
            <Button intent="primary" size="xs" onClick={onOpenMobileInspector} data-qa="mobile-ctx-properties">
              <SlidersHorizontal className="icon-xs" aria-hidden="true" />
              <span>Properties</span>
            </Button>
          </div>
        )}
      </Surface>

      {/* Mobile More Notation Bottom Sheet (never a floating/draggable keypad) */}
      <Sheet open={mobileMoreOpen} onOpenChange={setMobileMoreOpen}>
        <SheetContent side="bottom" className="max-h-[70dvh] overflow-y-auto" data-qa="mobile-more-notation-sheet">
          <SheetHeader className="text-left pb-3">
            <SheetTitle className="type-subsection">Additional Note Tools</SheetTitle>
          </SheetHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {ADDITIONAL_NOTE_TOOLS.map((tool) => {
                const isActive =
                  (tool.id === 'chord' && chordMode) ||
                  (tool.id === 'grace' && graceMode) ||
                  (tool.id === 'tie' && activeTool === 'tie') ||
                  (tool.id === 'slur' && activeTool === 'slur') ||
                  (tool.id === 'beam' && activeBeam !== 'auto');
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      handleExtraToolClick(tool.id);
                      setMobileMoreOpen(false);
                    }}
                    className={cn(
                      'flex items-center gap-2 rounded-control border px-3 py-2.5 text-left type-body-small',
                      isActive
                        ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                        : 'border-line-subtle bg-surface-canvas text-ink-primary'
                    )}
                  >
                    <NotationGlyph name={tool.glyph} />
                    <span>{tool.id === 'beam' ? `Beam (${activeBeam})` : tool.label}</span>
                  </button>
                );
              })}
            </div>
            <Button
              intent="secondary"
              size="sm"
              className="w-full"
              onClick={() => {
                setMobileMoreOpen(false);
                onOpenToolbox?.();
              }}
            >
              Open Full Piano Toolbox
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <Separator />
    </div>
  );
}

function ToolIconTip({ label, shortcut, active, onClick, qa, children }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onClick}
          aria-label={label}
          aria-pressed={active}
          data-qa={qa}
          className={cn(
            'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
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
