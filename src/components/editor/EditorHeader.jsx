import React from 'react';
import {
  Undo2,
  Redo2,
  Search,
  Keyboard,
  Eye,
  Pencil,
  MoreHorizontal,
  PanelLeft,
} from 'lucide-react';
import BackLink from '@/components/patterns/BackLink';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Surface } from '@/components/patterns/Surface';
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
} from '@/components/ui/dropdown-menu';

/**
 * EditorHeader — Document-level header actions only:
 * Back, Score Title (opens Score Properties), History (Undo/Redo),
 * Command Search, Keyboard Shortcuts (single entry per breakpoint), and Preview.
 * Copy / Paste / Delete live in the Top Toolbar.
 *
 * @param {Record<string, any>} props
 */
export default function EditorHeader({
  backTarget = '/library',
  backLabel = 'Back',
  title = 'Untitled Score',
  previewMode = false,
  canUndo = false,
  canRedo = false,
  toolboxOpen = false,
  onOpenScoreInspector,
  onUndo,
  onRedo,
  onOpenCommandPalette,
  onOpenShortcuts,
  onTogglePreview,
  onToggleToolbox,
}) {
  return (
    <div>
      <Surface
        tone="panel"
        radius="none"
        border="none"
        className="flex min-h-14 shrink-0 items-center justify-between gap-2 px-3 py-1.5 sm:px-4"
        data-qa="editor-header"
      >
        {/* Left: Back & Score Title */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <BackLink to={backTarget} label={backLabel} className="shrink-0" />

          <div className="flex min-w-0 items-center gap-1">
            <button
              type="button"
              onClick={onOpenScoreInspector}
              data-qa="editor-header-score-title"
              className="flex min-w-0 items-center gap-1.5 rounded-control px-1.5 py-1 text-left transition-colors hover:bg-neutral-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:px-2"
              title="Open Score Properties in Inspector"
            >
              <span className="truncate type-body-small font-semibold text-ink-primary">
                {title}
              </span>
              <Pencil className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Right: Responsive Toolbox Trigger, History, Command Search, Shortcuts, Preview */}
        <div className="flex shrink-0 items-center gap-1">
          {/* Mobile & Tablet Toolbox Drawer Trigger (<1280px) */}
          <span className="inline-flex xl:hidden">
            <IconButton
              icon={PanelLeft}
              size="sm"
              tone={toolboxOpen ? 'primary' : 'outline'}
              label="Toggle notation toolbox"
              onClick={onToggleToolbox}
              data-qa="editor-mobile-toolbox-trigger"
            />
          </span>

          {/* Undo / Redo on Tablet & Desktop (>=768px; Mobile Undo/Redo lives in Top Toolbar) */}
          <div className="hidden items-center gap-0.5 md:flex">
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton
                  icon={Undo2}
                  size="sm"
                  tone="quiet"
                  label="Undo"
                  onClick={onUndo}
                  disabled={!canUndo}
                  data-qa="editor-undo-btn"
                />
              </TooltipTrigger>
              <TooltipContent>Undo (Ctrl+Z)</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton
                  icon={Redo2}
                  size="sm"
                  tone="quiet"
                  label="Redo"
                  onClick={onRedo}
                  disabled={!canRedo}
                  data-qa="editor-redo-btn"
                />
              </TooltipTrigger>
              <TooltipContent>Redo (Ctrl+Y)</TooltipContent>
            </Tooltip>
          </div>

          <span className="hidden md:inline-flex">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button intent="quiet" size="xs" onClick={onOpenCommandPalette} data-qa="editor-command-search-btn">
                  <Search className="icon-xs" aria-hidden="true" />
                  <span className="hidden xl:inline">Search commands</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Search Commands (Ctrl+K)</TooltipContent>
            </Tooltip>
          </span>

          <span className="hidden md:inline-flex">
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton
                  icon={Keyboard}
                  size="sm"
                  tone="quiet"
                  label="Keyboard shortcuts"
                  onClick={onOpenShortcuts}
                  data-qa="editor-shortcuts-btn"
                />
              </TooltipTrigger>
              <TooltipContent>Keyboard Shortcuts (?)</TooltipContent>
            </Tooltip>
          </span>

          <span className="hidden md:inline-flex">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  intent={previewMode ? 'primary' : 'secondary'}
                  size="xs"
                  onClick={onTogglePreview}
                  data-qa="editor-preview-btn"
                >
                  <Eye className="icon-xs" aria-hidden="true" />
                  <span>{previewMode ? 'Editing' : 'Preview'}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Toggle clean engraving preview</TooltipContent>
            </Tooltip>
          </span>

          {/* Mobile-only Overflow Menu (<768px) — zero duplicate items at Tablet/Desktop */}
          <span className="inline-flex md:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton
                  icon={MoreHorizontal}
                  size="sm"
                  tone="quiet"
                  label="More editor actions"
                  data-qa="editor-mobile-overflow-menu"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onClick={onOpenCommandPalette}>
                  <Search className="icon-xs" aria-hidden="true" />
                  <span>Search Commands</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onOpenShortcuts}>
                  <Keyboard className="icon-xs" aria-hidden="true" />
                  <span>Keyboard Shortcuts</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onTogglePreview}>
                  <Eye className="icon-xs" aria-hidden="true" />
                  <span>{previewMode ? 'Exit Preview' : 'Preview'}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </span>
        </div>
      </Surface>
      <Separator />
    </div>
  );
}
