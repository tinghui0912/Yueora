import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  LayoutGrid, List, Plus, SlidersHorizontal, ArrowUpDown, Play, Star,
  FolderInput, Trash2, Heart, X, Check, CheckSquare, LogOut, BookmarkMinus, Inbox, Search, Lock,
} from 'lucide-react';
import { usePrototypeStore, getPermissions } from '@/stores/prototypeStore';
import { getScoreQuota, getEffectiveScoreUsage } from '@/lib/commercialEntitlements';
import AppPage from '@/components/patterns/AppPage';
import PageHeader from '@/components/patterns/PageHeader';
import ScoreCard, { ScoreProvenanceBadge } from '@/components/library/ScoreCard';
import ScorePreview from '@/components/library/ScorePreview';
import RepertoireGrid from '@/components/library/RepertoireGrid';
import FoldersPopover from '@/components/library/FoldersPopover';
import { FolderOptionRow } from '@/components/library/FolderOptionRow';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import StatusIndicator from '@/components/patterns/StatusIndicator';
import { CountBadge } from '@/components/patterns/CountBadge';
import { InteractiveRow } from '@/components/patterns/InteractiveRow';
import { Separator } from '@/components/ui/separator';
import EmptyState from '@/components/patterns/EmptyState';
import { SegmentedControl, SegmentedControlItem } from '@/components/patterns/SegmentedControl';
import { FilterTabs, FilterTab } from '@/components/patterns/FilterTabs';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import {
  Popover, PopoverTrigger, PopoverContent,
} from '@/components/ui/popover';

const librarySections = [
  { key: 'all', label: 'All music' },
  { key: 'mine', label: 'Mine' },
  { key: 'shared', label: 'Shared with me' },
  { key: 'saved', label: 'Saved' },
  { key: 'favorites', label: 'Favorites' },
];

const ownershipFilter = {
  all: (s) => s.ownership !== 'trash',
  mine: (s) => s.ownership === 'mine',
  shared: (s) => s.ownership === 'shared',
  saved: (s) => s.ownership === 'saved',
  favorites: (s) => s.ownership !== 'trash' && s.favorite,
  trash: (s) => s.ownership === 'trash',
};

const sortOptions = [
  { key: 'recent', label: 'Recently added' },
  { key: 'played', label: 'Recently played' },
  { key: 'title', label: 'Title' },
  { key: 'composer', label: 'Composer' },
];

const playedOrder = {
  today: -1,
  yesterday: 0,
  '2 days ago': 1,
  '3 days ago': 2,
  '4 days ago': 3,
  '5 days ago': 4,
  'last week': 5,
  never: 99,
  null: 99,
};

export default function Library() {
  const [params, setParams] = useSearchParams();
  const active = params.get('view') || 'all';
  const search = params.get('search') || '';
  const sort = params.get('sort') || 'recent';
  const view = params.get('layout') || 'grid';
  const [searchInput, setSearchInput] = useState(search);

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  const scores = usePrototypeStore((s) => s.scores);
  const imports = usePrototypeStore((s) => s.imports) || [];
  const subscription = usePrototypeStore((s) => s.subscription);
  const scoreQuota = getScoreQuota(subscription?.plan);
  const { effectiveCount } = getEffectiveScoreUsage(scores, imports);
  const isAtScoreLimit = !scoreQuota.isUnlimited && effectiveCount >= scoreQuota.limit;
  const attentionImports = imports.filter((i) => i.status === 'needs_review' || i.status === 'failed').length;

  const folders = usePrototypeStore((s) => s.folders);
  const createFolder = usePrototypeStore((s) => s.createFolder);
  const renameFolder = usePrototypeStore((s) => s.renameFolder);
  const deleteFolder = usePrototypeStore((s) => s.deleteFolder);
  const favoriteScores = usePrototypeStore((s) => s.favoriteScores);
  const unfavoriteScores = usePrototypeStore((s) => s.unfavoriteScores);
  const moveScoresToFolder = usePrototypeStore((s) => s.moveScoresToFolder);
  const bulkTrashOwned = usePrototypeStore((s) => s.bulkTrashOwned);
  const bulkLeaveShared = usePrototypeStore((s) => s.bulkLeaveShared);
  const bulkRemoveSaved = usePrototypeStore((s) => s.bulkRemoveSaved);
  const restoreScore = usePrototypeStore((s) => s.restoreScore);
  const deleteScoreForever = usePrototypeStore((s) => s.deleteScoreForever);
  const emptyTrash = usePrototypeStore((s) => s.emptyTrash);

  const [selected, setSelected] = useState([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [filterInstrument, setFilterInstrument] = useState('all');
  const [filterFav, setFilterFav] = useState(false);
  const [filterPlayed, setFilterPlayed] = useState('any');
  const [moveOpen, setMoveOpen] = useState(false);
  const [folderDelete, setFolderDelete] = useState(null);
  const [trashConfirm, setTrashConfirm] = useState(null);

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const handleSearchChange = (value) => {
    setSearchInput(value);
    setParam('search', value.trim());
  };

  const activeFolderId = active.startsWith('folder:') ? active.split(':')[1] : null;
  const activeFolder = folders.find((f) => f.id === activeFolderId);
  const isTrash = active === 'trash';

  const instruments = useMemo(
    () => ['all', ...Array.from(new Set(scores.map((s) => s.instrument)))],
    [scores]
  );

  const hasLocalFilters = filterInstrument !== 'all' || filterFav || filterPlayed !== 'any';

  const filtered = useMemo(() => {
    let list = scores.filter(ownershipFilter[active] || ((s) => s.ownership !== 'trash'));
    if (activeFolderId) list = list.filter((s) => s.folderIds.includes(activeFolderId));
    if (filterInstrument !== 'all') list = list.filter((s) => s.instrument === filterInstrument);
    if (filterFav) list = list.filter((s) => s.favorite);
    if (filterPlayed === 'recent') list = list.filter((s) => s.lastPlayed && s.lastPlayed !== 'never');
    if (filterPlayed === 'notplayed') list = list.filter((s) => !s.lastPlayed || s.lastPlayed === 'never');
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.composer.toLowerCase().includes(q) ||
          (s.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    }
    const sorted = [...list];
    if (sort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title));
    else if (sort === 'composer') sorted.sort((a, b) => a.composer.localeCompare(b.composer));
    else if (sort === 'played') sorted.sort((a, b) => (playedOrder[a.lastPlayed] ?? 50) - (playedOrder[b.lastPlayed] ?? 50));
    else sorted.sort((a, b) => b.created.localeCompare(a.created));
    return sorted;
  }, [scores, active, activeFolderId, filterInstrument, filterFav, filterPlayed, search, sort]);

  const liveCount = scores.filter((s) => s.ownership !== 'trash').length;

  useEffect(() => {
    if (isTrash) {
      setSelected((prev) => (prev.length > 0 ? [] : prev));
      setSelectionMode(false);
      return;
    }
    const visibleIds = new Set(filtered.map((s) => s.id));
    setSelected((prev) => {
      const next = prev.filter((id) => visibleIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [filtered, isTrash]);

  const toggleSelect = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const clearSelect = () => {
    setSelected([]);
    setSelectionMode(false);
  };
  const selectedScores = scores.filter((s) => selected.includes(s.id));
  const allFavorited = selectedScores.length > 0 && selectedScores.every((s) => s.favorite);
  const toggleFavSelected = () => {
    if (allFavorited) {
      unfavoriteScores(selected);
    } else {
      favoriteScores(selected);
    }
    clearSelect();
  };
  const allMine = selectedScores.length > 0 && selectedScores.every((s) => s.ownership === 'mine');
  const allShared = selectedScores.length > 0 && selectedScores.every((s) => s.ownership === 'shared');
  const allSaved = selectedScores.length > 0 && selectedScores.every((s) => s.ownership === 'saved');

  const removeSelected = () => {
    if (allMine) bulkTrashOwned(selected);
    else if (allShared) bulkLeaveShared(selected);
    else if (allSaved) bulkRemoveSaved(selected);
    else {
      bulkTrashOwned(selected.filter((id) => scores.find((s) => s.id === id)?.ownership === 'mine'));
      bulkLeaveShared(selected.filter((id) => scores.find((s) => s.id === id)?.ownership === 'shared'));
      bulkRemoveSaved(selected.filter((id) => scores.find((s) => s.id === id)?.ownership === 'saved'));
    }
    clearSelect();
  };

  const moveSelected = (folderId) => {
    moveScoresToFolder(selected, folderId);
    clearSelect();
    setMoveOpen(false);
  };

  const confirmDeleteFolder = () => {
    deleteFolder(folderDelete);
    if (activeFolderId === folderDelete) setParam('view', 'all');
    setFolderDelete(null);
  };

  const resetLocalFilters = () => {
    setFilterInstrument('all');
    setFilterFav(false);
    setFilterPlayed('any');
    handleSearchChange('');
  };

  const isEmpty = filtered.length === 0;
  const removeLabel = allMine ? 'Move to trash' : allShared ? 'Leave shared score' : allSaved ? 'Remove from repertoire' : 'Remove from repertoire';
  const RemoveIcon = allMine ? Trash2 : allShared ? LogOut : BookmarkMinus;

  const headerTitle = isTrash ? 'Trash' : activeFolder ? activeFolder.name : 'Repertoire';
  const headerSubtitle = isTrash
    ? `${filtered.length} ${filtered.length === 1 ? 'score' : 'scores'} in trash`
    : `${filtered.length} shown · ${liveCount} of ${scoreQuota.isUnlimited ? 'Unlimited' : `${scoreQuota.limit} scores`} in your collection`;

  return (
    <AppPage size="wide" className="space-y-6" data-qa="library-collection-page">
      {/* 1. Repertoire Header (Title + Score Count + Imports + Add Score) */}
      <PageHeader
        title={headerTitle}
        description={
          <span>
            {headerSubtitle}
            {!isTrash && !scoreQuota.isUnlimited && (
              <span className="ml-2 text-ink-tertiary">
                ({effectiveCount}/{scoreQuota.limit} limit)
              </span>
            )}
            {!isTrash && !scoreQuota.isUnlimited && liveCount >= scoreQuota.limit && (
              <Link to="/pricing" className="ml-2 font-medium text-brand hover:underline">
                Upgrade to expand
              </Link>
            )}
          </span>
        }
        secondaryAction={
          <Button intent="secondary" size="md" asChild>
            <Link to="/imports" data-qa="repertoire-imports-link">
              <Inbox className="icon-sm" />
              <span>Imports</span>
              {attentionImports > 0 && <CountBadge tone="attention">{attentionImports}</CountBadge>}
            </Link>
          </Button>
        }
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/add-score" data-qa="repertoire-add-score">
              <Plus className="icon-sm" />
              <span>Add score</span>
            </Link>
          </Button>
        }
      />

      {/* 2. Library Views + Collapsible Folders Popover */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs aria-label="Repertoire views" className="overflow-x-auto no-scrollbar flex-nowrap">
          {librarySections.map((item) => (
            <FilterTab
              key={item.key}
              active={active === item.key}
              onClick={() => {
                setParam('view', item.key);
                clearSelect();
              }}
            >
              {item.label}
            </FilterTab>
          ))}
          <FilterTab
            active={active === 'trash'}
            icon={Trash2}
            onClick={() => {
              setParam('view', 'trash');
              clearSelect();
            }}
          >
            Trash
          </FilterTab>
        </FilterTabs>

        <FoldersPopover
          active={active}
          folders={folders}
          onSelect={(k) => {
            setParam('view', k);
            clearSelect();
          }}
          onCreateFolder={createFolder}
          onRenameFolder={renameFolder}
          onDeleteFolder={(id) => setFolderDelete(id)}
        />
      </div>

      {/* 3. Local Toolbar (Local Search + Filter Popover + Sort + Grid/List Toggle) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 icon-sm text-ink-tertiary" />
          <Input
            value={searchInput}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Filter repertoire by title, composer, tag…"
            aria-label="Filter repertoire"
            className="pl-9 pr-8"
          />
          {searchInput && (
            <div className="absolute right-1 inset-y-0 flex items-center">
              <IconButton
                icon={X}
                size="xs"
                tone="quiet"
                label="Clear filter"
                onClick={() => handleSearchChange('')}
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Local Filter Popover */}
          <Popover>
            <PopoverTrigger asChild>
              <Button
                intent={hasLocalFilters ? 'subtle' : 'secondary'}
                size="md"
                aria-label="Filter repertoire options"
              >
                <SlidersHorizontal className="icon-sm" />
                <span>Filter</span>
                {hasLocalFilters && <StatusIndicator dot tone="brand" className="h-1.5 w-1.5" />}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 max-w-[calc(100vw-2rem)]">
              <div className="space-y-4">
                <div>
                  <p className="type-caption text-ink-tertiary">Instrument</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {instruments.map((ins) => (
                      <FilterTab
                        key={ins}
                        active={filterInstrument === ins}
                        onClick={() => setFilterInstrument(ins)}
                      >
                        {ins === 'all' ? 'All' : ins}
                      </FilterTab>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="type-caption text-ink-tertiary">Practice history</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {[
                      ['any', 'Any'],
                      ['recent', 'Played recently'],
                      ['notplayed', 'Not played yet'],
                    ].map(([k, l]) => (
                      <FilterTab
                        key={k}
                        active={filterPlayed === k}
                        onClick={() => setFilterPlayed(k)}
                      >
                        {l}
                      </FilterTab>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-2.5 type-label text-ink-primary cursor-pointer select-none min-h-control-lg md:min-h-0">
                  <Checkbox
                    checked={filterFav}
                    onCheckedChange={(checked) => setFilterFav(Boolean(checked))}
                    aria-label="Favorites only"
                  />
                  <span>Favorites only</span>
                </label>

                {hasLocalFilters && (
                  <div className="pt-1">
                    <Separator className="mb-2" />
                    <Button intent="quiet" size="xs" onClick={resetLocalFilters} className="w-full">
                      Reset filters
                    </Button>
                  </div>
                )}
              </div>
            </PopoverContent>
          </Popover>

          {/* Sort Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button intent="secondary" size="md" aria-label="Sort repertoire">
                <ArrowUpDown className="icon-sm" />
                <span>Sort</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {sortOptions.map((o) => (
                <DropdownMenuItem
                  key={o.key}
                  onClick={() => setParam('sort', o.key)}
                  className="flex items-center justify-between"
                >
                  <span>{o.label}</span>
                  {sort === o.key && <Check className="h-3.5 w-3.5 text-brand" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Explicit Selection Mode Toggle */}
          {!isTrash && (
            <Button
              intent={selectionMode ? 'subtle' : 'secondary'}
              size="md"
              disabled={!selectionMode && filtered.length === 0}
              onClick={() => (selectionMode ? clearSelect() : setSelectionMode(true))}
              aria-pressed={selectionMode}
              data-qa="library-select-toggle"
            >
              {selectionMode ? (
                <>
                  <X className="icon-sm" />
                  <span>Cancel</span>
                </>
              ) : (
                <>
                  <CheckSquare className="icon-sm" />
                  <span>Select</span>
                </>
              )}
            </Button>
          )}

          {/* Grid / List View SegmentedControl */}
          <SegmentedControl
            value={view}
            onValueChange={(v) => setParam('layout', v)}
            size="compact"
            className="shrink-0"
            aria-label="View layout"
          >
            <SegmentedControlItem value="grid" aria-label="Grid view">
              <LayoutGrid className="icon-xs" />
            </SegmentedControlItem>
            <SegmentedControlItem value="list" aria-label="List view">
              <List className="icon-xs" />
            </SegmentedControlItem>
          </SegmentedControl>
        </div>
      </div>

      {/* Multi-select Action Bar */}
      {selected.length > 0 && !isTrash && (
        <Notice tone="neutral" padding="sm" className="flex flex-wrap items-center gap-2 px-3 py-2">
          <span className="inline-flex items-center gap-2 type-body-small font-semibold text-ink-primary">
            <StatusIndicator dot tone="brand" />
            <span>
              {selected.length} {selected.length === 1 ? 'piece' : 'pieces'} selected
            </span>
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <Button intent="secondary" size="sm" onClick={toggleFavSelected}>
              <Heart className="icon-xs" /> {allFavorited ? 'Remove favorite' : 'Favorite'}
            </Button>
            <Button intent="secondary" size="sm" onClick={() => setMoveOpen(true)}>
              <FolderInput className="icon-xs" /> Move to folder
            </Button>
            <Button
              intent="danger"
              size="sm"
              onClick={() => setTrashConfirm({ selected: [...selected] })}
            >
              <RemoveIcon className="icon-xs" /> {removeLabel}
            </Button>
          </div>
        </Notice>
      )}

      <Separator />

      {/* 4. Repertoire Grid / List Content */}
      {isEmpty ? (
        <LibraryEmptyState
          active={active}
          isTrash={isTrash}
          hasSearchOrFilters={Boolean(search) || hasLocalFilters}
          onClearFilters={resetLocalFilters}
        />
      ) : isTrash ? (
        <div className="space-y-3">
          {isAtScoreLimit && (
            <Notice tone="neutral" padding="sm" className="type-metadata">
              Your repertoire is full ({effectiveCount} of {scoreQuota.limit} scores). Delete a score permanently or upgrade to restore music from Trash.
            </Notice>
          )}
          <div className="flex justify-end">
            <Button intent="secondary" size="sm" onClick={emptyTrash}>
              <Trash2 className="icon-xs" /> Empty trash
            </Button>
          </div>
          <Surface divided>
            {filtered.map((s) => (
              <div key={s.id} className="flex items-center gap-4 p-3.5">
                <Surface radius="control" className="h-12 w-16 shrink-0 overflow-hidden">
                  <ScorePreview id={s.id} className="h-full w-full object-contain" />
                </Surface>
                <div className="min-w-0 flex-1">
                  <p className="truncate type-subsection text-ink-primary">{s.title}</p>
                  <p className="truncate type-metadata text-ink-secondary">
                    {s.composer} · deleted {s.deletedAt}
                  </p>
                </div>
                <Button
                  intent="secondary"
                  size="xs"
                  disabled={isAtScoreLimit}
                  title={
                    isAtScoreLimit
                      ? `Repertoire limit reached (${effectiveCount}/${scoreQuota.limit}). Upgrade or delete another score first.`
                      : 'Restore score'
                  }
                  onClick={() => restoreScore(s.id)}
                >
                  Restore
                </Button>
                <Button intent="danger" size="xs" onClick={() => deleteScoreForever(s.id)}>
                  Delete
                </Button>
              </div>
            ))}
          </Surface>
        </div>
      ) : view === 'grid' ? (
        <RepertoireGrid>
          {filtered.map((s) => (
            <ScoreCard
              key={s.id}
              score={s}
              selected={selected.includes(s.id)}
              onToggleSelect={toggleSelect}
              selectionMode={selectionMode}
              showSavedBadge={active !== 'saved'}
            />
          ))}
        </RepertoireGrid>
      ) : (
        <Surface divided>
          {filtered.map((s) => {
            const perms = getPermissions(s);
            const isSelected = selected.includes(s.id);
            const showListCheckboxes = selectionMode;
            return (
              <InteractiveRow
                key={s.id}
                selected={isSelected}
                className="flex items-center gap-3 p-3.5"
              >
                {showListCheckboxes && (
                  <div className="flex min-h-control-xl min-w-control-xl md:min-h-0 md:min-w-0 items-center justify-center shrink-0">
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleSelect(s.id)}
                      aria-label={`Select ${s.title}`}
                    />
                  </div>
                )}

                <Link
                  to={`/score/${s.id}`}
                  onClick={(e) => {
                    if (selectionMode) {
                      e.preventDefault();
                      toggleSelect(s.id);
                    }
                  }}
                  className="flex min-w-0 flex-1 items-center gap-4"
                >
                  <Surface radius="control" className="h-11 w-14 shrink-0 overflow-hidden">
                    <ScorePreview id={s.id} className="h-full w-full object-contain" />
                  </Surface>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <p className="truncate type-subsection text-ink-primary">{s.title}</p>
                      {s.favorite && (
                        <Star
                          data-qa="score-card-favorite"
                          className="icon-xs fill-brand text-brand shrink-0"
                          role="img"
                          aria-label="Favorited"
                        />
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="truncate type-metadata text-ink-secondary">
                        {s.composer} · {s.instrument}
                      </p>
                      <ScoreProvenanceBadge score={s} showSaved={active !== 'saved'} />
                    </div>
                  </div>
                  <span className="hidden type-metadata text-ink-tertiary sm:block">
                    {s.lastPlayed === 'never' || !s.lastPlayed
                      ? 'Not played yet'
                      : `Played ${s.lastPlayed}`}
                  </span>
                </Link>

                {perms.canPractice ? (
                  <Button intent="secondary" size="xs" asChild className="shrink-0">
                    <Link to={`/score/${s.id}/setup`}>
                      <Play className="icon-xs fill-current" />
                      <span>Practice</span>
                    </Link>
                  </Button>
                ) : (
                  <span className="inline-flex items-center gap-1 type-metadata text-ink-tertiary shrink-0">
                    <Lock className="icon-xs" />
                    <span className="hidden sm:inline">View only</span>
                  </span>
                )}
              </InteractiveRow>
            );
          })}
        </Surface>
      )}

      {/* Move to folder dialog */}
      <Dialog open={moveOpen} onOpenChange={setMoveOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Move to folder</DialogTitle>
          </DialogHeader>
          <div className="space-y-1 mt-2">
            {folders.map((f) => (
              <FolderOptionRow key={f.id} name={f.name} onClick={() => moveSelected(f.id)} />
            ))}
            {folders.length === 0 && (
              <p className="py-4 text-center type-metadata text-ink-tertiary">No folders yet.</p>
            )}
          </div>
          <DialogFooter>
            <Button intent="secondary" size="sm" onClick={() => setMoveOpen(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Folder delete confirmation */}
      <Dialog open={!!folderDelete} onOpenChange={(o) => !o && setFolderDelete(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete folder?</DialogTitle>
          </DialogHeader>
          <p className="type-body-small text-ink-secondary mt-1">
            Scores in this folder will stay in your repertoire — only the folder is removed.
          </p>
          <DialogFooter className="mt-4">
            <Button intent="secondary" size="sm" onClick={() => setFolderDelete(null)}>
              Cancel
            </Button>
            <Button intent="danger" size="sm" onClick={confirmDeleteFolder}>
              Delete folder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk remove confirmation */}
      <Dialog open={!!trashConfirm} onOpenChange={(o) => !o && setTrashConfirm(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{removeLabel}?</DialogTitle>
          </DialogHeader>
          <p className="type-body-small text-ink-secondary mt-1">
            {allMine && 'These pieces will move to Trash for 30 days.'}
            {allShared && 'You will lose access to these shared scores.'}
            {allSaved && 'These scores will be removed from your repertoire.'}
            {!allMine && !allShared && !allSaved && 'Selected pieces will be removed according to their ownership.'}
          </p>
          <DialogFooter className="mt-4">
            <Button intent="secondary" size="sm" onClick={() => setTrashConfirm(null)}>
              Cancel
            </Button>
            <Button
              intent="danger"
              size="sm"
              onClick={() => {
                removeSelected();
                setTrashConfirm(null);
              }}
            >
              {removeLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppPage>
  );
}

function LibraryEmptyState({ active, isTrash, hasSearchOrFilters, onClearFilters }) {
  if (hasSearchOrFilters) {
    return (
      <Surface tone="panel" padding="none">
        <EmptyState
          icon={Search}
          title="No matching scores"
          description="No pieces in this view match your search or filter criteria."
          action={
            <Button intent="secondary" size="md" onClick={onClearFilters}>
              Clear filters
            </Button>
          }
        />
      </Surface>
    );
  }
  if (isTrash) {
    return (
      <Surface tone="panel" padding="none">
        <EmptyState
          icon={Trash2}
          title="Trash is empty"
          description="Scores you remove go here first. You can restore them anytime within 30 days."
        />
      </Surface>
    );
  }
  if (active === 'all') {
    return (
      <Surface tone="panel" padding="none">
        <EmptyState
          title="Start with something you love."
          description="Add sheet music you have always wanted to play — whether scan, photo, or MusicXML."
          action={
            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <Button intent="primary" size="md" asChild>
                <Link to="/add-score">
                  <Plus className="icon-sm" />
                  <span>Add score</span>
                </Link>
              </Button>
              <span className="type-caption text-ink-tertiary">or</span>
              <Button intent="secondary" size="md" asChild>
                <Link to="/score/moonlight">Explore Moonlight Sonata</Link>
              </Button>
            </div>
          }
        />
      </Surface>
    );
  }
  const labels = {
    mine: 'your own scores',
    shared: 'scores shared with you',
    saved: 'saved scores',
    favorites: 'favorites',
  };
  return (
    <Surface tone="panel" padding="none">
      <EmptyState
        title="Nothing here yet"
        description={`This is where ${labels[active] || 'these scores'} will appear.`}
        action={
          <Button intent="primary" size="md" asChild>
            <Link to="/add-score">
              <Plus className="icon-sm" />
              <span>Add score</span>
            </Link>
          </Button>
        }
      />
    </Surface>
  );
}
