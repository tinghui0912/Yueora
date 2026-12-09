import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, MessageSquare } from 'lucide-react';
import HelpCenterShell from '@/components/help/HelpCenterShell';
import AppPage from '@/components/patterns/AppPage';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/select';
import {
  createFeedback,
  FEEDBACK_TYPES,
  getFeedbackCapabilities,
} from '@/lib/feedbackService';

function resolveInitialType(paramType) {
  if (FEEDBACK_TYPES.some((t) => t.id === paramType)) {
    return paramType;
  }
  return 'doc_correction';
}

export default function Feedback() {
  const [searchParams] = useSearchParams();
  const capabilities = getFeedbackCapabilities();

  const sourceUrl = searchParams.get('sourceUrl') || '';
  const pageTitle = searchParams.get('pageTitle') || '';
  const initialType = resolveInitialType(searchParams.get('type'));
  const devFixture =
    import.meta.env.DEV && typeof window !== 'undefined'
      ? searchParams.get('fixture')
      : null;

  const [type, setType] = useState(initialType);
  const [description, setDescription] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const result =
        devFixture === 'ready'
          ? await createFeedback({
              type,
              description,
              email,
              sourceUrl: sourceUrl || window.location.href,
              pageTitle: pageTitle || document.title,
            }).then((r) =>
              r.status === 'not_configured'
                ? { ok: true, configured: true, status: 'ok', data: { submittedAt: new Date().toISOString() } }
                : r
            )
          : devFixture === 'error'
            ? { ok: false, status: 'error', error: 'Unable to submit feedback right now. Please try again.' }
            : await createFeedback({
                type,
                description,
                email,
                sourceUrl: sourceUrl || (typeof window !== 'undefined' ? window.location.pathname : ''),
                pageTitle: pageTitle || (typeof document !== 'undefined' ? document.title : ''),
              });

      if (result.ok) {
        setSubmitted(result.data || { submittedAt: new Date().toISOString() });
        setDescription('');
      } else {
        setError(result.error || 'Feedback could not be submitted.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resetForAnother = () => {
    setSubmitted(null);
    setError('');
  };

  return (
    <HelpCenterShell>
      <AppPage size="form" className="py-8 md:py-12" data-qa="feedback-page">
        <div className="mb-6">
          <Button intent="quiet" size="sm" asChild>
            <Link to="/help" data-qa="feedback-back-help">
              <ArrowLeft aria-hidden="true" className="icon-xs" />
              <span>Help Center</span>
            </Link>
          </Button>
        </div>

        <header className="space-y-2">
          <h1 className="type-page-title text-ink-primary">Send feedback</h1>
          <p className="type-body text-ink-secondary">
            Report a documentation error, typo, or share a product suggestion. Submitting feedback is open without signing in.
          </p>
        </header>

        {submitted ? (
          <Surface padding="lg" tone="panel" className="mt-8" data-qa="feedback-success-card">
            <div className="flex flex-col items-center text-center space-y-3 py-4">
              <CheckCircle2 className="icon-xl text-brand" />
              <h2 className="type-section-title text-ink-primary">Thank you for your feedback</h2>
              <p className="max-w-md type-body-small text-ink-secondary">
                Your note has been received. If you need direct assistance with your account, billing, or a bug affecting your work, please open a support request instead.
              </p>
              <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
                <Button intent="secondary" size="md" onClick={resetForAnother}>
                  Send another note
                </Button>
                <Button intent="primary" size="md" asChild>
                  <Link to="/help">Return to Help Center</Link>
                </Button>
              </div>
            </div>
          </Surface>
        ) : (
          <Surface asChild padding="lg" tone="panel" className="mt-8">
            <form onSubmit={handleSubmit} className="space-y-5" data-qa="feedback-form">
              {!capabilities.configured && devFixture !== 'ready' && (
                <Notice tone="neutral" padding="sm" data-qa="feedback-unconfigured-notice">
                  <p className="type-body-small font-medium text-ink-primary">
                    Feedback backend not connected in this environment
                  </p>
                  <p className="mt-1 type-metadata text-ink-secondary">
                    This form validates your input and automatically attaches page context, but requires a configured server endpoint before entries can be saved.
                  </p>
                </Notice>
              )}

              {error && (
                <Notice role="alert" tone="danger" padding="sm" data-qa="feedback-error-notice">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 icon-xs shrink-0" />
                    <span className="type-body-small">{error}</span>
                  </div>
                </Notice>
              )}

              {(sourceUrl || pageTitle) && (
                <Surface padding="sm" tone="canvas" data-qa="feedback-source-context">
                  <p className="type-caption text-ink-tertiary">Source page context</p>
                  {pageTitle && (
                    <p className="mt-0.5 type-body-small font-medium text-ink-primary">{pageTitle}</p>
                  )}
                  {sourceUrl && (
                    <p className="type-metadata text-ink-secondary">{sourceUrl}</p>
                  )}
                </Surface>
              )}

              <Field label="Feedback type" htmlFor="feedback-type" required>
                <NativeSelect
                  id="feedback-type"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  disabled={submitting}
                  data-qa="feedback-type-select"
                >
                  {FEEDBACK_TYPES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </NativeSelect>
              </Field>

              <Field
                label="Details"
                htmlFor="feedback-description"
                description="Tell us what could be clearer, corrected, or improved."
                required
              >
                <Textarea
                  id="feedback-description"
                  rows={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the typo, unclear step, or suggestion…"
                  disabled={submitting}
                  required
                  data-qa="feedback-description-input"
                />
              </Field>

              <Field
                label="Email (optional)"
                htmlFor="feedback-email"
                description="Optional. Feedback does not create a support ticket or guarantee a reply."
              >
                <Input
                  id="feedback-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  disabled={submitting}
                  data-qa="feedback-email-input"
                />
              </Field>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="type-metadata text-ink-tertiary">
                  Need help with your account or payment?{' '}
                  <Link to="/support/new" className="font-medium text-brand">
                    Contact Support
                  </Link>
                </p>
                <Button
                  type="submit"
                  intent="primary"
                  size="md"
                  disabled={submitting}
                  data-qa="feedback-submit-button"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="icon-xs animate-spin" />
                      <span>Submitting…</span>
                    </>
                  ) : (
                    <>
                      <MessageSquare className="icon-xs" />
                      <span>Send feedback</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Surface>
        )}
      </AppPage>
    </HelpCenterShell>
  );
}
