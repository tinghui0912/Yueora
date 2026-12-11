import React from 'react';
import {
  Undo2,
  Redo2,
  Copy,
  Clipboard,
  Trash2,
  Search,
  Keyboard,
  Eye,
  Pencil,
  Download,
  Share2,
  MoreHorizontal,
  SlidersHorizontal,
  PanelLeft,
  PanelRight,
  RotateCcw,
} from 'lucide-react';
import BackLink from '@/components/patterns/BackLink';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Badge } from '@/components/ui/badge';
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
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

const STATUS_BADGES = {
  preview: { label: 'Prototype Preview', variant: 'secondary' },
  editing: { label: 'Editing', variant: 'outline' },
  unsaved: { label: 'Unsaved Preview Changes', variant: 'default' },
};

/**
 * EditorHeader — Primary top bar for Yueora Professional Score Editor.
 * - Mobile (<768px): Back, truncated Title, single Tools trigger, More menu.
 * - Tablet (768–1279px): Adds Undo/Redo/Clipboard/Share + Tools & Inspector drawer toggles.
 * - Desktop (>=1280px): Full editing actions + collapsible right Inspector toggle.
 *
 * @param {Record<string, any>} props
 */
export default function EditorHeader({
  backTarget = '/library',
  backLabel = 'Back',
  title = 'Untitled Score',
  modeLabel = 'Selection',
  prototypeStatus = 'preview',
  previewMode = false,
  canUndo = false,
  canRedo = false,
  hasSelection = false,
  hasClipboard = false,
  canShare = true,
  toolboxOpen = false,
  inspectorOpen = false,
  desktopInspectorOpen = true,
  onOpenScoreInfo,
  onUndo,
  onRedo,
  onCopy,
  onPaste,
  onDelete,
  onOpenCommandPalette,
  onOpenShortcuts,
  onTogglePreview,
  onOpenExport,
  onOpenShare,
  onToggleToolbox,
  onToggleInspector,
  onToggleDesktopInspector,
  onToggleMargins,
  onResetPrototype,
}) {
  const statusMeta = STATUS_BADGES[prototypeStatus] || STATUS_BADGES.preview;

  return (
    <div>
      <Surface
        tone="panel"
        radius="none"
        border="none"
        className="flex min-h-14 shrink-0 items-center justify-between gap-2 px-3 py-1.5 sm:px-4"
        data-qa="editor-header"
      >
        {/* Left: Back, Score Title + Edit Info, Mode & Prototype Status */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <BackLink to={backTarget} label={backLabel} className="shrink-0" />

          <div className="flex min-w-0 items-center gap-1">
            <button
              type="button"
              onClick={onOpenScoreInfo}
              data-qa="editor-header-score-title"
              className="flex min-w-0 items-center gap-1.5 rounded-control px-1.5 py-1 text-left transition-colors hover:bg-neutral-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:px-2"
              title="Edit Score Information"
            >
              <span className="truncate type-body-small font-semibold text-ink-primary">
                {title}
              </span>
              <Pencil className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
            </button>
          </div>

          <Badge variant="outline" shape="pill" className="hidden lg:inline-flex shrink-0" data-qa="editor-mode-badge">
            {modeLabel}
          </Badge>

          <Badge variant={statusMeta.variant} shape="pill" className="hidden md:inline-flex shrink-0" data-qa="editor-status-badge">
            {statusMeta.label}
          </Badge>
        </div>

        {/* Right: Responsive Tools, History, Clipboard, Search, Shortcuts, Preview, Export, Share, More */}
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

          {/* Tablet Inspector Drawer Trigger (768–1279px only; Mobile opens via contextual Properties) */}
          <span className="hidden md:inline-flex xl:hidden">
            <IconButton
              icon={PanelRight}
              size="sm"
              tone={inspectorOpen ? 'primary' : 'outline'}
              label="Toggle properties inspector"
              onClick={onToggleInspector}
              data-qa="editor-tablet-inspector-trigger"
            />
          </span>

          <div className="hidden items-center gap-0.5 md:flex">
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton icon={Undo2} size="sm" tone="quiet" label="Undo" onClick={onUndo} disabled={!canUndo} data-qa="editor-undo-btn" />
              </TooltipTrigger>
              <TooltipContent>Undo (Ctrl+Z)</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton icon={Redo2} size="sm" tone="quiet" label="Redo" onClick={onRedo} disabled={!canRedo} data-qa="editor-redo-btn" />
              </TooltipTrigger>
              <TooltipContent>Redo (Ctrl+Y)</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton icon={Copy} size="sm" tone="quiet" label="Copy" onClick={onCopy} disabled={!hasSelection} data-qa="editor-copy-btn" />
              </TooltipTrigger>
              <TooltipContent>Copy (Ctrl+C)</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton icon={Clipboard} size="sm" tone="quiet" label="Paste" onClick={onPaste} disabled={!hasClipboard} data-qa="editor-paste-btn" />
              </TooltipTrigger>
              <TooltipContent>Paste (Ctrl+V)</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton icon={Trash2} size="sm" tone="quiet" label="Delete selected" onClick={onDelete} disabled={!hasSelection} data-qa="editor-delete-btn" />
              </TooltipTrigger>
              <TooltipContent>Delete (Del)</TooltipContent>
            </Tooltip>
          </div>

          <span className="hidden sm:inline-flex">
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

          <span className="hidden lg:inline-flex">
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

          <span className="hidden lg:inline-flex">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  intent="secondary"
                  size="xs"
                  onClick={onOpenExport}
                  data-qa="editor-export-btn"
                >
                  <Download className="icon-xs" aria-hidden="true" />
                  <span>Export</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Export formats (Prototype Preview)</TooltipContent>
            </Tooltip>
          </span>

          {canShare && (
            <span className="hidden md:inline-flex">
              <Button
                intent="secondary"
                size="xs"
                onClick={onOpenShare}
                data-qa="editor-share-btn"
              >
                <Share2 className="icon-xs" aria-hidden="true" />
                <span>Share</span>
              </Button>
            </span>
          )}

          {/* Desktop Collapsible Right Inspector Toggle (>=1280px) */}
          <span className="hidden xl:inline-flex">
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton
                  icon={PanelRight}
                  size="sm"
                  tone={desktopInspectorOpen ? 'primary' : 'outline'}
                  label={desktopInspectorOpen ? 'Collapse properties inspector' : 'Expand properties inspector'}
                  onClick={onToggleDesktopInspector}
                  data-qa="editor-desktop-inspector-toggle"
                />
              </TooltipTrigger>
              <TooltipContent>Toggle Inspector Dock</TooltipContent>
            </Tooltip>
          </span>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton icon={MoreHorizontal} size="sm" tone="quiet" label="More editor actions" data-qa="editor-more-menu" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onClick={onOpenScoreInfo}>
                <Pencil className="icon-xs" aria-hidden="true" />
                <span>Score Information</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onOpenCommandPalette} className="sm:hidden">
                <Search className="icon-xs" aria-hidden="true" />
                <span>Search Commands</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onToggleInspector} className="md:hidden">
                <PanelRight className="icon-xs" aria-hidden="true" />
                <span>Open Properties Inspector</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onTogglePreview} className="md:hidden">
                <Eye className="icon-xs" aria-hidden="true" />
                <span>{previewMode ? 'Exit Preview' : 'Engraving Preview'}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onToggleMargins}>
                <SlidersHorizontal className="icon-xs" aria-hidden="true" />
                <span>Show / Hide Page Margins</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onOpenShortcuts}>
                <Keyboard className="icon-xs" aria-hidden="true" />
                <span>Keyboard Shortcuts</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onOpenExport}>
                <Download className="icon-xs" aria-hidden="true" />
                <span>Export (Prototype Preview)</span>
              </DropdownMenuItem>
              {canShare && (
                <DropdownMenuItem onClick={onOpenShare} className="md:hidden">
                  <Share2 className="icon-xs" aria-hidden="true" />
                  <span>Share score</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onResetPrototype}>
                <RotateCcw className="icon-xs" aria-hidden="true" />
                <span>Reset prototype state</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </Surface>
      <Separator />
    </div>
  );
}
