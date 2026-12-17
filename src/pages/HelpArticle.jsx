import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ChevronRight, Info, LifeBuoy, ThumbsDown, ThumbsUp } from 'lucide-react';
import { getHelpArticle, helpArticles } from '@/lib/mockData';
import { Button } from '@/components/ui/button';
import HelpCenterShell from '@/components/help/HelpCenterShell';
import HelpArticleSidebar from '@/components/help/HelpArticleSidebar';
import AppPage from '@/components/patterns/AppPage';
import CountBadge from '@/components/patterns/CountBadge';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { InteractiveRow } from '@/components/patterns/InteractiveRow';
import { MarketingSection } from '@/components/public/MarketingSection';
import MarketingCtaBand from '@/components/public/MarketingCtaBand';
import { Separator } from '@/components/ui/separator';

function renderStepContent(item) {
  if (typeof item === 'string') {
    return <p className="min-w-0 type-body text-ink-secondary">{item}</p>;
  }
  return (
    <div className="min-w-0 space-y-1.5">
      {item.title && <p className="type-subsection text-ink-primary">{item.title}</p>}
      {item.detail && <p className="type-body text-ink-secondary">{item.detail}</p>}
    </div>
  );
}

/**
 * Extensible renderer for optional structured article media & technical blocks:
 * image, video, gif, callout, code, troubleshooting.
 * Never renders empty placeholders or fabricated media.
 */
function renderOptionalBlock(block, key) {
  if (!block || typeof block !== 'object') return null;

  if ((block.type === 'image' || block.type === 'gif') && block.src) {
    return (
      <Surface key={key} tone="panel" padding="sm" className="overflow-hidden">
        <figure className="space-y-2">
          <img
            src={block.src}
            alt={block.alt || block.caption || 'Help documentation illustration'}
            loading="lazy"
            className="w-full h-auto"
          />
          {block.caption && (
            <figcaption className="px-1 type-metadata text-ink-tertiary">{block.caption}</figcaption>
          )}
        </figure>
      </Surface>
    );
  }

  if (block.type === 'video' && block.src) {
    return (
      <Surface key={key} tone="panel" padding="sm" className="overflow-hidden">
        <figure className="space-y-2">
          <video
            controls
            playsInline
            poster={block.poster || undefined}
            className="w-full h-auto"
          >
            <source src={block.src} />
          </video>
          {block.caption && (
            <figcaption className="px-1 type-metadata text-ink-tertiary">{block.caption}</figcaption>
          )}
        </figure>
      </Surface>
    );
  }

  if (block.type === 'callout' && (block.body || block.title)) {
    return (
      <Notice key={key} tone={block.tone === 'neutral' ? 'neutral' : 'muted'} padding="md">
        <div className="flex items-start gap-2.5">
          <Info aria-hidden="true" className="icon-sm mt-0.5 shrink-0 text-brand" />
          <div className="min-w-0 space-y-1">
            {block.title && <p className="type-subsection text-ink-primary">{block.title}</p>}
            {block.body && <p className="type-body-small text-ink-secondary">{block.body}</p>}
          </div>
        </div>
      </Notice>
    );
  }

  if (block.type === 'code' && block.code) {
    return (
      <Surface key={key} tone="canvas" padding="md" className="overflow-x-auto">
        {block.language && (
          <p className="mb-2 type-caption text-ink-tertiary">{block.language}</p>
        )}
        <pre className="font-mono type-body-small text-ink-primary">
          <code>{block.code}</code>
        </pre>
      </Surface>
    );
  }

  if (block.type === 'troubleshooting' && (block.title || block.resolution)) {
    return (
      <Notice key={key} tone="muted" padding="md">
        <div className="flex items-start gap-2.5">
          <AlertTriangle aria-hidden="true" className="icon-sm mt-0.5 shrink-0 text-brand" />
          <div className="min-w-0 space-y-2">
            {block.title && <p className="type-subsection text-ink-primary">{block.title}</p>}
            {Array.isArray(block.symptoms) && block.symptoms.length > 0 && (
              <ul className="list-disc pl-5 space-y-1 type-body-small text-ink-secondary">
                {block.symptoms.map((sym, idx) => (
                  <li key={idx}>{sym}</li>
                ))}
              </ul>
            )}
            {block.resolution && (
              <p className="type-body-small text-ink-primary">{block.resolution}</p>
            )}
          </div>
        </div>
      </Notice>
    );
  }

  return null;
}

function renderSectionBody(section, totalSections) {
  const sectionId = `section-${section.id}`;
  const isSingleOverview =
    totalSections === 1 &&
    Array.isArray(section.paragraphs) &&
    !section.bullets &&
    !section.steps &&
    !Array.isArray(section.blocks);

  if (section.id === 'before-you-start' || section.id === 'good-to-know') {
    return (
      <div id={sectionId} key={section.id} className="scroll-mt-24">
        <Notice tone="muted" padding="md">
          <div className="flex items-center gap-2">
            <Info aria-hidden="true" className="icon-sm shrink-0 text-brand" />
            <h2 className="type-subsection text-ink-primary">{section.heading}</h2>
          </div>
          {Array.isArray(section.paragraphs) && section.paragraphs.length > 0 && (
            <div className="mt-2.5 space-y-2 type-body-small text-ink-secondary">
              {section.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          )}
          {Array.isArray(section.bullets) && section.bullets.length > 0 && (
            <ul className="mt-2.5 list-disc pl-5 space-y-1.5 type-body-small text-ink-secondary">
              {section.bullets.map((bullet, i) => (
                <li key={i}>{bullet}</li>
              ))}
            </ul>
          )}
        </Notice>
      </div>
    );
  }

  return (
    <section id={sectionId} key={section.id} className="scroll-mt-24 space-y-3.5">
      {!isSingleOverview && (
        <h2 className="type-section-title text-ink-primary">{section.heading}</h2>
      )}

      {Array.isArray(section.paragraphs) && section.paragraphs.length > 0 && (
        isSingleOverview || section.id === 'problem' ? (
          <Surface tone="panel" padding="lg">
            {isSingleOverview && section.heading && (
              <h2 className="sr-only">{section.heading}</h2>
            )}
            <div className="space-y-4 type-body text-ink-secondary">
              {section.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </Surface>
        ) : (
          <div className="space-y-4 type-body text-ink-secondary">
            {section.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        )
      )}

      {Array.isArray(section.bullets) && section.bullets.length > 0 && (
        <Surface tone="panel" padding="lg">
          <ul className="list-disc pl-5 space-y-2.5 type-body text-ink-secondary">
            {section.bullets.map((bullet, i) => (
              <li key={i}>{bullet}</li>
            ))}
          </ul>
        </Surface>
      )}

      {Array.isArray(section.steps) && section.steps.length > 0 && (
        <Surface asChild divided tone="panel">
          <ol>
            {section.steps.map((step, i) => (
              <li key={i} className="flex items-start gap-4 px-5 py-4 sm:px-6 sm:py-5">
                <CountBadge tone="informational" className="mt-0.5 shrink-0">
                  {i + 1}
                </CountBadge>
                {renderStepContent(step)}
              </li>
            ))}
          </ol>
        </Surface>
      )}

      {Array.isArray(section.blocks) && section.blocks.length > 0 && (
        <div className="space-y-3" data-qa="help-article-blocks">
          {section.blocks.map((block, i) => renderOptionalBlock(block, `${section.id}-block-${i}`))}
        </div>
      )}
    </section>
  );
}

export default function HelpArticle() {
  const { slug } = useParams();
  const article = getHelpArticle(slug);
  const [feedbackBySlug, setFeedbackBySlug] = useState({});

  const feedback = feedbackBySlug[slug] || null;
  const setFeedback = (val) => {
    setFeedbackBySlug((prev) => ({ ...prev, [slug]: val }));
  };

  if (!article) {
    return (
      <HelpCenterShell>
        <AppPage size="form" className="py-16" data-qa="help-article-not-found">
          <Surface tone="panel" padding="lg" className="text-center">
            <h1 className="type-section-title text-ink-primary">Article not found</h1>
            <p className="mt-2 type-body-small text-ink-secondary">
              The help article you opened could not be found or may have moved.
            </p>
            <Button intent="primary" size="md" asChild className="mt-5">
              <Link to="/help">Back to Help Center</Link>
            </Button>
          </Surface>
        </AppPage>
      </HelpCenterShell>
    );
  }

  const sections = (Array.isArray(article.sections) ? article.sections : []).filter(
    (s) =>
      (Array.isArray(s.paragraphs) && s.paragraphs.length > 0) ||
      (Array.isArray(s.bullets) && s.bullets.length > 0) ||
      (Array.isArray(s.steps) && s.steps.length > 0) ||
      (Array.isArray(s.blocks) && s.blocks.length > 0)
  );

  const tocSections = sections.map((s) => ({
    id: `section-${s.id}`,
    label: s.heading,
  }));
  const showToc = tocSections.length >= 3;

  const relatedArticles = (article.related || [])
    .filter((relSlug) => relSlug !== article.slug)
    .map((relSlug) => getHelpArticle(relSlug))
    .filter(Boolean)
    .slice(0, 3);

  const topicArticles = helpArticles.filter(
    (a) => a && a.category === article.category
  );

  const contactArticleHref = `/contact?category=documentation_issue&sourceUrl=${encodeURIComponent(`/help/${article.slug}`)}&pageTitle=${encodeURIComponent(article.title)}`;

  const articleMainColumn = (
    <div className="w-full max-w-page-form min-w-0" data-qa="help-article-page">
      <header className="mb-8 space-y-3" data-qa="help-article-header">
        <nav
          aria-label="Breadcrumb"
          data-qa="help-article-breadcrumb"
          className="flex flex-wrap items-center gap-1.5 type-body-small text-ink-tertiary"
        >
          <Link
            to="/help"
            data-qa="help-breadcrumb-home"
            className="font-medium text-ink-secondary hover:text-brand"
          >
            Help Center
          </Link>
          <ChevronRight aria-hidden="true" className="icon-xs shrink-0 text-ink-tertiary" />
          <span className="min-w-0 break-words text-ink-primary">{article.title}</span>
        </nav>

        <div className="space-y-2 pt-1">
          <h1 className="type-page-title text-ink-primary">{article.title}</h1>
          {article.excerpt && (
            <p className="type-body text-ink-secondary">{article.excerpt}</p>
          )}
          {article.updated && (
            <p className="pt-1 type-metadata text-ink-tertiary" data-qa="help-article-updated">
              Updated {article.updated}
            </p>
          )}
        </div>

        <div className="pt-3">
          <Separator />
        </div>
      </header>

      <article className="space-y-8" data-qa="help-article-body">
        {article.summary && (
          <Surface tone="panel" padding="lg" data-qa="help-article-summary">
            <p className="type-body text-ink-primary">{article.summary}</p>
          </Surface>
        )}

        {sections.map((section) => renderSectionBody(section, sections.length))}
      </article>

      {relatedArticles.length > 0 && (
        <section
          className="mt-12"
          aria-labelledby="help-related-heading"
          data-qa="help-article-related"
        >
          <Separator className="mb-8" />
          <h2 id="help-related-heading" className="type-panel-title text-ink-primary">
            Related Articles
          </h2>
          <Surface asChild divided tone="panel" className="mt-3.5">
            <ul>
              {relatedArticles.map((a) => (
                <li key={a.slug}>
                  <InteractiveRow asChild>
                    <Link
                      to={`/help/${a.slug}`}
                      className="flex items-center justify-between gap-4 px-5 py-4"
                      data-qa="help-related-link"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="type-body-small font-medium text-ink-primary">{a.title}</p>
                        {a.excerpt && (
                          <p className="type-metadata text-ink-secondary">{a.excerpt}</p>
                        )}
                      </div>
                      <ChevronRight aria-hidden="true" className="icon-sm shrink-0 text-ink-tertiary" />
                    </Link>
                  </InteractiveRow>
                </li>
              ))}
            </ul>
          </Surface>
        </section>
      )}

      <Surface tone="panel" padding="lg" className="mt-8" data-qa="help-article-feedback">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="type-subsection text-ink-primary">Was this helpful?</h2>
            {feedback ? (
              <p role="status" className="mt-1 type-body-small text-ink-tertiary" data-qa="help-feedback-status">
                Thanks — feedback is noted for this session.
              </p>
            ) : (
              <p className="mt-0.5 type-metadata text-ink-secondary">
                Let us know if this answered your question.
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              intent={feedback === 'up' ? 'primary' : 'secondary'}
              size="sm"
              aria-pressed={feedback === 'up'}
              onClick={() => setFeedback('up')}
              data-qa="help-feedback-yes"
            >
              <ThumbsUp aria-hidden="true" />
              <span>Yes</span>
            </Button>
            <Button
              intent={feedback === 'down' ? 'primary' : 'secondary'}
              size="sm"
              aria-pressed={feedback === 'down'}
              onClick={() => setFeedback('down')}
              data-qa="help-feedback-no"
            >
              <ThumbsDown aria-hidden="true" />
              <span>No</span>
            </Button>
          </div>
        </div>
      </Surface>
    </div>
  );

  return (
    <HelpCenterShell>
      <AppPage size="full" padding="none">
        <MarketingSection tone="canvas" className="py-10 md:py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-10">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-6 xl:gap-10">
              <div className="min-w-0 lg:col-span-3 lg:sticky lg:top-24">
                <HelpArticleSidebar
                  category={article.category || 'Help Center'}
                  articles={topicArticles}
                  currentSlug={article.slug}
                />
              </div>

              <div className="min-w-0 lg:col-span-6">
                {articleMainColumn}
              </div>

              {showToc ? (
                <aside className="min-w-0 lg:col-span-3 lg:sticky lg:top-24">
                  <nav aria-label="On this page" data-qa="help-article-toc">
                    <Surface tone="panel" padding="md">
                      <p className="type-caption text-ink-tertiary">On this page</p>
                      <ul className="mt-2.5 space-y-1">
                        {tocSections.map((sec) => (
                          <li key={sec.id}>
                            <InteractiveRow asChild>
                              <a
                                href={`#${sec.id}`}
                                className="flex items-center justify-between gap-2 px-2.5 py-2 type-body-small font-medium text-ink-secondary"
                              >
                                <span>{sec.label}</span>
                                <ChevronRight aria-hidden="true" className="icon-xs shrink-0 text-ink-tertiary" />
                              </a>
                            </InteractiveRow>
                          </li>
                        ))}
                      </ul>
                    </Surface>
                  </nav>
                </aside>
              ) : (
                <div className="hidden lg:block lg:col-span-3" aria-hidden="true" />
              )}
            </div>
          </div>
        </MarketingSection>

        <MarketingCtaBand
          tone="brand"
          density="standard"
          eyebrow="Personal Support"
          title="Need more help?"
          italicTitle="Send us a note."
          description="Still looking for an answer? Send us a note with this guide attached as context."
          actionEyebrow="Direct Support"
          actionTitle="Contact Yueora"
          actionDescription="Our team responds directly to the email you provide."
          actionNote="Direct Email Reply · Guide Context Included"
          data-qa="help-article-cta-band"
        >
          <Button intent="primary" size="xl" asChild className="w-full">
            <Link to={contactArticleHref} data-qa="help-article-contact">
              <LifeBuoy aria-hidden="true" className="h-4 w-4" />
              <span>Contact Us</span>
            </Link>
          </Button>
        </MarketingCtaBand>
      </AppPage>
    </HelpCenterShell>
  );
}
