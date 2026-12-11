import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  Music2,
  Bell,
  Settings,
  Folder,
  Inbox,
  Clock,
  ArrowRight,
  Disc3,
  BookOpen,
  HelpCircle,
  CreditCard,
  MessageSquare,
  User,
} from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { getCurrentInternalLocation } from '@/lib/commercialNavigation';
import { minutesLabel, dayLabel } from '@/lib/practiceUtils';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const commands = [
  { label: 'Add score', path: '/add-score', icon: Plus },
  { label: 'Go to Practice', path: '/practice', icon: Music2 },
  { label: 'Browse Repertoire', path: '/library', icon: BookOpen },
  { label: 'Open Preserved Takes', path: '/performances', icon: Disc3 },
  { label: 'View Imports', path: '/imports', icon: Inbox },
  { label: 'Practice History', path: '/practice/history', icon: Clock },
  { label: 'Choose your plan', path: '/plans', icon: CreditCard },
  { label: 'Open Notifications', path: '/notifications', icon: Bell },
  { label: 'Open Settings', path: '/settings/account', icon: Settings },
  { label: 'Subscription Settings', path: '/settings/subscription', icon: Settings },
  { label: 'Help Center', path: '/help', icon: HelpCircle },
  { label: 'Contact Us', path: '/contact', icon: MessageSquare },
];

/**
 * SearchPalette — Single application-wide command and library search overlay.
 * Owns the single global Cmd/Ctrl+K keyboard shortcut and full keyboard navigation.
 */
export default function SearchPalette({ open, onOpenChange }) {
  const [q, setQ] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();

  const scores = usePrototypeStore((s) => s.scores);
  const folders = usePrototypeStore((s) => s.folders);
  const performances = usePrototypeStore((s) => s.savedPerformances);
  const activities = usePrototypeStore((s) => s.practiceActivities);

  const isLoading = !Array.isArray(scores) || !Array.isArray(folders);

  const results = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) {
      return {
        commands: [],
        scores: [],
        composers: [],
        folders: [],
        takes: [],
        history: [],
      };
    }

    const safeScores = (scores || []).filter((s) => s.ownership !== 'trash');
    const safeFolders = folders || [];
    const safeTakes = (performances || []).filter((p) => p.ownerId === 'you' || (p.sharedWith || []).includes('you'));
    const safeHistory = (activities || []).filter((a) => a.ownerId === 'you');

    const matchedScores = safeScores.filter(
      (s) =>
        s.title.toLowerCase().includes(query) ||
        s.composer.toLowerCase().includes(query) ||
        (s.instrument || '').toLowerCase().includes(query) ||
        (s.tags || []).some((t) => t.toLowerCase().includes(query))
    );

    const composerMap = new Map();
    safeScores.forEach((s) => {
      if (s.composer && s.composer.toLowerCase().includes(query)) {
        composerMap.set(s.composer, (composerMap.get(s.composer) || 0) + 1);
      }
    });
    const matchedComposers = Array.from(composerMap.entries()).map(([name, count]) => ({
      id: `composer-${name}`,
      name,
      count,
    }));

    return {
      commands: commands.filter((c) => c.label.toLowerCase().includes(query)),
      scores: matchedScores,
      composers: matchedComposers,
      folders: safeFolders.filter((f) => f.name.toLowerCase().includes(query)),
      takes: safeTakes.filter(
        (p) =>
          (p.scoreTitleSnapshot || '').toLowerCase().includes(query) ||
          (p.rangeSummary || '').toLowerCase().includes(query)
      ),
      history: safeHistory
        .filter(
          (a) =>
            (a.scoreTitleSnapshot || '').toLowerCase().includes(query) ||
            (a.rangeSummary || '').toLowerCase().includes(query)
        )
        .slice(0, 4),
    };
  }, [q, scores, folders, performances, activities]);

  const recentScores = useMemo(
    () => (scores || []).filter((s) => s.ownership !== 'trash').slice(0, 3),
    [scores]
  );

  // Flattened keyboard-navigable list in render order
  const flatItems = useMemo(() => {
    const trimmed = q.trim();
    if (!trimmed) {
      return [
        ...commands.slice(0, 6).map((c) => ({ key: `cmd-${c.label}`, path: c.path })),
        ...recentScores.map((s) => ({ key: `recent-${s.id}`, path: `/score/${s.id}` })),
      ];
    }
    return [
      ...results.commands.map((c) => ({ key: `cmd-${c.label}`, path: c.path })),
      ...results.scores.map((s) => ({ key: `score-${s.id}`, path: `/score/${s.id}` })),
      ...results.composers.map((c) => ({ key: c.id, path: `/library?search=${encodeURIComponent(c.name)}` })),
      ...results.folders.map((f) => ({ key: `folder-${f.id}`, path: `/library?view=folder:${f.id}` })),
      ...results.takes.map((p) => ({ key: `take-${p.id}`, path: `/performances/${p.id}` })),
      ...results.history.map((a) => ({ key: `hist-${a.id}`, path: '/practice/history' })),
    ];
  }, [q, recentScores, results]);

  const itemIndexMap = useMemo(() => {
    const map = new Map();
    flatItems.forEach((item, idx) => map.set(item.key, idx));
    return map;
  }, [flatItems]);

  const go = (path) => {
    onOpenChange(false);
    setQ('');
    setActiveIndex(0);
    if (path === '/plans' || path.startsWith('/plans?')) {
      navigate(path, { state: { returnTo: getCurrentInternalLocation(location) } });
      return;
    }
    navigate(path);
  };

  useEffect(() => {
    setActiveIndex(0);
  }, [q, open]);

  // Single global ⌘K / Ctrl+K shortcut listener
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onOpenChange]);

  const handleInputKeyDown = (e) => {
    if (flatItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === 'Enter' && flatItems[activeIndex]) {
      e.preventDefault();
      go(flatItems[activeIndex].path);
    }
  };

  const trimmedQuery = q.trim();
  const hasAnyResults =
    results.commands.length > 0 ||
    results.scores.length > 0 ||
    results.composers.length > 0 ||
    results.folders.length > 0 ||
    results.takes.length > 0 ||
    results.history.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent padding="none" className="max-w-lg" data-qa="global-search-dialog">
        <DialogHeader className="sr-only">
          <DialogTitle>Search</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-2 border-b border-line-subtle px-4 py-3">
          <Search className="h-4 w-4 text-ink-secondary" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search scores, composers, folders, takes, or commands…"
            aria-label="Global search"
            className="w-full bg-transparent type-body-small text-ink-primary outline-none placeholder:text-ink-tertiary"
          />
          <kbd className="rounded-control border border-line-subtle bg-neutral-muted px-1.5 py-0.5 type-caption text-ink-tertiary">
            esc
          </kbd>
        </div>

        <div className="max-h-96 overflow-y-auto p-2" role="listbox" aria-label="Search results">
          {isLoading ? (
            <div className="px-3 py-8 text-center type-body-small text-ink-secondary">
              Loading library index…
            </div>
          ) : !trimmedQuery ? (
            <div>
              <p className="px-2 pb-1 pt-2 type-caption text-ink-tertiary">Quick actions</p>
              {commands.slice(0, 6).map((c) => {
                const idx = itemIndexMap.get(`cmd-${c.label}`);
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={c.label}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => go(c.path)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-control px-3 py-2 text-left transition-colors',
                      isActive ? 'bg-neutral-hover' : 'hover:bg-neutral-hover'
                    )}
                  >
                    <c.icon className="h-4 w-4 text-ink-secondary" />
                    <span className="type-body-small font-medium text-ink-primary">{c.label}</span>
                  </button>
                );
              })}
              {recentScores.length > 0 && (
                <>
                  <p className="px-2 pb-1 pt-3 type-caption text-ink-tertiary">Recent scores</p>
                  {recentScores.map((s) => {
                    const idx = itemIndexMap.get(`recent-${s.id}`);
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => go(`/score/${s.id}`)}
                        className={cn(
                          'flex w-full items-center justify-between rounded-control px-3 py-2 text-left transition-colors',
                          isActive ? 'bg-neutral-hover' : 'hover:bg-neutral-hover'
                        )}
                      >
                        <span className="type-body-small font-medium text-ink-primary">{s.title}</span>
                        <span className="type-caption text-ink-secondary">{s.composer}</span>
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          ) : !hasAnyResults ? (
            <div className="px-3 py-8 text-center">
              <p className="type-body-small text-ink-secondary">No matches for &ldquo;{trimmedQuery}&rdquo;.</p>
              <p className="mt-1 type-metadata text-ink-tertiary">
                Try another title, composer, folder, or use Repertoire filters.
              </p>
            </div>
          ) : (
            <>
              {results.commands.length > 0 && (
                <>
                  <div className="px-2 pb-1 pt-2 type-caption text-ink-tertiary">Commands</div>
                  {results.commands.map((c) => {
                    const idx = itemIndexMap.get(`cmd-${c.label}`);
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={c.label}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => go(c.path)}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-control px-3 py-2 text-left transition-colors',
                          isActive ? 'bg-neutral-hover' : 'hover:bg-neutral-hover'
                        )}
                      >
                        <c.icon className="h-4 w-4 text-ink-secondary" />
                        <span className="type-body-small font-medium text-ink-primary">{c.label}</span>
                        <ArrowRight className="ml-auto h-3.5 w-3.5 text-ink-secondary" />
                      </button>
                    );
                  })}
                </>
              )}

              {results.scores.length > 0 && (
                <>
                  <div className="px-2 pb-1 pt-3 type-caption text-ink-tertiary">Scores</div>
                  {results.scores.map((s) => {
                    const idx = itemIndexMap.get(`score-${s.id}`);
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => go(`/score/${s.id}`)}
                        className={cn(
                          'flex w-full items-center justify-between rounded-control px-3 py-2 text-left transition-colors',
                          isActive ? 'bg-neutral-hover' : 'hover:bg-neutral-hover'
                        )}
                      >
                        <span className="type-body-small font-medium text-ink-primary">{s.title}</span>
                        <span className="type-caption text-ink-secondary">{s.composer}</span>
                      </button>
                    );
                  })}
                </>
              )}

              {results.composers.length > 0 && (
                <>
                  <div className="px-2 pb-1 pt-3 type-caption text-ink-tertiary">Composers</div>
                  {results.composers.map((c) => {
                    const idx = itemIndexMap.get(c.id);
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => go(`/library?search=${encodeURIComponent(c.name)}`)}
                        className={cn(
                          'flex w-full items-center justify-between rounded-control px-3 py-2 text-left transition-colors',
                          isActive ? 'bg-neutral-hover' : 'hover:bg-neutral-hover'
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <User className="h-4 w-4 text-ink-secondary" />
                          <span className="type-body-small font-medium text-ink-primary">{c.name}</span>
                        </span>
                        <span className="type-caption text-ink-tertiary">
                          {c.count} {c.count === 1 ? 'score' : 'scores'}
                        </span>
                      </button>
                    );
                  })}
                </>
              )}

              {results.folders.length > 0 && (
                <>
                  <div className="px-2 pb-1 pt-3 type-caption text-ink-tertiary">Folders</div>
                  {results.folders.map((f) => {
                    const idx = itemIndexMap.get(`folder-${f.id}`);
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => go(`/library?view=folder:${f.id}`)}
                        className={cn(
                          'flex w-full items-center gap-2 rounded-control px-3 py-2 text-left transition-colors',
                          isActive ? 'bg-neutral-hover' : 'hover:bg-neutral-hover'
                        )}
                      >
                        <Folder className="h-4 w-4 text-ink-secondary" />
                        <span className="type-body-small font-medium text-ink-primary">{f.name}</span>
                      </button>
                    );
                  })}
                </>
              )}

              {results.takes.length > 0 && (
                <>
                  <div className="px-2 pb-1 pt-3 type-caption text-ink-tertiary">Preserved Takes</div>
                  {results.takes.map((p) => {
                    const idx = itemIndexMap.get(`take-${p.id}`);
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => go(`/performances/${p.id}`)}
                        className={cn(
                          'flex w-full items-center justify-between rounded-control px-3 py-2 text-left transition-colors',
                          isActive ? 'bg-neutral-hover' : 'hover:bg-neutral-hover'
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <Disc3 className="h-4 w-4 text-ink-secondary" />
                          <span className="type-body-small font-medium text-ink-primary">{p.scoreTitleSnapshot}</span>
                        </span>
                        <span className="type-caption text-ink-tertiary">{dayLabel(p.createdAt)}</span>
                      </button>
                    );
                  })}
                </>
              )}

              {results.history.length > 0 && (
                <>
                  <div className="px-2 pb-1 pt-3 type-caption text-ink-tertiary">Practice History</div>
                  {results.history.map((a) => {
                    const idx = itemIndexMap.get(`hist-${a.id}`);
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => go('/practice/history')}
                        className={cn(
                          'flex w-full items-center justify-between rounded-control px-3 py-2 text-left transition-colors',
                          isActive ? 'bg-neutral-hover' : 'hover:bg-neutral-hover'
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-ink-secondary" />
                          <span className="type-body-small font-medium text-ink-primary">{a.scoreTitleSnapshot}</span>
                        </span>
                        <span className="type-caption text-ink-tertiary">
                          {minutesLabel(a.durationSeconds)} · {dayLabel(a.completedAt)}
                        </span>
                      </button>
                    );
                  })}
                </>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
