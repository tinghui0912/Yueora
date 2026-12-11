import React from 'react';
import { MousePointer2, Music2, Minus, Trash2, MoreHorizontal } from 'lucide-react';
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
import { Separator } from '@/components/ui/separator';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

/**
 * NoteInputToolbar — High-frequency horizontal notation ribbon directly below
 * the Editor header. Exposes Note & Rest durations (Whole–32nd), Rhythm modifiers,
 * Accidentals, Chord/Grace/Tie/Slur/Beam, and Voice 1–4 selector with full tooltips.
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
  onSelectTool,
  onSelectNoteDuration,
  onSelectRestDuration,
  onToggleRhythm,
  onSelectAccidental,
  onToggleChordMode,
  onToggleGraceMode,
  onCycleBeam,
  onSelectVoice,
}) {
  const activeDurationObj =
    (activeTool === 'rest' ? REST_DURATIONS : NOTE_DURATIONS).find((d) => d.id === activeDuration) ||
    NOTE_DURATIONS[2];

  return (
    <div>
      <Surface
        tone="panel"
        radius="none"
        border="none"
        className="flex min-h-12 shrink-0 items-center gap-2 overflow-x-auto px-3 py-1.5 no-scrollbar sm:px-4"
        data-qa="note-input-toolbar"
      >
      {/* Primary Entry Mode */}
      <div className="flex shrink-0 items-center gap-0.5 rounded-control bg-neutral-muted p-0.5">
        <ToolIconTip
          label="Select & Edit"
          shortcut="Esc"
          active={activeTool === 'select'}
          onClick={() => onSelectTool('select')}
          qa="toolbar-mode-select"
        >
          <MousePointer2 className="h-4 w-4" aria-hidden="true" />
        </ToolIconTip>
        <ToolIconTip
          label="Note Input"
          shortcut="N"
          active={activeTool === 'note'}
          onClick={() => onSelectTool('note')}
          qa="toolbar-mode-note"
        >
          <Music2 className="h-4 w-4" aria-hidden="true" />
        </ToolIconTip>
        <ToolIconTip
          label="Rest Input"
          shortcut="0"
          active={activeTool === 'rest'}
          onClick={() => onSelectTool('rest')}
          qa="toolbar-mode-rest"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </ToolIconTip>
        <ToolIconTip
          label="Delete Element"
          shortcut="Del"
          active={activeTool === 'delete'}
          onClick={() => onSelectTool('delete')}
          qa="toolbar-mode-delete"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </ToolIconTip>
      </div>

      {/* Active Input Duration Badge */}
      <Badge variant="secondary" shape="pill" className="hidden xl:inline-flex shrink-0" data-qa="toolbar-active-duration-label">
        {activeDurationObj.label} ({activeDurationObj.shortcut})
      </Badge>

      <Separator orientation="vertical" className="h-5 shrink-0" />

      {/* 6 Note Durations */}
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

      {/* 6 Rest Durations */}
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

      {/* Rhythm Modifiers (Single Dotted, Double Dotted, Tuplets, Triplets, Quintuplets) */}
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

      {/* 5 Accidentals (Sharp, Flat, Natural, Double Sharp, Double Flat) */}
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

      {/* Additional Note Tools (Chord, Grace Note, Tie, Slur, Beam) */}
      <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Additional note tools">
        {ADDITIONAL_NOTE_TOOLS.map((tool) => {
          const isActive =
            (tool.id === 'chord' && chordMode) ||
            (tool.id === 'grace' && graceMode) ||
            (tool.id === 'tie' && activeTool === 'tie') ||
            (tool.id === 'slur' && activeTool === 'slur') ||
            (tool.id === 'beam' && activeBeam !== 'auto');

          const handleClick = () => {
            if (tool.id === 'chord') onToggleChordMode();
            else if (tool.id === 'grace') onToggleGraceMode();
            else if (tool.id === 'beam') onCycleBeam();
            else onSelectTool(tool.id);
          };

          return (
            <ToolIconTip
              key={tool.id}
              label={tool.id === 'beam' ? `Beam (${activeBeam})` : tool.label}
              shortcut={tool.shortcut}
              active={isActive}
              onClick={handleClick}
              qa={`toolbar-extra-${tool.id}`}
            >
              <NotationGlyph name={tool.glyph} />
            </ToolIconTip>
          );
        })}
      </div>

      <Separator orientation="vertical" className="h-5 shrink-0" />

      {/* Voice 1–4 Selector */}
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
                  data-qa={`toolbar-voice-${v.id}`}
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

      {/* Overflow Summary Menu (Quick discoverability on smaller screens) */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-transparent text-ink-secondary transition-colors hover:bg-neutral-hover hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ml-auto"
            aria-label="More note input tools"
            data-qa="toolbar-overflow-btn"
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Note Input Quick Tools</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => onToggleRhythm('triplet')}>
            <span>Insert Triplets (Ctrl+3)</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onToggleRhythm('quintuplet')}>
            <span>Insert Quintuplets (Ctrl+5)</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onSelectAccidental('double-sharp')}>
            <span>Double Sharp (𝄪)</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onSelectAccidental('double-flat')}>
            <span>Double Flat (𝄫)</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onCycleBeam}>
            <span>Cycle Beam State ({activeBeam})</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      </Surface>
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
