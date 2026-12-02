import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Search, ChevronRight, LifeBuoy, X, ArrowLeft } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Badge } from '@/components/ui/badge';
import { helpArticles, helpCategories } from '@/lib/mockData';
import {
  getHelpContentTypeMeta,
  getPopularQuestions,
  getPopulatedHelpCategories,
  getTopicArticles,
  getTopicCardsData,
  HELP_TOPIC_DESCRIPTIONS,
  searchHelpArticles,
} from '@/lib/help';
import HelpCenterShell from '@/components/help/HelpCenterShell';
import AppPage from '@/components/patterns/AppPage';
import { Surface, StretchedSurfaceLink } from '@/components/patterns/Surface';
import { InteractiveRow } from '@/components/patterns/InteractiveRow';
import ContactSupportDialog from '@/components/help/ContactSupportDialog';

export default function Help() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const searchSectionRef = useRef(null);
  const searchInputRef = useRef(null);
  const populatedCategories = useMemo(
    () => getPopulatedHelpCategories(helpCategories, helpArticles),
    []
  );
  const topicCards = useMemo(
    () => getTopicCardsData(helpCategories, helpArticles),
    []
  );

  const topicParam = searchParams.get('topic');
  const contactParam = searchParams.get('contact');
  const activeTopic = populatedCategories.includes(topicParam) ? topicParam : null;

  const [query, setQuery] = useState('');
  const [supportOpen, setSupportOpen] = useState(contactParam === 'support');

  useEffect(() => {
    if (contactParam === 'support') {
      setSupportOpen(true);
    }
  }, [contactParam]);

  useEffect(() => {
    if (location.hash === '#help-search') {
      searchSectionRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      searchInputRef.current?.focus({ preventScroll: true });
    }
  }, [location.hash]);

  const handleSupportOpenChange = (nextOpen) => {
    setSupportOpen(nextOpen);
    if (!nextOpen && searchParams.get('contact')) {
      const next = new URLSearchParams(searchParams);
      next.delete('contact');
      setSearchParams(next, { replace: true });
    }
  };

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;

  const popularQuestions = useMemo(() => getPopularQuestions(helpArticles), []);
  const topicArticles = useMemo(
    () => (activeTopic ? getTopicArticles(helpArticles, activeTopic) : []),
    [activeTopic]
  );
  const searchResults = useMemo(
    () => (isSearching ? searchHelpArticles(helpArticles, trimmedQuery) : []),
    [isSearching, trimmedQuery]
  );

  const handleClearSearch = () => {
    setQuery('');
  };

  return (
    <HelpCenterShell onContactSupport={() => handleSupportOpenChange(true)}>
      <AppPage size="standard" className="pb-16" data-qa="help-center-page">
        <header>
          <h1 className="type-page-title text-ink-primary">Help &amp; Support</h1>
          <p className="mt-2 max-w-2xl type-body text-ink-secondary">
            Find answers, learn how Yueora works, and get help when you need it.
          </p>
        </header>

        <form
          id="help-search"
          ref={searchSectionRef}
          role="search"
          aria-label="Search Help & Support"
          className="relative mt-6 scroll-mt-24"
          onSubmit={(e) => e.preventDefault()}
        >
          <label htmlFor="help-search-input" className="sr-only">
            Search guides, questions and solutions
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 inset-y-0 my-auto icon-sm text-ink-tertiary"
          />
          <Input
            ref={searchInputRef}
            id="help-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search guides, questions and solutions..."
            aria-label="Search guides, questions and solutions"
            data-qa="help-search-input"
            className={cn('pl-9', query && 'pr-10')}
          />
          {query && (
            <div className="absolute right-1 inset-y-0 flex items-center">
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

        {isSearching ? (
          <section className="mt-8 space-y-6" aria-label="Search results" data-qa="help-search-section">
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
              <div className="space-y-8">
                <Surface padding="lg" className="text-center" data-qa="help-search-empty">
                  <div className="flex flex-col items-center gap-2">
                    <Search aria-hidden="true" className="icon-lg text-ink-tertiary" />
                    <p className="mt-1 type-section-title text-ink-primary">No articles found</p>
                    <p className="type-body-small text-ink-secondary">
                      Try different keywords or browse topics below.
                    </p>
                    <Button
                      type="button"
                      intent="secondary"
                      size="sm"
                      className="mt-2"
                      onClick={handleClearSearch}
                    >
                      Clear search
                    </Button>
                  </div>
                </Surface>

                <div data-qa="help-empty-topics-fallback">
                  <h3 className="type-caption text-ink-tertiary">Browse by Topic</h3>
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {topicCards.map((topicItem) => (
                      <Surface
                        key={topicItem.topic}
                        interactive
                        padding="md"
                        className="relative flex flex-col justify-between gap-4"
                        data-qa="help-topic-card"
                      >
                        <StretchedSurfaceLink
                          to={`/help?topic=${encodeURIComponent(topicItem.topic)}`}
                          aria-label={`${topicItem.topic} (${topicItem.count} ${topicItem.count === 1 ? 'article' : 'articles'})`}
                          onClick={handleClearSearch}
                        />
                        <div className="space-y-1">
                          <h4 className="type-subsection text-ink-primary">{topicItem.topic}</h4>
                          <p className="type-body-small text-ink-secondary">{topicItem.description}</p>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="type-metadata text-ink-tertiary">
                            {topicItem.count} {topicItem.count === 1 ? 'article' : 'articles'}
                          </span>
                          <ChevronRight aria-hidden="true" className="icon-sm shrink-0 text-ink-tertiary" />
                        </div>
                      </Surface>
                    ))}
                  </div>
                </div>
              </div>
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
                            className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
                            data-qa="help-article-link"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="flex flex-wrap items-center gap-2">
                                <span className="type-body-small font-medium text-ink-primary">{a.title}</span>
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
          </section>
        ) : activeTopic ? (
          <section className="mt-8 space-y-6" aria-labelledby="help-selected-topic-heading" data-qa="help-topic-detail">
            <div>
              <Button intent="quiet" size="sm" asChild className="-ml-2">
                <Link to="/help" data-qa="help-back-all-topics">
                  <ArrowLeft aria-hidden="true" />
                  <span>All topics</span>
                </Link>
              </Button>
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 id="help-selected-topic-heading" className="type-section-title text-ink-primary">
                    {activeTopic}
                  </h2>
                  {HELP_TOPIC_DESCRIPTIONS[activeTopic] && (
                    <p className="mt-1 type-body-small text-ink-secondary">
                      {HELP_TOPIC_DESCRIPTIONS[activeTopic]}
                    </p>
                  )}
                </div>
                <span className="type-metadata text-ink-tertiary" data-qa="help-selected-topic-count">
                  {topicArticles.length} {topicArticles.length === 1 ? 'article' : 'articles'}
                </span>
              </div>
            </div>

            <Surface asChild divided data-qa="help-topic-articles">
              <ul>
                {topicArticles.map((a) => {
                  const typeMeta = getHelpContentTypeMeta(a);
                  return (
                    <li key={a.slug}>
                      <InteractiveRow asChild>
                        <Link
                          to={`/help/${a.slug}`}
                          className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
                          data-qa="help-article-link"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="type-body-small font-medium text-ink-primary">{a.title}</span>
                              <Badge variant="outline">{typeMeta.label}</Badge>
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
          </section>
        ) : (
          <div className="mt-10 space-y-12">
            {popularQuestions.length > 0 && (
              <section aria-labelledby="help-popular-heading" data-qa="help-popular-questions">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="help-popular-heading" className="type-caption text-ink-tertiary">
                    Popular Questions
                  </h2>
                  <span className="type-metadata text-ink-tertiary">Curated quick answers</span>
                </div>
                <Surface asChild divided className="mt-3">
                  <ul>
                    {popularQuestions.map((item) => {
                      const typeMeta = getHelpContentTypeMeta(item.article);
                      return (
                        <li key={item.slug}>
                          <InteractiveRow asChild>
                            <Link
                              to={`/help/${item.slug}`}
                              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                              data-qa="help-popular-link"
                            >
                              <span className="min-w-0 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                                <span className="type-body-small font-medium text-ink-primary">{item.question}</span>
                                <span className="type-metadata text-ink-tertiary">{typeMeta.label}</span>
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
            )}

            <section aria-labelledby="help-topics-heading" data-qa="help-browse-topics">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="help-topics-heading" className="type-caption text-ink-tertiary">
                  Browse by Topic
                </h2>
                <span className="type-metadata text-ink-tertiary">
                  {topicCards.length} topics · {helpArticles.length} articles
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" data-qa="help-topic-grid">
                {topicCards.map((topicItem) => (
                  <Surface
                    key={topicItem.topic}
                    interactive
                    padding="md"
                    className="relative flex flex-col justify-between gap-4"
                    data-qa="help-topic-card"
                    data-topic={topicItem.topic}
                  >
                    <StretchedSurfaceLink
                      to={`/help?topic=${encodeURIComponent(topicItem.topic)}`}
                      aria-label={`${topicItem.topic} (${topicItem.count} ${topicItem.count === 1 ? 'article' : 'articles'})`}
                      data-qa="help-topic-card-link"
                    />
                    <div className="space-y-1.5">
                      <h3 className="type-subsection text-ink-primary">{topicItem.topic}</h3>
                      <p className="type-body-small text-ink-secondary">{topicItem.description}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="type-metadata text-ink-tertiary" data-qa="help-topic-card-count">
                        {topicItem.count} {topicItem.count === 1 ? 'article' : 'articles'}
                      </span>
                      <ChevronRight aria-hidden="true" className="icon-sm shrink-0 text-ink-tertiary" />
                    </div>
                  </Surface>
                ))}
              </div>
            </section>
          </div>
        )}

        <Surface className="mt-12" padding="md" data-qa="help-contact-box">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="type-section-title text-ink-primary">Still need help?</h2>
              <p className="mt-1 type-body-small text-ink-secondary">
                Our team is here to help.
              </p>
            </div>
            <Button
              intent="secondary"
              size="md"
              className="shrink-0 self-start sm:self-auto"
              onClick={() => setSupportOpen(true)}
              data-qa="help-contact-support"
            >
              <LifeBuoy aria-hidden="true" />
              <span>Contact Support</span>
            </Button>
          </div>
        </Surface>
      </AppPage>

      <ContactSupportDialog open={supportOpen} onOpenChange={handleSupportOpenChange} />
    </HelpCenterShell>
  );
}
