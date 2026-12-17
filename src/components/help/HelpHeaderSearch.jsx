import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight, Search, X } from 'lucide-react';
import { helpArticles } from '@/lib/mockData';
import { searchHelpArticles } from '@/lib/help';
import { IconButton } from '@/components/ui/icon-button';
import { cn } from '@/lib/utils';

const MAX_HEADER_RESULTS = 6;

/**
 * HelpHeaderSearch — Direct live search input for HelpCenterHeader on article pages.
 * Lets readers type a query and open matching Help articles directly in-place without
 * bouncing back to /help.
 *
 * @param {{
 *   variant?: 'desktop' | 'mobile',
 *   autoFocus?: boolean,
 *   onSelectArticle?: () => void,
 *   className?: string,
 * }} props
 */
export function HelpHeaderSearch({
  variant = 'desktop',
  autoFocus = false,
  onSelectArticle,
  className = '',
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const trimmedQuery = query.trim();
  const matches = useMemo(() => {
    if (!trimmedQuery) return [];
    return searchHelpArticles(helpArticles, trimmedQuery).slice(0, MAX_HEADER_RESULTS);
  }, [trimmedQuery]);

  const showDropdown = open && trimmedQuery.length > 0;

  useEffect(() => {
    setQuery('');
    setOpen(false);
    setActiveIndex(0);
  }, [pathname]);

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
    }
  }, [autoFocus]);

  useEffect(() => {
    setActiveIndex(0);
  }, [trimmedQuery]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSelect = (slug) => {
    setOpen(false);
    setQuery('');
    onSelectArticle?.();
    navigate(`/help/${slug}`);
  };

  const handleClear = () => {
    setQuery('');
    setOpen(false);
    setActiveIndex(0);
    inputRef.current?.focus();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      if (open || query) {
        event.preventDefault();
        setOpen(false);
        if (!open) setQuery('');
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      if (matches.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev + 1) % matches.length);
      return;
    }

    if (event.key === 'ArrowUp') {
      if (matches.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev - 1 + matches.length) % matches.length);
      return;
    }

    if (event.key === 'Enter') {
      if (matches.length > 0) {
        event.preventDefault();
        const target = matches[activeIndex] || matches[0];
        if (target?.slug) {
          handleSelect(target.slug);
        }
      }
    }
  };

  const isMobile = variant === 'mobile';

  return (
    <div
      ref={containerRef}
      className={cn('relative', isMobile ? 'w-full' : 'w-64 md:w-72 lg:w-96 xl:w-[480px]', className)}
    >
      <label htmlFor={isMobile ? 'help-header-search-mobile-input' : 'help-header-search-input'} className="sr-only">
        Search Help articles
      </label>
      <div className="relative flex items-center">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 inset-y-0 my-auto icon-sm text-brand"
        />
        <input
          ref={inputRef}
          id={isMobile ? 'help-header-search-mobile-input' : 'help-header-search-input'}
          type="search"
          role="combobox"
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          aria-controls={isMobile ? 'help-header-search-mobile-listbox' : 'help-header-search-listbox'}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            if (trimmedQuery) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search articles..."
          aria-label="Search Help articles"
          data-qa={isMobile ? 'help-header-search-mobile-input' : 'help-header-search-input'}
          className={cn(
            'flex h-10 min-h-10 w-full rounded-control border border-line-control bg-surface-panel pl-9 type-body-small text-ink-primary shadow-control transition-colors placeholder:text-ink-tertiary enabled:hover:border-ink-tertiary focus-visible:outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand',
            query ? 'pr-9' : 'pr-3'
          )}
        />
        {query && (
          <div className="absolute right-1 inset-y-0 flex items-center">
            <IconButton
              type="button"
              icon={X}
              label="Clear article search"
              tone="quiet"
              size="xs"
              onClick={handleClear}
              data-qa={isMobile ? 'help-header-search-mobile-clear' : 'help-header-search-clear'}
            />
          </div>
        )}
      </div>

      {showDropdown && (
        <div
          id={isMobile ? 'help-header-search-mobile-listbox' : 'help-header-search-listbox'}
          role="listbox"
          aria-label="Matching Help articles"
          data-qa={isMobile ? 'help-header-search-mobile-results' : 'help-header-search-results'}
          className={cn(
            'mt-2 overflow-hidden rounded-container border border-line-subtle bg-surface-raised shadow-overlay z-50',
            isMobile ? 'w-full' : 'absolute right-0 top-full w-96 max-w-[calc(100vw-2rem)]'
          )}
        >
          {matches.length > 0 ? (
            <ul className="divide-y divide-line-subtle">
              {matches.map((article, index) => {
                const isActive = index === activeIndex;
                return (
                  <li key={article.slug} role="option" aria-selected={isActive}>
                    <Link
                      to={`/help/${article.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        handleSelect(article.slug);
                      }}
                      data-qa="help-header-search-result"
                      className={cn(
                        'flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-neutral-hover focus-visible:outline-none focus-visible:bg-neutral-hover',
                        isActive && 'bg-neutral-hover'
                      )}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate type-body-small font-medium text-ink-primary">
                          {article.title}
                        </p>
                        <p className="truncate type-metadata text-ink-tertiary">
                          {article.category}
                        </p>
                      </div>
                      <ChevronRight
                        aria-hidden="true"
                        className="icon-xs shrink-0 text-ink-tertiary"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-4 py-5 text-center" data-qa="help-header-search-empty">
              <p className="type-body-small font-medium text-ink-primary">
                No matching articles found.
              </p>
              <p className="mt-1 type-metadata text-ink-tertiary">
                Try another keyword from your score or practice workflow.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default HelpHeaderSearch;
