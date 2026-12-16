import React, { useEffect, useRef, useState } from 'react';
import {
  Undo2,
  Redo2,
  Search,
  Keyboard,
  Eye,
  Pencil,
  MoreHorizontal,
  PanelLeft,
  Save,
  Loader2,
  Check,
} from 'lucide-react';
import BackLink from '@/components/patterns/BackLink';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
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
import { SCORE_FILE_NAME_MAX_LENGTH } from '@/lib/scoreFileName';

/**
 * Icon-only header action with a Radix tooltip. All six header actions share one size (md: 36px / 18px icon).
 * Passes explicit props to <IconButton> so appearance & className remain statically verifiable.
 * @param {Record<string, any>} props
 */
function HeaderIconAction({
  icon,
  tone = 'quiet',
  tooltip,
  label,
  active = false,
  loading = false,
  disabled = false,
  onClick,
  ariaPressed,
  dataQa,
  dataSaveStatus,
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <IconButton
          icon={icon}
          size="md"
          tone={tone}
          label={label || tooltip}
          active={active}
          loading={loading}
          disabled={disabled}
          onClick={onClick}
          aria-pressed={ariaPressed}
          data-qa={dataQa}
          data-save-status={dataSaveStatus}
        />
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}

/**
 * EditorHeader — Document identity + document-level actions.
 *
 * Left:  Back | File Name + Pencil (inline rename; never opens the Inspector, never touches metadata.title)
 * Right: [Undo] [Redo] [Save] | [Search] [Keyboard] | [Preview]  — six icon-only buttons, no text labels.
 * Mobile (<768px): Save stays visible (Undo/Redo live in the mobile editing toolbar);
 *                  Search / Keyboard Shortcuts / Preview move into the overflow menu.
 *
 * @param {Record<string, any>} props
 */
export default function EditorHeader({
  backTarget = '/library',
  backLabel = 'Back',
  fileName = 'Untitled Score',
  previewMode = false,
  canUndo = false,
  canRedo = false,
  isDirty = false,
  saveStatus = 'idle', // 'idle' | 'saving' | 'saved' | 'error'
  toolboxOpen = false,
  onRenameFile,
  onUndo,
  onRedo,
  onOpenCommandPalette,
  onOpenShortcuts,
  onTogglePreview,
  onSave,
  onToggleToolbox,
}) {
  const isSaving = saveStatus === 'saving';
  const isSavedClean = saveStatus === 'saved' && !isDirty;
  const saveLabel = isSaving ? 'Saving...' : isSavedClean ? 'Saved' : saveStatus === 'error' ? 'Save (retry)' : 'Save';
  const saveTooltip = isSaving
    ? 'Saving...'
    : isSavedClean
      ? 'Saved'
      : saveStatus === 'error'
        ? 'Save failed — retry (Ctrl+S)'
        : isDirty
          ? 'Save (Ctrl+S)'
          : 'Save — no unsaved changes';
  const saveDisabled = isSaving || (!isDirty && saveStatus !== 'error');
  const SaveIcon = isSaving ? Loader2 : isSavedClean ? Check : Save;
  const previewLabel = previewMode ? 'Exit Preview' : 'Preview';

  // Inline rename state
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftName, setDraftName] = useState(fileName);
  const inputRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  const finishingRef = useRef(false);

  useEffect(() => {
    if (isRenaming && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isRenaming]);

  const startRename = () => {
    setDraftName(fileName);
    finishingRef.current = false;
    setIsRenaming(true);
  };

  const cancelRename = () => {
    finishingRef.current = true;
    setDraftName(fileName);
    setIsRenaming(false);
  };

  const commitRename = ({ fromBlur = false } = {}) => {
    if (finishingRef.current) return;
    const trimmed = draftName.trim();
    if (fromBlur && (!trimmed || trimmed === fileName)) {
      cancelRename();
      return;
    }
    const ok = onRenameFile ? onRenameFile(draftName) !== false : true;
    if (ok) {
      finishingRef.current = true;
      setIsRenaming(false);
    } else if (fromBlur) {
      cancelRename();
    }
  };

  return (
    <div>
      <Surface
        tone="panel"
        radius="none"
        border="none"
        className="flex min-h-14 shrink-0 items-center justify-between gap-2 px-3 py-1.5 sm:px-4"
        data-qa="editor-header"
      >
        {/* Left: Back & File Name */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <BackLink to={backTarget} label={backLabel} className="shrink-0" data-qa="editor-back-link" />

          <div className="flex min-w-0 items-center gap-1" data-qa="editor-file-name-area">
            {isRenaming ? (
              <Input
                ref={inputRef}
                value={draftName}
                maxLength={SCORE_FILE_NAME_MAX_LENGTH}
                aria-label="File name"
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitRename();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    cancelRename();
                  }
                }}
                onBlur={() => commitRename({ fromBlur: true })}
                className="w-40 sm:w-64"
                data-qa="editor-file-name-input"
              />
            ) : (
              <button
                type="button"
                onClick={startRename}
                data-qa="editor-header-file-name"
                aria-label={`Rename file: ${fileName}`}
                className="flex min-w-0 items-center gap-1.5 rounded-control px-1.5 py-1 text-left transition-colors hover:bg-neutral-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:px-2"
                title="Rename file"
              >
                <span className="truncate type-body-small font-semibold text-ink-primary">
                  {fileName}
                </span>
                <Pencil className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" data-qa="editor-file-name-pencil" />
              </button>
            )}
          </div>
        </div>

        {/* Right: Toolbox trigger + [Undo Redo Save] | [Search Keyboard] | [Preview] */}
        <div className="flex shrink-0 items-center gap-2" data-qa="editor-header-actions">
          {/* Mobile & Tablet Toolbox Drawer Trigger (<1280px) */}
          <span className="inline-flex xl:hidden">
            <IconButton
              icon={PanelLeft}
              size="md"
              tone={toolboxOpen ? 'primary' : 'outline'}
              label="Toggle notation toolbox"
              onClick={onToggleToolbox}
              data-qa="editor-mobile-toolbox-trigger"
            />
          </span>

          {/* Group A: Document Actions */}
          <div className="flex items-center gap-1" data-qa="editor-header-group-document">
            <span className="hidden md:inline-flex">
              <HeaderIconAction
                icon={Undo2}
                tone="quiet"
                tooltip="Undo (Ctrl+Z)"
                onClick={onUndo}
                disabled={!canUndo}
                dataQa="editor-undo-btn"
              />
            </span>
            <span className="hidden md:inline-flex">
              <HeaderIconAction
                icon={Redo2}
                tone="quiet"
                tooltip="Redo (Ctrl+Y)"
                onClick={onRedo}
                disabled={!canRedo}
                dataQa="editor-redo-btn"
              />
            </span>
            <HeaderIconAction
              icon={SaveIcon}
              tone="primary"
              tooltip={saveTooltip}
              label={saveLabel}
              loading={isSaving}
              disabled={saveDisabled}
              onClick={onSave}
              dataQa="editor-save-btn"
              dataSaveStatus={saveStatus}
            />
          </div>

          <Separator orientation="vertical" className="hidden h-5 shrink-0 md:block" />

          {/* Group B: Editor Utilities */}
          <div className="hidden items-center gap-1 md:flex" data-qa="editor-header-group-utilities">
            <HeaderIconAction
              icon={Search}
              tone="quiet"
              tooltip="Search Commands (Ctrl+K)"
              onClick={onOpenCommandPalette}
              dataQa="editor-command-search-btn"
            />
            <HeaderIconAction
              icon={Keyboard}
              tone="quiet"
              tooltip="Keyboard Shortcuts (?)"
              onClick={onOpenShortcuts}
              dataQa="editor-shortcuts-btn"
            />
          </div>

          <Separator orientation="vertical" className="hidden h-5 shrink-0 md:block" />

          {/* Group C: View Mode */}
          <div className="hidden items-center md:flex" data-qa="editor-header-group-view">
            <HeaderIconAction
              icon={Eye}
              tone="outline"
              active={previewMode}
              ariaPressed={previewMode}
              tooltip={previewLabel}
              onClick={onTogglePreview}
              dataQa="editor-preview-btn"
            />
          </div>

          {/* Mobile-only Overflow Menu (<768px) — Search Commands, Keyboard Shortcuts, Preview */}
          <span className="inline-flex md:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton
                  icon={MoreHorizontal}
                  size="md"
                  tone="quiet"
                  label="More editor actions"
                  data-qa="editor-mobile-overflow-menu"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onClick={onOpenCommandPalette} data-qa="editor-mobile-search-item">
                  <Search className="icon-xs" aria-hidden="true" />
                  <span>Search Commands</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onOpenShortcuts} data-qa="editor-mobile-shortcuts-item">
                  <Keyboard className="icon-xs" aria-hidden="true" />
                  <span>Keyboard Shortcuts</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onTogglePreview} data-qa="editor-mobile-preview-item">
                  <Eye className="icon-xs" aria-hidden="true" />
                  <span>{previewLabel}</span>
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
