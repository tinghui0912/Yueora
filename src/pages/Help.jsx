import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Search, ChevronRight, LifeBuoy, X } from 'lucide-react';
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
  searchHelpArticles,
} from '@/lib/help';
import PublicShell from '@/components/public/PublicShell';
import AppPage from '@/components/patterns/AppPage';
import { Surface } from '@/components/patterns/Surface';
import { InteractiveRow } from '@/components/patterns/InteractiveRow';
import { FilterTabs, FilterTab } from '@/components/patterns/FilterTabs';
import ContactSupportDialog from '@/components/help/ContactSupportDialog';

export default function Help() {
  const [searchParams, setSearchParams] = useSearchParams();
  const populatedCategories = useMemo(
    () => getPopulatedHelpCategories(helpCategories, helpArticles),
    []
  );
  const topicParam = searchParams.get('topic');
  const [query, setQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState(
    populatedCategories[0] || 'Getting Started'
  );
  const [supportOpen, setSupportOpen] = useState(false);

  const active = populatedCategories.includes(topicParam)
    ? topicParam
    : (populatedCategories.includes(selectedTopic) ? selectedTopic : (populatedCategories[0] || 'Getting Started'));

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;

  const popularQuestions = useMemo(() => getPopularQuestions(helpArticles), []);
  const topicArticles = useMemo(() => getTopicArticles(helpArticles, active), [active]);
  const searchResults = useMemo(
    () => (isSearching ? searchHelpArticles(helpArticles, trimmedQuery) : []),
    [isSearching, trimmedQuery]
  );

  const handleSelectTopic = (topic) => {
    setSelectedTopic(topic);
    if (isSearching) setQuery('');
    if (searchParams.get('topic')) {
      const next = new URLSearchParams(searchParams);
      next.delete('topic');
      setSearchParams(next, { replace: true });
    }
  };

  const handleClearSearch = () => {
    setQuery('');
  };

  return (
    <PublicShell>
      <AppPage size="form" className="pt-28 md:pt-32 pb-12" data-qa="help-center-page">
        <header>
          <h1 className="type-page-title text-ink-primary">Help &amp; Support</h1>
          <p className="mt-1.5 type-body text-ink-secondary">
            Find answers, learn how Yueora works, and get help when you need it.
          </p>
        </header>

        <form
          role="search"
          aria-label="Search Help & Support"
          className="relative mt-6"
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
                  <FilterTabs className="mt-2.5" aria-label="Help topics">
                    {populatedCategories.map((c) => (
                      <FilterTab
                        key={c}
                        active={false}
                        onClick={() => handleSelectTopic(c)}
                      >
                        {c}
                      </FilterTab>
                    ))}
                  </FilterTabs>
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
        ) : (
          <div className="mt-8 space-y-10">
            {popularQuestions.length > 0 && (
              <section aria-labelledby="help-popular-heading" data-qa="help-popular-questions">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="help-popular-heading" className="type-caption text-ink-tertiary">
                    Popular Questions
                  </h2>
                  <span className="type-metadata text-ink-tertiary">Curated quick answers</span>
                </div>
                <Surface asChild divided className="mt-2.5">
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
                              <span className="min-w-0 flex flex-wrap items-center gap-2">
                                <span className="type-body-small font-medium text-ink-primary">{item.question}</span>
                                <Badge variant="outline">{typeMeta.label}</Badge>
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
              <h2 id="help-topics-heading" className="type-caption text-ink-tertiary">
                Browse by Topic
              </h2>

              <FilterTabs className="mt-2.5" aria-label="Help topics">
                {populatedCategories.map((c) => (
                  <FilterTab
                    key={c}
                    active={active === c}
                    onClick={() => handleSelectTopic(c)}
                  >
                    {c}
                  </FilterTab>
                ))}
              </FilterTabs>

              <Surface asChild divided className="mt-4" data-qa="help-topic-articles">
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
          </div>
        )}

        <Surface className="mt-10" padding="md" data-qa="help-contact-box">
          <h2 className="type-section-title text-ink-primary">Still need help?</h2>
          <p className="mt-1 type-body-small text-ink-secondary">
            Reach out and we’ll get back to you.
          </p>
          <Button
            intent="secondary"
            size="md"
            className="mt-4"
            onClick={() => setSupportOpen(true)}
            data-qa="help-contact-support"
          >
            <LifeBuoy aria-hidden="true" />
            <span>Contact support</span>
          </Button>
        </Surface>
      </AppPage>

      <ContactSupportDialog open={supportOpen} onOpenChange={setSupportOpen} />
    </PublicShell>
  );
}
