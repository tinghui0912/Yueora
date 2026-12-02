import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight, ThumbsUp, ThumbsDown, LifeBuoy, Flag } from 'lucide-react';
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
import { Separator } from '@/components/ui/separator';
import ContactSupportDialog from '@/components/help/ContactSupportDialog';

function renderStepContent(item) {
  if (typeof item === 'string') {
    return <p className="type-body text-ink-secondary">{item}</p>;
  }
  return (
    <div className="min-w-0 space-y-1">
      {item.title && <p className="type-subsection text-ink-primary">{item.title}</p>}
      {item.detail && <p className="type-body text-ink-secondary">{item.detail}</p>}
    </div>
  );
}

export default function HelpArticle() {
  const { slug } = useParams();
  const article = getHelpArticle(slug);
  const [feedbackBySlug, setFeedbackBySlug] = useState({});
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportTopic, setSupportTopic] = useState('');

  const feedback = feedbackBySlug[slug] || null;
  const setFeedback = (val) => {
    setFeedbackBySlug((prev) => ({ ...prev, [slug]: val }));
  };

  const openContact = (topic = '') => {
    setSupportTopic(topic);
    setSupportOpen(true);
  };

  if (!article) {
    return (
      <HelpCenterShell onContactSupport={() => openContact()}>
        <AppPage size="form" className="py-16 text-center">
          <h1 className="type-section-title text-ink-primary">Article not found</h1>
          <p className="mt-1.5 type-body-small text-ink-secondary">
            The help article you opened could not be found.
          </p>
          <Link to="/help" className="mt-4 inline-block type-body-small font-medium text-brand hover:underline">
            Back to Help &amp; Support
          </Link>
        </AppPage>

        <ContactSupportDialog
          open={supportOpen}
          onOpenChange={setSupportOpen}
          defaultTopic={supportTopic}
        />
      </HelpCenterShell>
    );
  }

  const contentType = getHelpContentType(article);
  const typeMeta = getHelpContentTypeMeta(contentType);
  const hasPrerequisites = Array.isArray(article.prerequisites) && article.prerequisites.length > 0;
  const hasSteps = Array.isArray(article.steps) && article.steps.length > 0;
  const hasNotes = Array.isArray(article.notes) && article.notes.length > 0;
  const hasCauses = Array.isArray(article.causes) && article.causes.length > 0;
  const hasFixes = Array.isArray(article.fixes) && article.fixes.length > 0;

  return (
    <HelpCenterShell onContactSupport={() => openContact()}>
      <AppPage size="form" className="pb-14" data-qa="help-article-page">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 type-body-small text-ink-tertiary">
          <Link to="/help" className="hover:text-ink-primary">Help &amp; Support</Link>
          <ChevronRight aria-hidden="true" className="icon-xs shrink-0" />
          <Link
            to={`/help?topic=${encodeURIComponent(article.category)}`}
            className="text-ink-secondary hover:text-ink-primary"
          >
            {article.category}
          </Link>
        </nav>

        <header className="mt-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="outline" data-qa="help-article-type">{typeMeta.label}</Badge>
            <span className="type-metadata text-ink-tertiary">Updated {article.updated}</span>
          </div>
          <h1 className="mt-3 type-page-title text-ink-primary">{article.title}</h1>
          {article.excerpt && (
            <p className="mt-2 type-body text-ink-secondary">{article.excerpt}</p>
          )}
        </header>

        <Separator className="mt-6" />

        <article className="mt-6 space-y-7" data-qa="help-article-body" data-type={contentType}>
          {contentType === 'troubleshooting' ? (
            <>
              {(article.problem || article.body?.[0]) && (
                <section className="space-y-2" data-qa="help-ts-problem">
                  <h2 className="type-section-title text-ink-primary">Problem</h2>
                  <p className="type-body text-ink-secondary">
                    {article.problem || article.body?.[0]}
                  </p>
                </section>
              )}

              {hasCauses && (
                <section className="space-y-2.5" data-qa="help-ts-causes">
                  <h2 className="type-section-title text-ink-primary">Possible causes</h2>
                  <ul className="list-disc pl-5 space-y-2 type-body text-ink-secondary">
                    {article.causes.map((cause, i) => (
                      <li key={i}>{cause}</li>
                    ))}
                  </ul>
                </section>
              )}

              {hasFixes && (
                <section className="space-y-3" data-qa="help-ts-fixes">
                  <h2 className="type-section-title text-ink-primary">How to fix it</h2>
                  <ol className="space-y-4">
                    {article.fixes.map((fix, i) => (
                      <li key={i} className="flex items-start gap-3">
                        <CountBadge tone="informational" className="mt-0.5 shrink-0">{i + 1}</CountBadge>
                        {renderStepContent(fix)}
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {hasNotes && (
                <Notice tone="muted" padding="md">
                  <p className="type-subsection text-ink-primary">Good to know</p>
                  <ul className="mt-2 list-disc pl-5 space-y-1.5 type-body-small text-ink-secondary">
                    {article.notes.map((note, i) => (
                      <li key={i}>{note}</li>
                    ))}
                  </ul>
                </Notice>
              )}

              <Notice tone="muted" padding="md" data-qa="help-ts-escalation">
                <p className="type-subsection text-ink-primary">Still not working?</p>
                <p className="mt-1 type-body-small text-ink-secondary">
                  If these checks did not resolve the issue, reach out with what happened and which browser or score format you used.
                </p>
                <Button
                  intent="secondary"
                  size="sm"
                  className="mt-3"
                  onClick={() => openContact(`Troubleshooting: ${article.title}`)}
                >
                  <LifeBuoy aria-hidden="true" />
                  <span>Contact support</span>
                </Button>
              </Notice>
            </>
          ) : (
            <>
              {Array.isArray(article.body) && article.body.length > 0 && (
                <div className="space-y-4 type-body text-ink-secondary">
                  {article.body.map((p, i) => <p key={i}>{p}</p>)}
                </div>
              )}

              {hasPrerequisites && (
                <Notice tone="muted" padding="md" data-qa="help-guide-prerequisites">
                  <h2 className="type-subsection text-ink-primary">Before you start</h2>
                  <ul className="mt-2 list-disc pl-5 space-y-1.5 type-body-small text-ink-secondary">
                    {article.prerequisites.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </Notice>
              )}

              {hasSteps && (
                <section className="space-y-3" data-qa="help-guide-steps">
                  <h2 className="type-section-title text-ink-primary">Steps</h2>
                  <ol className="space-y-4">
                    {article.steps.map((step, i) => (
                      <li key={i} className="flex items-start gap-3">
                        <CountBadge tone="informational" className="mt-0.5 shrink-0">{i + 1}</CountBadge>
                        {renderStepContent(step)}
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {hasNotes && (
                <Notice tone="muted" padding="md" data-qa="help-article-notes">
                  <p className="type-subsection text-ink-primary">Good to know</p>
                  <ul className="mt-2 list-disc pl-5 space-y-1.5 type-body-small text-ink-secondary">
                    {article.notes.map((note, i) => (
                      <li key={i}>{note}</li>
                    ))}
                  </ul>
                </Notice>
              )}
            </>
          )}
        </article>

        {article.related.length > 0 && (
          <section className="mt-10" aria-labelledby="help-related-heading" data-qa="help-article-related">
            <Separator className="mb-6" />
            <h2 id="help-related-heading" className="type-caption text-ink-tertiary">
              Related articles
            </h2>
            <Surface asChild divided className="mt-3">
              <ul>
                {article.related.map((r) => {
                  const a = getHelpArticle(r);
                  if (!a) return null;
                  const relType = getHelpContentTypeMeta(a);
                  return (
                    <li key={r}>
                      <InteractiveRow asChild>
                        <Link
                          to={`/help/${r}`}
                          className="flex items-center justify-between gap-3 px-4 py-3"
                          data-qa="help-related-link"
                        >
                          <span className="min-w-0 flex flex-wrap items-center gap-2">
                            <span className="type-body-small font-medium text-ink-primary">{a.title}</span>
                            <Badge variant="outline">{relType.label}</Badge>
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

        <Surface className="mt-8" padding="md" data-qa="help-article-feedback">
          <p className="type-body-small font-medium text-ink-primary">Was this helpful?</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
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
            {feedback && (
              <span role="status" className="type-body-small text-ink-tertiary" data-qa="help-feedback-status">
                Thanks — feedback is noted for this session.
              </span>
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button intent="secondary" size="sm" onClick={() => openContact()} data-qa="help-article-contact">
              <LifeBuoy aria-hidden="true" />
              <span>Contact support</span>
            </Button>
            <Button
              intent="quiet"
              size="sm"
              onClick={() => openContact(`Problem report: ${article.title}`)}
              data-qa="help-article-report"
            >
              <Flag aria-hidden="true" />
              <span>Report a problem</span>
            </Button>
          </div>
        </Surface>
      </AppPage>

      <ContactSupportDialog
        open={supportOpen}
        onOpenChange={setSupportOpen}
        defaultTopic={supportTopic}
      />
    </HelpCenterShell>
  );
}
