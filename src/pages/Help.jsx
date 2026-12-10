import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight, LifeBuoy, Search, X } from 'lucide-react';
import { helpArticles } from '@/lib/mockData';
import { searchHelpArticles } from '@/lib/help';
import HelpCenterShell from '@/components/help/HelpCenterShell';
import AppPage from '@/components/patterns/AppPage';
import { Surface } from '@/components/patterns/Surface';
import { InteractiveRow } from '@/components/patterns/InteractiveRow';
import { MarketingSection } from '@/components/public/MarketingSection';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { cn } from '@/lib/utils';

const SUGGESTED_QUERIES = [
  { label: 'Supported formats', query: 'supported formats' },
  { label: 'Recognition failed', query: 'recognition failed' },
  { label: 'Practice setup', query: 'practice setup' },
  { label: 'Plan limits', query: 'plan limits' },
];

export default function Help() {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const searchInputRef = useRef(null);
  const searchSectionRef = useRef(null);

  useEffect(() => {
    if (location.search.includes('topic=')) {
      navigate('/help', { replace: true });
    }
  }, [location.search, navigate]);

  useEffect(() => {
    if (location.hash === '#help-search') {
      const timer = window.setTimeout(() => {
        searchSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        searchInputRef.current?.focus({ preventScroll: true });
      }, 60);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [location.hash]);

  const trimmedQuery = query.trim();
  const isSearching = Boolean(trimmedQuery);

  const displayedArticles = useMemo(
    () => (isSearching ? searchHelpArticles(helpArticles, trimmedQuery) : helpArticles),
    [isSearching, trimmedQuery]
  );

  const handleClearSearch = () => {
    setQuery('');
    searchInputRef.current?.focus({ preventScroll: true });
  };

  return (
    <HelpCenterShell>
      <AppPage size="full" padding="none" data-qa="help-center-page">
        {/* 1. Search-First Hero */}
        <MarketingSection tone="panel" border="b" className="py-12 md:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-10">
            <div className="mx-auto max-w-2xl text-center">
              <p className="type-eyebrow text-ink-tertiary">Yueora Help Center</p>
              <h1 className="mt-3 type-marketing-title text-ink-primary">How can we help?</h1>
              <p className="mt-3 type-marketing-body text-ink-secondary">
                Find answers, learn how Yueora works, and get back to making music.
              </p>

              <form
                id="help-search"
                ref={searchSectionRef}
                role="search"
                aria-label="Search Help Center"
                className="relative mt-7 scroll-mt-24 text-left"
                onSubmit={(e) => e.preventDefault()}
              >
                <label htmlFor="help-search-input" className="sr-only">
                  Search for a question or problem
                </label>
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 inset-y-0 my-auto icon-sm text-ink-tertiary"
                />
                <Input
                  ref={searchInputRef}
                  id="help-search-input"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && query) {
                      e.preventDefault();
                      setQuery('');
                    }
                  }}
                  placeholder="Search for a question or problem..."
                  aria-label="Search for a question or problem"
                  data-qa="help-search-input"
                  className={cn('pl-10', query && 'pr-10')}
                />
                {query && (
                  <div className="absolute right-1.5 inset-y-0 flex items-center">
                    <IconButton
                      type="button"
                      icon={X}
                      label="Clear search"
                      tone="quiet"
                      size="sm"
                      onClick={handleClearSearch}
                      data-qa="help-search-clear"
                    />
                  </div>
                )}
              </form>

              {!isSearching && (
                <div
                  className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5"
                  aria-label="Suggested searches"
                >
                  <span className="type-metadata text-ink-tertiary">Try:</span>
                  {SUGGESTED_QUERIES.map((chip) => (
                    <Button
                      key={chip.query}
                      type="button"
                      intent="quiet"
                      size="xs"
                      onClick={() => setQuery(chip.query)}
                      data-qa="help-search-suggestion"
                    >
                      {chip.label}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </MarketingSection>

        {/* 2. Flat All Articles Directory / Search Results */}
        <MarketingSection className="py-12 md:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-10">
            <div className="mx-auto max-w-3xl">
              {isSearching ? (
                <section aria-label="Search results" data-qa="help-search-results">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4">
                    <h2 className="type-section-title text-ink-primary">
                      {displayedArticles.length}{' '}
                      {displayedArticles.length === 1 ? 'result' : 'results'} for &ldquo;{trimmedQuery}&rdquo;
                    </h2>
                    <Button
                      type="button"
                      intent="quiet"
                      size="xs"
                      onClick={handleClearSearch}
                      data-qa="help-search-clear-inline"
                    >
                      Clear search
                    </Button>
                  </div>

                  {displayedArticles.length > 0 ? (
                    <Surface asChild divided tone="panel">
                      <ul>
                        {displayedArticles.map((article) => (
                          <li key={article.slug}>
                            <InteractiveRow asChild>
                              <Link
                                to={`/help/${article.slug}`}
                                className="flex items-center justify-between gap-4 px-5 py-4"
                                data-qa="help-article-link"
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <p className="type-body-small font-medium text-ink-primary">
                                    {article.title}
                                  </p>
                                  {article.excerpt && (
                                    <p className="type-metadata text-ink-secondary">
                                      {article.excerpt}
                                    </p>
                                  )}
                                </div>
                                <ChevronRight
                                  aria-hidden="true"
                                  className="icon-sm shrink-0 text-ink-tertiary"
                                />
                              </Link>
                            </InteractiveRow>
                          </li>
                        ))}
                      </ul>
                    </Surface>
                  ) : (
                    <Surface padding="lg" tone="panel" className="text-center" data-qa="help-search-empty">
                      <p className="type-subsection text-ink-primary">No articles found.</p>
                      <p className="mt-1.5 type-body-small text-ink-secondary">
                        Try different keywords or clear your search to browse all articles.
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                        <Button
                          type="button"
                          intent="secondary"
                          size="sm"
                          onClick={handleClearSearch}
                          data-qa="help-empty-clear-button"
                        >
                          Clear search
                        </Button>
                        <Button intent="primary" size="sm" asChild>
                          <Link to="/contact" data-qa="help-empty-contact-link">
                            Contact Us
                          </Link>
                        </Button>
                      </div>
                    </Surface>
                  )}
                </section>
              ) : (
                <section aria-labelledby="help-directory-heading" data-qa="help-articles-directory">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4">
                    <h2 id="help-directory-heading" className="type-section-title text-ink-primary">
                      All Articles
                    </h2>
                    <span className="type-metadata text-ink-tertiary" data-qa="help-articles-count">
                      {displayedArticles.length}{' '}
                      {displayedArticles.length === 1 ? 'article' : 'articles'}
                    </span>
                  </div>

                  <Surface asChild divided tone="panel" data-qa="help-articles-list">
                    <ul>
                      {displayedArticles.map((article) => (
                        <li key={article.slug}>
                          <InteractiveRow asChild>
                            <Link
                              to={`/help/${article.slug}`}
                              className="flex items-center justify-between gap-4 px-5 py-4"
                              data-qa="help-article-link"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <p className="type-body-small font-medium text-ink-primary">
                                  {article.title}
                                </p>
                                {article.excerpt && (
                                  <p className="type-metadata text-ink-secondary">
                                    {article.excerpt}
                                  </p>
                                )}
                              </div>
                              <ChevronRight
                                aria-hidden="true"
                                className="icon-sm shrink-0 text-ink-tertiary"
                              />
                            </Link>
                          </InteractiveRow>
                        </li>
                      ))}
                    </ul>
                  </Surface>
                </section>
              )}
            </div>
          </div>
        </MarketingSection>

        {/* 3. Single Contact Us Escalation */}
        <MarketingSection tone="panel" border="t" className="py-12 md:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-10">
            <div className="mx-auto flex max-w-3xl flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="type-section-title text-ink-primary">Still need help?</h2>
                <p className="mt-1 type-body text-ink-secondary">
                  Can&apos;t find what you&apos;re looking for? Our team is here to help.
                </p>
              </div>
              <Button intent="primary" size="md" asChild className="shrink-0 self-start sm:self-auto">
                <Link to="/contact" data-qa="help-contact-us">
                  <LifeBuoy aria-hidden="true" />
                  <span>Contact Us</span>
                </Link>
              </Button>
            </div>
          </div>
        </MarketingSection>
      </AppPage>
    </HelpCenterShell>
  );
}
