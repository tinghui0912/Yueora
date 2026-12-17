import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ChevronRight,
  CreditCard,
  LifeBuoy,
  Mic,
  Music2,
  Rocket,
  Search,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { helpArticles, helpCategories } from '@/lib/mockData';
import {
  findHelpCategoryByTopicParam,
  getHelpArticleGroups,
  getHelpCategorySlug,
  searchHelpArticles,
} from '@/lib/help';
import HelpCenterShell from '@/components/help/HelpCenterShell';
import HelpCategoryCard from '@/components/help/HelpCategoryCard';
import AppPage from '@/components/patterns/AppPage';
import { Surface } from '@/components/patterns/Surface';
import { InteractiveRow } from '@/components/patterns/InteractiveRow';
import { MarketingSection } from '@/components/public/MarketingSection';
import PublicPageHero from '@/components/public/PublicPageHero';
import MarketingCtaBand from '@/components/public/MarketingCtaBand';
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

const CATEGORY_ICONS = {
  'Getting Started': Rocket,
  Repertoire: BookOpen,
  'Imports & Recognition': Upload,
  Practice: Music2,
  'Preserved Takes': Mic,
  'Account & Billing': CreditCard,
  Troubleshooting: Wrench,
};

const CATEGORY_DESCRIPTIONS = {
  'Getting Started': 'Set up your workspace, add your first score, and learn the essentials.',
  Repertoire: 'Organize scores, folders, editions, tags, and library sharing.',
  'Imports & Recognition': 'Supported formats, PDF/image scanning, and recognition review.',
  Practice: 'Configure Practice Stand options, tempo controls, loops, and visual cues.',
  'Preserved Takes': 'Record sessions, manage saved takes, and export or share performances.',
  'Account & Billing': 'Manage plans, billing details, sign-in security, and preferences.',
  Troubleshooting: 'Resolve upload errors, recognition mismatches, audio input, and playback issues.',
};

export default function Help() {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const searchInputRef = useRef(null);
  const searchSectionRef = useRef(null);

  const trimmedQuery = query.trim();
  const isSearching = Boolean(trimmedQuery);

  const displayedArticles = useMemo(
    () => (isSearching ? searchHelpArticles(helpArticles, trimmedQuery) : helpArticles),
    [isSearching, trimmedQuery]
  );

  const articleGroups = useMemo(
    () => getHelpArticleGroups(helpCategories, helpArticles),
    []
  );

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const rawTopic = params.get('topic');
    if (rawTopic) {
      const matched = findHelpCategoryByTopicParam(helpCategories, rawTopic);
      const firstSlug = matched
        ? articleGroups.find((g) => g.category === matched)?.articles?.[0]?.slug
        : null;
      navigate(firstSlug ? `/help/${firstSlug}` : '/help', { replace: true });
    }
  }, [articleGroups, location.search, navigate]);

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

  const handleClearSearch = () => {
    setQuery('');
    searchInputRef.current?.focus({ preventScroll: true });
  };

  return (
    <HelpCenterShell>
      <AppPage size="full" padding="none" data-qa="help-center-page">
        {/* 1. Search-First Branded Lilac Hero */}
        <PublicPageHero
          tone="lilac"
          border="b"
          align="center"
          density="standard"
          eyebrow="Yueora Help Center"
          title="How can we help?"
          description="Find answers, learn how Yueora works, and get back to making music."
          data-qa="help-hero"
        >
          <form
            id="help-search"
            ref={searchSectionRef}
            role="search"
            aria-label="Search Help Center"
            className="relative scroll-mt-24 text-left"
            onSubmit={(e) => e.preventDefault()}
          >
            <label htmlFor="help-search-input" className="sr-only">
              Search for a question or problem
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 inset-y-0 my-auto icon-sm text-brand"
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
              className="mt-4 flex flex-wrap items-center justify-center gap-2"
              aria-label="Suggested searches"
            >
              <span className="type-metadata font-medium text-ink-primary">Try:</span>
              {SUGGESTED_QUERIES.map((chip) => (
                <Button
                  key={chip.query}
                  type="button"
                  intent="subtle"
                  size="xs"
                  onClick={() => setQuery(chip.query)}
                  data-qa="help-search-suggestion"
                >
                  {chip.label}
                </Button>
              ))}
            </div>
          )}
        </PublicPageHero>

        {/* 2. Responsive Category Card Grid / Search Results */}
        <MarketingSection tone="canvas" className="py-12 md:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-10">
            {isSearching ? (
              <section aria-label="Search results" className="mx-auto max-w-3xl" data-qa="help-search-results">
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
                    </div>
                  </Surface>
                )}
              </section>
            ) : (
              <div
                className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6"
                data-qa="help-articles-directory"
              >
                {articleGroups.map((group) => {
                  const slug = getHelpCategorySlug(group.category);
                  const firstSlug = group.articles[0]?.slug;
                  return (
                    <HelpCategoryCard
                      key={group.category}
                      id={`help-category-${slug}`}
                      title={group.category}
                      description={CATEGORY_DESCRIPTIONS[group.category]}
                      articleCount={group.articles.length}
                      icon={CATEGORY_ICONS[group.category] || BookOpen}
                      to={firstSlug ? `/help/${firstSlug}` : '/help'}
                      dataQa="help-article-group"
                    />
                  );
                })}
              </div>
            )}
          </div>
        </MarketingSection>

        {/* 3. High-Impact Cobalt Support CTA Band */}
        <MarketingCtaBand
          tone="brand"
          density="standard"
          eyebrow="Personal Support"
          title="Still need help?"
          italicTitle="We’re here to help."
          description="Tell us what happened and we'll help you get back to the music."
          actionEyebrow="Direct Support"
          actionTitle="Reach Yueora Support"
          actionDescription="Send us a note directly and our team will reply by email."
          actionNote="Direct Email Reply · Self-Service First"
          data-qa="help-support-cta-band"
        >
          <Button intent="primary" size="xl" asChild className="w-full">
            <Link to="/contact" data-qa="help-contact-us">
              <LifeBuoy aria-hidden="true" className="h-4 w-4" />
              <span>Contact Us</span>
            </Link>
          </Button>
        </MarketingCtaBand>
      </AppPage>
    </HelpCenterShell>
  );
}
