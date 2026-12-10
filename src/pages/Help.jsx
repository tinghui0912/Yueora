import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Search, ChevronRight, LifeBuoy, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { helpArticles, helpCategories } from '@/lib/mockData';
import {
  getHelpArticleGroups,
  getHelpContentTypeMeta,
  getPopulatedHelpCategories,
  searchHelpArticles,
} from '@/lib/help';
import HelpCenterShell from '@/components/help/HelpCenterShell';
import MarketingSection from '@/components/public/MarketingSection';
import AppPage from '@/components/patterns/AppPage';
import { Surface } from '@/components/patterns/Surface';
import { InteractiveRow } from '@/components/patterns/InteractiveRow';
import { FilterTabs, FilterTab } from '@/components/patterns/FilterTabs';

const SUGGESTED_QUERIES = [
  { label: 'Supported formats', query: 'formats' },
  { label: 'Recognition failed', query: 'recognition' },
  { label: 'Practice setup', query: 'practice' },
  { label: 'Plan limits', query: 'plans' },
];

export default function Help() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const searchSectionRef = useRef(null);
  const searchInputRef = useRef(null);

  const populatedCategories = useMemo(
    () => getPopulatedHelpCategories(helpCategories, helpArticles),
    []
  );
  const articleGroups = useMemo(
    () => getHelpArticleGroups(helpCategories, helpArticles),
    []
  );

  const topicParam = searchParams.get('topic');
  const contactParam = searchParams.get('contact');

  const [selectedCategory, setSelectedCategory] = useState(() =>
    topicParam && populatedCategories.includes(topicParam) ? topicParam : 'all'
  );
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (contactParam === 'support') {
      navigate('/support/new', { replace: true });
    }
  }, [contactParam, navigate]);

  // Redirect legacy ?topic= URLs cleanly to /help while preserving valid category selection in place.
  useEffect(() => {
    if (topicParam === null) return;
    if (populatedCategories.includes(topicParam)) {
      setSelectedCategory(topicParam);
    } else {
      setSelectedCategory('all');
    }
    navigate('/help', { replace: true });
  }, [topicParam, populatedCategories, navigate]);

  useEffect(() => {
    if (location.hash === '#help-search') {
      searchSectionRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      searchInputRef.current?.focus({ preventScroll: true });
    }
  }, [location.hash]);

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;

  const searchResults = useMemo(
    () => (isSearching ? searchHelpArticles(helpArticles, trimmedQuery) : []),
    [isSearching, trimmedQuery]
  );

  const visibleGroups = useMemo(() => {
    if (selectedCategory === 'all') return articleGroups;
    return articleGroups.filter((g) => g.category === selectedCategory);
  }, [articleGroups, selectedCategory]);

  const handleClearSearch = () => {
    setQuery('');
    searchInputRef.current?.focus({ preventScroll: true });
  };

  return (
    <HelpCenterShell>
      <AppPage size="full" padding="none" data-qa="help-center-page">
        {/* 1. Search-First Commercial SaaS Hero */}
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

        {isSearching ? (
          <MarketingSection tone="canvas" className="py-12 md:py-16">
            <div className="mx-auto max-w-4xl px-4 sm:px-6 md:px-10 space-y-5" data-qa="help-search-section">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="type-caption text-ink-tertiary" data-qa="help-search-summary">
                  {searchResults.length === 0
                    ? 'Search results'
                    : `${searchResults.length} ${searchResults.length === 1 ? 'result' : 'results'} for “${trimmedQuery}”`}
                </h2>
                <Button
                  type="button"
                  intent="quiet"
                  size="xs"
                  onClick={handleClearSearch}
                  data-qa="help-clear-results"
                >
                  Clear search
                </Button>
              </div>

              {searchResults.length === 0 ? (
                <Surface padding="lg" className="text-center" data-qa="help-search-empty">
                  <div className="flex flex-col items-center gap-2">
                    <Search aria-hidden="true" className="icon-lg text-ink-tertiary" />
                    <p className="mt-1 type-section-title text-ink-primary">No articles found</p>
                    <p className="type-body-small text-ink-secondary">
                      Try different keywords or clear your search to browse all articles.
                    </p>
                    <Button
                      type="button"
                      intent="secondary"
                      size="sm"
                      className="mt-2"
                      onClick={handleClearSearch}
                      data-qa="help-search-empty-clear"
                    >
                      Clear search
                    </Button>
                  </div>
                </Surface>
              ) : (
                <Surface asChild divided data-qa="help-search-results">
                  <ul>
                    {searchResults.map((a) => {
                      const typeMeta = getHelpContentTypeMeta(a);
                      return (
                        <li key={a.slug}>
                          <InteractiveRow asChild>
                            <Link
                              to={`/help/${a.slug}`}
                              className="flex w-full items-center gap-3 px-4 py-4 text-left"
                              data-qa="help-article-link"
                            >
                              <span className="min-w-0 flex-1">
                                <span className="flex flex-wrap items-center gap-2">
                                  <span className="type-subsection text-ink-primary">{a.title}</span>
                                  <Badge variant="outline">{typeMeta.label}</Badge>
                                  <span className="type-metadata text-ink-tertiary">{a.category}</span>
                                </span>
                                <span className="mt-1 block type-body-small text-ink-secondary">{a.excerpt}</span>
                              </span>
                              <ChevronRight aria-hidden="true" className="icon-sm shrink-0 text-ink-tertiary" />
                            </Link>
                          </InteractiveRow>
                        </li>
                      );
                    })}
                  </ul>
                </Surface>
              )}
            </div>
          </MarketingSection>
        ) : (
          /* 2. Balanced Commercial SaaS Article Directory */
          <MarketingSection tone="canvas" className="py-12 md:py-16">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-10" data-qa="help-all-articles">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="type-eyebrow text-ink-tertiary">Knowledge Base</p>
                  <h2 id="help-all-articles-heading" className="mt-1.5 type-section-title text-ink-primary">
                    All Help Articles
                  </h2>
                </div>
                <span className="type-metadata text-ink-tertiary" data-qa="help-total-count">
                  {helpArticles.length} articles across {populatedCategories.length} categories
                </span>
              </div>

              <FilterTabs
                aria-label="Filter articles by category"
                className="mt-6"
                data-qa="help-category-filters"
              >
                <FilterTab
                  active={selectedCategory === 'all'}
                  onClick={() => setSelectedCategory('all')}
                  data-qa="help-filter-all"
                >
                  All articles
                </FilterTab>
                {populatedCategories.map((category) => (
                  <FilterTab
                    key={category}
                    active={selectedCategory === category}
                    onClick={() => setSelectedCategory(category)}
                    data-qa="help-filter-category"
                    data-category={category}
                  >
                    {category}
                  </FilterTab>
                ))}
              </FilterTabs>

              {selectedCategory === 'all' ? (
                <div className="mt-8 space-y-6" data-qa="help-all-articles-list">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {visibleGroups
                      .filter((g) => g.category !== 'Troubleshooting')
                      .map((group) => (
                        <Surface
                          key={group.category}
                          tone="panel"
                          padding="lg"
                          data-qa="help-article-group"
                          data-category={group.category}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0 space-y-1">
                              <h3 className="type-panel-title text-ink-primary">{group.category}</h3>
                              {group.description && (
                                <p className="type-body-small text-ink-secondary">{group.description}</p>
                              )}
                            </div>
                            <Badge variant="outline" shape="counter" className="shrink-0">
                              {group.articles.length}
                            </Badge>
                          </div>

                          <Separator className="my-4" />

                          <ul className="space-y-1">
                            {group.articles.map((article) => {
                              const typeMeta = getHelpContentTypeMeta(article);
                              return (
                                <li key={article.slug}>
                                  <InteractiveRow asChild>
                                    <Link
                                      to={`/help/${article.slug}`}
                                      className="-mx-2.5 flex items-center justify-between gap-3 px-2.5 py-2"
                                      data-qa="help-article-link"
                                    >
                                      <span className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                        <span className="type-body-small font-medium text-ink-primary">
                                          {article.title}
                                        </span>
                                        {article.type !== 'guide' && (
                                          <span className="type-metadata text-ink-tertiary">
                                            {typeMeta.label}
                                          </span>
                                        )}
                                      </span>
                                      <ChevronRight
                                        aria-hidden="true"
                                        className="icon-xs shrink-0 text-ink-tertiary"
                                      />
                                    </Link>
                                  </InteractiveRow>
                                </li>
                              );
                            })}
                          </ul>
                        </Surface>
                      ))}
                  </div>

                  {visibleGroups
                    .filter((g) => g.category === 'Troubleshooting')
                    .map((group) => (
                      <Surface
                        key={group.category}
                        tone="panel"
                        padding="lg"
                        data-qa="help-article-group"
                        data-category={group.category}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 space-y-1">
                            <h3 className="type-panel-title text-ink-primary">{group.category}</h3>
                            {group.description && (
                              <p className="type-body-small text-ink-secondary">{group.description}</p>
                            )}
                          </div>
                          <Badge variant="outline" shape="counter" className="shrink-0">
                            {group.articles.length}
                          </Badge>
                        </div>

                        <Separator className="my-4" />

                        <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1">
                          {group.articles.map((article) => {
                            const typeMeta = getHelpContentTypeMeta(article);
                            return (
                              <li key={article.slug}>
                                <InteractiveRow asChild>
                                  <Link
                                    to={`/help/${article.slug}`}
                                    className="-mx-2.5 flex items-center justify-between gap-3 px-2.5 py-2"
                                    data-qa="help-article-link"
                                  >
                                    <span className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                      <span className="type-body-small font-medium text-ink-primary">
                                        {article.title}
                                      </span>
                                      {article.type !== 'guide' && (
                                        <span className="type-metadata text-ink-tertiary">
                                          {typeMeta.label}
                                        </span>
                                      )}
                                    </span>
                                    <ChevronRight
                                      aria-hidden="true"
                                      className="icon-xs shrink-0 text-ink-tertiary"
                                    />
                                  </Link>
                                </InteractiveRow>
                              </li>
                            );
                          })}
                        </ul>
                      </Surface>
                    ))}
                </div>
              ) : (
                <div className="mt-8 max-w-4xl space-y-4" data-qa="help-all-articles-list">
                  {visibleGroups.map((group) => (
                    <section
                      key={group.category}
                      aria-label={group.category}
                      data-qa="help-article-group"
                      data-category={group.category}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="type-panel-title text-ink-primary">{group.category}</h3>
                        {group.description && (
                          <p className="type-body-small text-ink-secondary">{group.description}</p>
                        )}
                      </div>
                      <Surface asChild divided tone="panel" className="mt-4">
                        <ul>
                          {group.articles.map((article) => {
                            const typeMeta = getHelpContentTypeMeta(article);
                            return (
                              <li key={article.slug}>
                                <InteractiveRow asChild>
                                  <Link
                                    to={`/help/${article.slug}`}
                                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                                    data-qa="help-article-link"
                                  >
                                    <span className="min-w-0 flex-1">
                                      <span className="flex flex-wrap items-center gap-2">
                                        <span className="type-body-small font-medium text-ink-primary">
                                          {article.title}
                                        </span>
                                        <Badge variant="outline">{typeMeta.label}</Badge>
                                      </span>
                                      <span className="mt-1 block type-body-small text-ink-secondary">
                                        {article.excerpt}
                                      </span>
                                    </span>
                                    <ChevronRight aria-hidden="true" className="icon-sm shrink-0 text-ink-tertiary" />
                                  </Link>
                                </InteractiveRow>
                              </li>
                            );
                          })}
                        </ul>
                      </Surface>
                    </section>
                  ))}
                </div>
              )}
            </div>
          </MarketingSection>
        )}

        {/* 3. Calm Escalation Band */}
        <MarketingSection tone="panel" border="t" className="py-12 md:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-10" data-qa="help-contact-box">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
              <div>
                <p className="type-eyebrow text-ink-tertiary">Direct Support</p>
                <h2 className="mt-1.5 type-section-title text-ink-primary">Still need help?</h2>
                <p className="mt-1.5 type-body-small text-ink-secondary">
                  Can&apos;t find what you&apos;re looking for? Our support team is here to help.
                </p>
              </div>
              <Button intent="primary" size="md" asChild className="shrink-0 self-start sm:self-auto">
                <Link to="/support/new" data-qa="help-contact-support">
                  <LifeBuoy aria-hidden="true" />
                  <span>Contact Support</span>
                </Link>
              </Button>
            </div>
          </div>
        </MarketingSection>
      </AppPage>
    </HelpCenterShell>
  );
}
