import { useState } from 'react';
import { Folder, FolderPlus, Pencil, Trash2, Check, X, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from '@/components/ui/popover';

/**
 * FoldersPopover — Compact collapsible folder selector & manager replacing the permanent 208px rail.
 * Supports folder selection, creation, inline renaming, and deletion without stealing horizontal grid width.
 */
export default function FoldersPopover({
  active,
  folders = [],
  onSelect,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
}) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');

  const activeFolderId = active.startsWith('folder:') ? active.split(':')[1] : null;
  const activeFolder = folders.find((f) => f.id === activeFolderId);

  const submitCreate = () => {
    const trimmed = newName.trim();
    if (trimmed) onCreateFolder?.(trimmed);
    setNewName('');
    setCreating(false);
  };

  const submitRename = (id) => {
    const trimmed = editName.trim();
    if (trimmed) onRenameFolder?.(id, trimmed);
    setEditingId(null);
  };

  const selectView = (viewKey) => {
    onSelect?.(viewKey);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          intent={activeFolder ? 'subtle' : 'secondary'}
          size="md"
          data-qa="folders-trigger"
        >
          <Folder className="icon-sm text-brand" />
          <span>{activeFolder ? activeFolder.name : 'Folders'}</span>
          {folders.length > 0 && !activeFolder && (
            <span className="type-caption text-ink-tertiary">({folders.length})</span>
          )}
          <ChevronDown className="icon-xs text-ink-tertiary" />
        </Button>
      </PopoverTrigger>

      <PopoverContent align="end" padding="none" className="w-72 max-w-[calc(100vw-2rem)]">
        <div className="flex items-center justify-between px-3.5 py-2.5">
          <p className="type-caption text-ink-tertiary">Folders</p>
          <IconButton
            icon={FolderPlus}
            size="xs"
            tone="quiet"
            label="New folder"
            onClick={() => setCreating((c) => !c)}
          />
        </div>
        <Separator />

        <div className="max-h-72 overflow-y-auto p-2 space-y-1">
          {activeFolder && (
            <button
              type="button"
              onClick={() => selectView('all')}
              className="flex w-full items-center justify-between rounded-control px-2.5 py-1.5 text-left type-body-small text-ink-secondary hover:bg-neutral-hover hover:text-ink-primary transition-colors"
            >
              <span>All folders</span>
              <span className="type-caption text-ink-tertiary">Clear</span>
            </button>
          )}

          {creating && (
            <div className="flex items-center gap-1 p-1">
              <Input
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitCreate();
                  if (e.key === 'Escape') {
                    setCreating(false);
                    setNewName('');
                  }
                }}
                placeholder="Folder name"
                className="flex-1 min-w-0"
              />
              <IconButton icon={Check} size="xs" tone="primary" label="Create folder" onClick={submitCreate} />
              <IconButton
                icon={X}
                size="xs"
                tone="quiet"
                label="Cancel"
                onClick={() => {
                  setCreating(false);
                  setNewName('');
                }}
              />
            </div>
          )}

          {folders.length === 0 && !creating && (
            <p className="px-2 py-4 text-center type-metadata text-ink-tertiary">
              No folders yet. Create one to group scores for recitals or instruments.
            </p>
          )}

          {folders.map((f) => {
            const isSelected = activeFolderId === f.id;
            return (
              <div key={f.id} className="flex items-center gap-1 rounded-control">
                {editingId === f.id ? (
                  <div className="flex flex-1 items-center gap-1 p-1">
                    <Input
                      autoFocus
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') submitRename(f.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="flex-1 min-w-0"
                    />
                    <IconButton icon={Check} size="xs" tone="primary" label="Confirm rename" onClick={() => submitRename(f.id)} />
                    <IconButton icon={X} size="xs" tone="quiet" label="Cancel rename" onClick={() => setEditingId(null)} />
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => selectView(`folder:${f.id}`)}
                      className={`flex min-w-0 flex-1 items-center gap-2 rounded-control px-2.5 py-1.5 text-left type-body-small transition-colors ${
                        isSelected
                          ? 'bg-neutral-hover font-medium text-ink-primary'
                          : 'text-ink-secondary hover:bg-neutral-hover hover:text-ink-primary'
                      }`}
                    >
                      <Folder className={`icon-xs shrink-0 ${isSelected ? 'text-brand' : 'text-ink-tertiary'}`} />
                      <span className="truncate flex-1">{f.name}</span>
                      {isSelected && <Check className="icon-xs shrink-0 text-brand" />}
                    </button>
                    <IconButton
                      icon={Pencil}
                      size="xs"
                      tone="quiet"
                      label={`Rename ${f.name}`}
                      onClick={() => {
                        setEditingId(f.id);
                        setEditName(f.name);
                      }}
                    />
                    <IconButton
                      icon={Trash2}
                      size="xs"
                      tone="quiet"
                      label={`Delete ${f.name}`}
                      onClick={() => {
                        setOpen(false);
                        onDeleteFolder?.(f.id);
                      }}
                    />
                  </>
                )}
              </div>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
