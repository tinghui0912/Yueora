import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Surface } from '@/components/patterns/Surface';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

function ArticleSidebarLinks({ articles = [], currentSlug = '', listDataQa = 'help-sidebar-articles-list' }) {
  return (
    <ul className="space-y-1" data-qa={listDataQa}>
      {articles.map((item) => {
        const isCurrent = item.slug === currentSlug;
        return (
          <li key={item.slug}>
            <Link
              to={`/help/${item.slug}`}
              aria-current={isCurrent ? 'page' : undefined}
              data-qa="help-sidebar-article-link"
              className={cn(
                'block rounded-control px-3 py-2 type-body-small transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                isCurrent
                  ? 'bg-nav-active font-medium text-brand'
                  : 'text-ink-secondary hover:bg-neutral-hover hover:text-ink-primary'
              )}
            >
              {item.title}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * HelpArticleSidebar — left-rail topic article list for HelpArticle detail pages.
 * Renders a sticky navigation rail on desktop and a compact collapsible drawer on mobile/tablet.
 *
 * @param {{
 *   category: string,
 *   articles: Array<{ slug: string, title: string }>,
 *   currentSlug: string,
 * }} props
 */
export function HelpArticleSidebar({ category = '', articles = [], currentSlug = '' }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <div className="lg:hidden mb-6" data-qa="help-article-sidebar-mobile">
        <Surface tone="panel" padding="sm">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="type-metadata text-ink-tertiary">Topic</p>
              <p className="type-body-small font-medium text-ink-primary truncate">{category}</p>
            </div>
            <Button
              type="button"
              intent="quiet"
              size="xs"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
              data-qa="help-mobile-topic-toggle"
            >
              <span>{mobileOpen ? 'Hide list' : `${articles.length} articles`}</span>
              {mobileOpen ? (
                <ChevronUp aria-hidden="true" className="icon-xs" />
              ) : (
                <ChevronDown aria-hidden="true" className="icon-xs" />
              )}
            </Button>
          </div>

          {mobileOpen && (
            <div className="mt-3 pt-3 border-t border-line-subtle">
              <nav aria-label={`${category} articles`}>
                <ArticleSidebarLinks
                  articles={articles}
                  currentSlug={currentSlug}
                  listDataQa="help-sidebar-articles-list-mobile"
                />
              </nav>
            </div>
          )}
        </Surface>
      </div>

      <aside
        aria-label={`${category} articles`}
        data-qa="help-article-sidebar"
        className="hidden lg:block"
      >
        <Surface tone="panel" padding="md">
          <h2 className="type-panel-title text-ink-primary">{category}</h2>
          <p className="mt-0.5 type-metadata text-ink-tertiary">
            {articles.length} {articles.length === 1 ? 'article' : 'articles'}
          </p>

          <Separator className="my-3.5" />

          <nav aria-label={`${category} articles`}>
            <ArticleSidebarLinks articles={articles} currentSlug={currentSlug} />
          </nav>
        </Surface>
      </aside>
    </>
  );
}

export default HelpArticleSidebar;
