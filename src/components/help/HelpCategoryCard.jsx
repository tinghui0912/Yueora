import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * HelpCategoryCard — structured Help Center category directory card.
 * Displays icon, category title, calculated article count, and direct article links
 * without inventing synthetic category descriptions.
 *
 * @param {{
 *   id?: string,
 *   title: string,
 *   articleCount: number,
 *   icon?: React.ComponentType<{ className?: string, 'aria-hidden'?: boolean | 'true' | 'false' }>,
 *   articles: Array<{ slug: string, title: string }>,
 *   className?: string,
 *   dataQa?: string,
 * }} props
 */
export function HelpCategoryCard({
  id = undefined,
  title,
  articleCount = 0,
  icon: Icon = undefined,
  articles = [],
  className = '',
  dataQa = 'help-article-group',
}) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-heading` : undefined}
      data-qa={dataQa}
      className={cn(
        'flex flex-col rounded-container border border-line-subtle bg-surface-panel p-6 transition-colors duration-base hover:border-brand/40',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3 border-b border-line-subtle pb-4">
        <div className="flex items-center gap-3 min-w-0">
          {Icon && (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand">
              <Icon className="icon-md" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <h2
              id={id ? `${id}-heading` : undefined}
              className="type-panel-title text-ink-primary"
            >
              {title}
            </h2>
            <p className="type-metadata text-ink-tertiary">
              {articleCount} {articleCount === 1 ? 'article' : 'articles'}
            </p>
          </div>
        </div>
      </div>

      <ul className="mt-4 space-y-2.5 flex-1" data-qa="help-articles-list">
        {articles.map((article) => (
          <li key={article.slug}>
            <Link
              to={`/help/${article.slug}`}
              className="group flex items-start justify-between gap-2 rounded-control px-2 py-1.5 -mx-2 type-body-small font-medium text-ink-primary transition-colors hover:bg-neutral-hover hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              data-qa="help-article-link"
            >
              <span className="min-w-0">{article.title}</span>
              <ChevronRight
                aria-hidden="true"
                className="icon-xs mt-1 shrink-0 text-ink-tertiary transition-colors group-hover:text-brand"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default HelpCategoryCard;
