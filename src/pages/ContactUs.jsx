import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, Send } from 'lucide-react';
import HelpCenterShell from '@/components/help/HelpCenterShell';
import AppPage from '@/components/patterns/AppPage';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/select';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import {
  CONTACT_CATEGORIES,
  getContactCapabilities,
  resolveLegacyContactCategory,
  sanitizeContactContext,
  submitContactMessage,
  validateContactPayload,
} from '@/lib/contactService';

export default function ContactUs() {
  const { isAuthenticated, user } = useAuth();
  const account = usePrototypeStore((s) => s.account);
  const [searchParams] = useSearchParams();

  const initialSource = searchParams.get('sourceUrl') || searchParams.get('from') || '';
  const initialPageTitle = searchParams.get('pageTitle') || '';
  const initialSubject = searchParams.get('subject') || '';
  const rawCategory = searchParams.get('category') || searchParams.get('type') || '';

  const cleanContext = sanitizeContactContext({
    sourceUrl: initialSource,
    pageTitle: initialPageTitle,
  });

  const resolvedCategory =
    resolveLegacyContactCategory(rawCategory) ||
    (cleanContext.sourceUrl || cleanContext.pageTitle ? 'documentation_issue' : '');

  const accountEmail = isAuthenticated ? (user?.email || account?.email || '') : '';
  const emailTouchedRef = useRef(false);

  const [category, setCategory] = useState(resolvedCategory);
  const [email, setEmail] = useState(accountEmail);
  const [subject, setSubject] = useState(initialSubject);
  const [message, setMessage] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!emailTouchedRef.current && accountEmail && !email) {
      setEmail(accountEmail);
    }
  }, [accountEmail, email]);

  const capabilities = getContactCapabilities();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const check = validateContactPayload({ category, email, subject, message });
    if (!check.valid) {
      setSubmitError(check.error || 'Please check the required fields before sending.');
      return;
    }

    setSubmitError('');
    setSubmitting(true);
    try {
      const res = await submitContactMessage({
        category,
        email,
        subject,
        message,
        context: cleanContext,
      });

      if (res.ok) {
        setSubmitted(true);
      } else {
        setSubmitError(
          res.error || 'Unable to send your message right now. Please try again.'
        );
      }
    } catch {
      setSubmitError('Unable to reach our contact service right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <HelpCenterShell showContactCta={false}>
        <AppPage size="form" className="py-12 md:py-16" data-qa="contact-us-page">
          <Surface padding="lg" tone="panel" className="space-y-4" data-qa="contact-us-confirmation">
            <div className="flex items-start gap-3">
              <CheckCircle2 aria-hidden="true" className="mt-0.5 icon-md shrink-0 text-brand" />
              <div className="space-y-1.5">
                <h1 className="type-section-title text-ink-primary">
                  Thank you for contacting Yueora.
                </h1>
                <p className="type-body-small text-ink-secondary">
                  We&apos;ve received your message. If a response is needed, we&apos;ll contact you at the email address provided.
                </p>
              </div>
            </div>
            <div className="pt-2">
              <Button intent="primary" size="md" asChild>
                <Link to="/help" data-qa="contact-confirmation-help-link">
                  Return to Help Center
                </Link>
              </Button>
            </div>
          </Surface>
        </AppPage>
      </HelpCenterShell>
    );
  }

  return (
    <HelpCenterShell showContactCta={false}>
      <AppPage size="form" className="py-10 md:py-14 space-y-6" data-qa="contact-us-page">
        <header className="space-y-2">
          <h1 className="type-page-title text-ink-primary">Contact Us</h1>
          <p className="type-body text-ink-secondary">
            Have a question or need assistance? We&apos;re here to help.
          </p>
        </header>

        {!capabilities.configured && (
          <Notice tone="neutral" padding="md" data-qa="contact-unconfigured-notice">
            <p className="type-body-small font-medium text-ink-primary">
              Contact submission requires a connected backend service
            </p>
            <p className="mt-1 type-metadata text-ink-secondary">
              Online contact dispatch is not enabled in this preview environment. No message can be delivered until server email or contact handling is connected.
            </p>
          </Notice>
        )}

        {(cleanContext.pageTitle || cleanContext.sourceUrl) && (
          <Notice tone="muted" padding="sm" data-qa="contact-source-context">
            <p className="type-metadata text-ink-secondary">
              Referenced page: <span className="font-medium text-ink-primary">{cleanContext.pageTitle || cleanContext.sourceUrl}</span>
            </p>
          </Notice>
        )}

        <Surface padding="lg" tone="panel">
          <form onSubmit={handleSubmit} noValidate className="space-y-5" data-qa="contact-us-form">
            <Field label="Category" htmlFor="contact-category" required>
              <NativeSelect
                id="contact-category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  if (submitError) setSubmitError('');
                }}
                data-qa="contact-category-select"
              >
                <option value="">Select a topic</option>
                {CONTACT_CATEGORIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>

            <Field
              label="Email"
              htmlFor="contact-email"
              description="We'll use this address if a reply is needed."
              required
            >
              <Input
                id="contact-email"
                type="email"
                value={email}
                onChange={(e) => {
                  emailTouchedRef.current = true;
                  setEmail(e.target.value);
                  if (submitError) setSubmitError('');
                }}
                placeholder="Your email address"
                autoComplete="email"
                data-qa="contact-email-input"
              />
            </Field>

            <Field label="Subject (Optional)" htmlFor="contact-subject">
              <Input
                id="contact-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Briefly describe your issue"
                data-qa="contact-subject-input"
              />
            </Field>

            <Field
              label="Message"
              htmlFor="contact-message"
              description="Please never include passwords, verification codes, or card numbers."
              required
            >
              <Textarea
                id="contact-message"
                rows={5}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (submitError) setSubmitError('');
                }}
                placeholder="Tell us how we can help..."
                data-qa="contact-message-input"
              />
            </Field>

            {submitError && (
              <Notice
                role="alert"
                tone="danger"
                padding="sm"
                data-qa="contact-error-notice"
                className="flex items-start gap-2"
              >
                <AlertCircle aria-hidden="true" className="mt-0.5 icon-xs shrink-0" />
                <span className="type-body-small">{submitError}</span>
              </Notice>
            )}

            <div className="space-y-3 pt-1">
              <Button
                type="submit"
                intent="primary"
                size="lg"
                disabled={submitting}
                data-qa="contact-submit-button"
              >
                {submitting ? (
                  <>
                    <Loader2 aria-hidden="true" className="icon-xs animate-spin" />
                    <span>Sending…</span>
                  </>
                ) : (
                  <>
                    <Send aria-hidden="true" className="icon-xs" />
                    <span>Send Message</span>
                  </>
                )}
              </Button>
              <p className="type-metadata text-ink-tertiary">
                We typically respond by email.
              </p>
            </div>
          </form>
        </Surface>
      </AppPage>
    </HelpCenterShell>
  );
}
