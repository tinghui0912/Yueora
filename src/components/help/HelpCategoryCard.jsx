import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * HelpCategoryCard — structured Help Center topic directory card.
 * Displays icon, topic title, concise description, and article count
 * linking cleanly to the topic's article directory without listing articles inside the card.
 *
 * @param {{
 *   id?: string,
 *   title: string,
 *   description?: string,
 *   articleCount: number,
 *   icon?: React.ComponentType<{ className?: string, 'aria-hidden'?: boolean | 'true' | 'false' }>,
 *   to?: string,
 *   className?: string,
 *   dataQa?: string,
 * }} props
 */
export function HelpCategoryCard({
  id = undefined,
  title,
  description = '',
  articleCount = 0,
  icon: Icon = undefined,
  to = '/help',
  className = '',
  dataQa = 'help-article-group',
}) {
  return (
    <Link
      id={id}
      to={to}
      aria-labelledby={id ? `${id}-heading` : undefined}
      data-qa={dataQa}
      className={cn(
        'group flex flex-col justify-between rounded-container border border-line-subtle bg-surface-panel p-6 transition-colors duration-base hover:border-brand/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
        className
      )}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          {Icon && (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand">
              <Icon className="icon-md" aria-hidden="true" />
            </span>
          )}
          <ChevronRight
            aria-hidden="true"
            className="icon-sm shrink-0 text-ink-tertiary transition-colors group-hover:text-brand"
          />
        </div>

        <h2
          id={id ? `${id}-heading` : undefined}
          className="mt-5 type-panel-title text-ink-primary transition-colors group-hover:text-brand"
        >
          {title}
        </h2>
        {description && (
          <p className="mt-1.5 type-body-small text-ink-secondary">
            {description}
          </p>
        )}
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-line-subtle pt-4">
        <span className="type-metadata text-ink-tertiary">
          {articleCount} {articleCount === 1 ? 'article' : 'articles'}
        </span>
        <span className="type-metadata font-medium text-brand">
          Browse topic
        </span>
      </div>
    </Link>
  );
}

export default HelpCategoryCard;
