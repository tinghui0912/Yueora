import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ChevronRight,
  ThumbsUp,
  ThumbsDown,
  LifeBuoy,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import { getHelpArticle } from '@/lib/mockData';
import { getHelpContentType, getHelpContentTypeMeta } from '@/lib/help';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import HelpCenterShell from '@/components/help/HelpCenterShell';
import AppPage from '@/components/patterns/AppPage';
import CountBadge from '@/components/patterns/CountBadge';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { InteractiveRow } from '@/components/patterns/InteractiveRow';
import { MarketingSection } from '@/components/public/MarketingSection';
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

  const contentType = getHelpContentType(article);
  const typeMeta = getHelpContentTypeMeta(contentType);
  const hasBody = Array.isArray(article.body) && article.body.length > 0;
  const hasPrerequisites = Array.isArray(article.prerequisites) && article.prerequisites.length > 0;
  const hasSteps = Array.isArray(article.steps) && article.steps.length > 0;
  const hasNotes = Array.isArray(article.notes) && article.notes.length > 0;
  const hasCauses = Array.isArray(article.causes) && article.causes.length > 0;
  const hasFixes = Array.isArray(article.fixes) && article.fixes.length > 0;
  const isOverviewOnlyGuide = contentType === 'guide' && !hasSteps && !hasPrerequisites;

  const relatedArticles = (article.related || [])
    .filter((relSlug) => relSlug !== article.slug)
    .map((relSlug) => getHelpArticle(relSlug))
    .filter(Boolean)
    .slice(0, 3);

  const tocSections =
    contentType === 'faq'
      ? []
      : contentType === 'troubleshooting'
        ? [
            ...(article.problem || article.body?.[0] ? [{ id: 'section-problem', label: 'Problem' }] : []),
            ...(hasCauses ? [{ id: 'section-causes', label: 'Possible causes' }] : []),
            ...(hasFixes ? [{ id: 'section-fixes', label: 'How to fix it' }] : []),
            ...(hasNotes ? [{ id: 'section-notes', label: 'Good to know' }] : []),
          ]
        : [
            ...(hasBody ? [{ id: 'section-overview', label: 'Overview' }] : []),
            ...(hasPrerequisites ? [{ id: 'section-prerequisites', label: 'Before you start' }] : []),
            ...(hasSteps ? [{ id: 'section-steps', label: 'Steps' }] : []),
            ...(hasNotes ? [{ id: 'section-notes', label: 'Good to know' }] : []),
          ];
  const showToc = tocSections.length >= 3;

  const escalationIntro =
    contentType === 'troubleshooting'
      ? 'If these steps did not resolve the issue, reach out with what happened.'
      : contentType === 'faq'
        ? 'Need clarification for your account or score? Our support team can help.'
        : 'If this guide did not solve your question, contact our support team.';

  const articleMainColumn = (
    <div className="w-full max-w-page-form min-w-0" data-qa="help-article-page">
      <article className="space-y-8" data-qa="help-article-body" data-type={contentType}>
        {contentType === 'troubleshooting' ? (
          <>
            {(article.problem || article.body?.[0]) && (
              <section id="section-problem" className="scroll-mt-24" data-qa="help-ts-problem">
                <Surface tone="panel" padding="lg">
                  <div className="flex items-center gap-2">
                    <AlertCircle aria-hidden="true" className="icon-sm shrink-0 text-brand" />
                    <h2 className="type-panel-title text-ink-primary">Problem</h2>
                  </div>
                  <p className="mt-3 type-body text-ink-secondary">
                    {article.problem || article.body?.[0]}
                  </p>
                </Surface>
              </section>
            )}

            {hasCauses && (
              <section id="section-causes" className="scroll-mt-24 space-y-3" data-qa="help-ts-causes">
                <h2 className="type-section-title text-ink-primary">Possible causes</h2>
                <Surface tone="panel" padding="lg">
                  <ul className="space-y-2.5 list-disc pl-5 type-body text-ink-secondary">
                    {article.causes.map((cause, i) => (
                      <li key={i}>{cause}</li>
                    ))}
                  </ul>
                </Surface>
              </section>
            )}

            {hasFixes && (
              <section id="section-fixes" className="scroll-mt-24 space-y-3" data-qa="help-ts-fixes">
                <h2 className="type-section-title text-ink-primary">How to fix it</h2>
                <Surface asChild divided tone="panel">
                  <ol>
                    {article.fixes.map((fix, i) => (
                      <li key={i} className="flex items-start gap-4 px-5 py-4 sm:px-6 sm:py-5">
                        <CountBadge tone="informational" className="mt-0.5 shrink-0">{i + 1}</CountBadge>
                        {renderStepContent(fix)}
                      </li>
                    ))}
                  </ol>
                </Surface>
              </section>
            )}

            {hasNotes && (
              <div id="section-notes" className="scroll-mt-24">
                <Notice tone="muted" padding="md" data-qa="help-article-notes">
                  <div className="flex items-center gap-2">
                    <Info aria-hidden="true" className="icon-sm shrink-0 text-ink-tertiary" />
                    <p className="type-subsection text-ink-primary">Good to know</p>
                  </div>
                  <ul className="mt-2.5 list-disc pl-5 space-y-1.5 type-body-small text-ink-secondary">
                    {article.notes.map((note, i) => (
                      <li key={i}>{note}</li>
                    ))}
                  </ul>
                </Notice>
              </div>
            )}
          </>
        ) : (
          <>
            {hasBody && (contentType === 'faq' || isOverviewOnlyGuide) && (
              <section id="section-overview" className="scroll-mt-24">
                <Surface tone="panel" padding="lg">
                  <div className="space-y-4 type-body text-ink-secondary">
                    {article.body.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </div>
                </Surface>
              </section>
            )}

            {hasBody && contentType === 'guide' && !isOverviewOnlyGuide && (
              <section id="section-overview" className="scroll-mt-24 space-y-4 type-body text-ink-secondary">
                {article.body.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </section>
            )}

            {hasPrerequisites && (
              <div id="section-prerequisites" className="scroll-mt-24">
                <Notice tone="muted" padding="md" data-qa="help-guide-prerequisites">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 aria-hidden="true" className="icon-sm shrink-0 text-brand" />
                    <h2 className="type-subsection text-ink-primary">Before you start</h2>
                  </div>
                  <ul className="mt-2.5 list-disc pl-5 space-y-1.5 type-body-small text-ink-secondary">
                    {article.prerequisites.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </Notice>
              </div>
            )}

            {hasSteps && (
              <section id="section-steps" className="scroll-mt-24 space-y-3" data-qa="help-guide-steps">
                <h2 className="type-section-title text-ink-primary">Steps</h2>
                <Surface asChild divided tone="panel">
                  <ol>
                    {article.steps.map((step, i) => (
                      <li key={i} className="flex items-start gap-4 px-5 py-4 sm:px-6 sm:py-5">
                        <CountBadge tone="informational" className="mt-0.5 shrink-0">{i + 1}</CountBadge>
                        {renderStepContent(step)}
                      </li>
                    ))}
                  </ol>
                </Surface>
              </section>
            )}

            {hasNotes && (
              <div id="section-notes" className="scroll-mt-24">
                <Notice tone="muted" padding="md" data-qa="help-article-notes">
                  <div className="flex items-center gap-2">
                    <Info aria-hidden="true" className="icon-sm shrink-0 text-ink-tertiary" />
                    <p className="type-subsection text-ink-primary">Good to know</p>
                  </div>
                  <ul className="mt-2.5 list-disc pl-5 space-y-1.5 type-body-small text-ink-secondary">
                    {article.notes.map((note, i) => (
                      <li key={i}>{note}</li>
                    ))}
                  </ul>
                </Notice>
              </div>
            )}
          </>
        )}
      </article>

      {relatedArticles.length > 0 && (
        <section className="mt-12" aria-labelledby="help-related-heading" data-qa="help-article-related">
          <Separator className="mb-8" />
          <h2 id="help-related-heading" className="type-panel-title text-ink-primary">
            Related articles
          </h2>
          <Surface asChild divided tone="panel" className="mt-3.5">
            <ul>
              {relatedArticles.map((a) => {
                const relType = getHelpContentTypeMeta(a);
                return (
                  <li key={a.slug}>
                    <InteractiveRow asChild>
                      <Link
                        to={`/help/${a.slug}`}
                        className="flex items-center justify-between gap-4 px-5 py-4"
                        data-qa="help-related-link"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="type-body-small font-medium text-ink-primary">{a.title}</span>
                            <Badge variant="outline">{relType.label}</Badge>
                          </div>
                          {a.excerpt && (
                            <p className="type-metadata text-ink-secondary">{a.excerpt}</p>
                          )}
                        </div>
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

      <Surface tone="panel" padding="lg" className="mt-8" data-qa="help-article-feedback">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0">
            <p className="type-subsection text-ink-primary">Was this helpful?</p>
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

        <Separator className="my-5" />

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <p className="type-body-small font-medium text-ink-primary">Found an error in this article?</p>
            <p className="mt-0.5 type-metadata text-ink-secondary">
              Suggest a correction or wording improvement without signing in.
            </p>
          </div>
          <Button intent="quiet" size="sm" asChild className="shrink-0 self-start sm:self-auto">
            <Link
              to={`/feedback?type=doc_correction&sourceUrl=${encodeURIComponent(`/help/${article.slug}`)}&pageTitle=${encodeURIComponent(article.title)}`}
              data-qa="help-article-send-feedback"
            >
              <MessageSquare aria-hidden="true" />
              <span>Send feedback</span>
            </Link>
          </Button>
        </div>

        <Separator className="my-5" />

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <p className="type-subsection text-ink-primary">Still need help?</p>
            <p className="mt-0.5 type-body-small text-ink-secondary">
              {escalationIntro}
            </p>
          </div>
          <Button
            intent="secondary"
            size="sm"
            className="shrink-0 self-start sm:self-auto"
            asChild
          >
            <Link
              to={`/support/new?subject=${encodeURIComponent(article.title)}`}
              data-qa="help-article-contact"
            >
              <LifeBuoy aria-hidden="true" />
              <span>Contact Support</span>
            </Link>
          </Button>
        </div>
      </Surface>
    </div>
  );

  return (
    <HelpCenterShell>
      <AppPage size="full" padding="none">
        <MarketingSection tone="panel" border="b" className="py-8 sm:py-10 md:py-12">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-10">
            <nav
              aria-label="Breadcrumb"
              data-qa="help-article-breadcrumb"
              className="flex flex-wrap items-center gap-1.5 type-body-small text-ink-tertiary"
            >
              <Link to="/help" data-qa="help-breadcrumb-home" className="font-medium text-ink-secondary hover:text-brand">
                Help Center
              </Link>
              <ChevronRight aria-hidden="true" className="icon-xs shrink-0 text-ink-tertiary" />
              <span className="min-w-0 break-words text-ink-primary">{article.title}</span>
            </nav>

            <header className="mt-5 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge variant="outline" data-qa="help-article-type">{typeMeta.label}</Badge>
                {article.category && article.category !== typeMeta.label && (
                  <span className="type-metadata text-ink-tertiary" data-qa="help-article-category">
                    {article.category}
                  </span>
                )}
                {article.updated && (
                  <span className="type-metadata text-ink-tertiary">Updated {article.updated}</span>
                )}
              </div>
              <h1 className="mt-3.5 type-marketing-title text-ink-primary">{article.title}</h1>
              {article.excerpt && (
                <p className="mt-3 type-marketing-body text-ink-secondary">{article.excerpt}</p>
              )}
            </header>
          </div>
        </MarketingSection>

        <MarketingSection className="py-10 md:py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-10">
            {showToc ? (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12 items-start">
                <aside className="min-w-0 lg:order-2 lg:col-span-4 lg:sticky lg:top-24">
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
                <div className="min-w-0 lg:order-1 lg:col-span-8">
                  {articleMainColumn}
                </div>
              </div>
            ) : (
              articleMainColumn
            )}
          </div>
        </MarketingSection>
      </AppPage>
    </HelpCenterShell>
  );
}
