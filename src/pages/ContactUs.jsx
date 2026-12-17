import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, Send } from 'lucide-react';
import HelpCenterShell from '@/components/help/HelpCenterShell';
import AppPage from '@/components/patterns/AppPage';
import { Notice } from '@/components/patterns/Notice';
import { MarketingSection } from '@/components/public/MarketingSection';
import PublicPageHero from '@/components/public/PublicPageHero';
import MarketingOverlapPanel from '@/components/public/MarketingOverlapPanel';
import { MarketingButton } from '@/components/public/MarketingButton';
import { Field } from '@/components/ui/field';
import { HelpInput, HelpSelect, HelpTextarea } from '@/components/help/HelpFormControls';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import {
  CONTACT_CATEGORIES,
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
      <HelpCenterShell>
        <AppPage size="full" padding="none" data-qa="contact-us-page">
          <PublicPageHero
            tone="canvas"
            border="none"
            align="center"
            density="overlap"
            showStaffRibbon={false}
            title="Contact Us"
            description="Let’s talk about your music, scores, or practice workflow."
            data-qa="contact-hero"
          />

          <MarketingSection tone="panel" className="pb-20 md:pb-28">
            <MarketingOverlapPanel
              maxWidth="standard"
              overlap="standard"
              padding="md"
              data-qa="contact-overlap-panel"
            >
              <div className="space-y-4 px-6 py-6 sm:px-10 sm:py-8 md:px-20 md:py-10" data-qa="contact-us-confirmation">
                <div className="flex items-start gap-3">
                  <CheckCircle2 aria-hidden="true" className="mt-0.5 icon-md shrink-0 text-brand" />
                  <div className="space-y-1.5">
                    <h2 className="type-section-title text-ink-primary">
                      Thank you for contacting Yueora.
                    </h2>
                    <p className="type-body-small text-ink-secondary">
                      We&apos;ve received your message. If a response is needed, we&apos;ll contact you at the email address provided.
                    </p>
                  </div>
                </div>
                <div className="pt-2">
                  <MarketingButton intent="primary" size="md" asChild>
                    <Link to="/help" data-qa="contact-confirmation-help-link">
                      Return to Help Center
                    </Link>
                  </MarketingButton>
                </div>
              </div>
            </MarketingOverlapPanel>
          </MarketingSection>
        </AppPage>
      </HelpCenterShell>
    );
  }

  return (
    <HelpCenterShell>
      <AppPage size="full" padding="none" data-qa="contact-us-page">
        {/* 1. Centered Canvas Page-Title Hero (Margin SectionPageTitle grammar) */}
        <PublicPageHero
          tone="canvas"
          border="none"
          align="center"
          density="overlap"
          showStaffRibbon={false}
          title="Contact Us"
          description="Have a question or need assistance? Let’s talk about your music."
          data-qa="contact-hero"
        />

        {/* 2. White Lower Section + Elevated Overlapping Contact Card (Margin ContactForm grammar) */}
        <MarketingSection tone="panel" className="pb-20 md:pb-28">
          <MarketingOverlapPanel
            maxWidth="standard"
            overlap="standard"
            padding="md"
            data-qa="contact-overlap-panel"
          >
            <div className="px-6 py-6 sm:px-10 sm:py-8 md:px-20 md:py-10">
              <ul className="mb-6 space-y-1 text-center type-body-small text-ink-secondary">
                <li>Questions on scores, imports, practice stand, or billing?</li>
                <li>
                  <span>Self-service guides: </span>
                  <Link to="/help" className="font-medium text-brand hover:underline">
                    Help Center
                  </Link>
                </li>
                <li>We respond directly by email to the address you share below.</li>
              </ul>

              {(cleanContext.pageTitle || cleanContext.sourceUrl) && (
                <div className="mb-6">
                  <Notice tone="muted" padding="sm" data-qa="contact-source-context">
                    <p className="type-metadata text-ink-secondary">
                      Referenced page:{' '}
                      <span className="font-medium text-ink-primary">
                        {cleanContext.pageTitle || cleanContext.sourceUrl}
                      </span>
                    </p>
                  </Notice>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="flex flex-col" data-qa="contact-us-form">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-8 mb-6">
                  <Field label="Category" htmlFor="contact-category" required>
                    <HelpSelect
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
                    </HelpSelect>
                  </Field>

                  <Field
                    label="Email"
                    htmlFor="contact-email"
                    description="We'll use this address if a reply is needed."
                    required
                  >
                    <HelpInput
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
                </div>

                <div className="mb-6">
                  <Field label="Subject (Optional)" htmlFor="contact-subject">
                    <HelpInput
                      id="contact-subject"
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Briefly describe your issue"
                      data-qa="contact-subject-input"
                    />
                  </Field>
                </div>

                <div className="mb-6">
                  <Field
                    label="Message"
                    htmlFor="contact-message"
                    description="Please never include passwords, verification codes, or card numbers."
                    required
                  >
                    <HelpTextarea
                      id="contact-message"
                      rows={6}
                      value={message}
                      onChange={(e) => {
                        setMessage(e.target.value);
                        if (submitError) setSubmitError('');
                      }}
                      placeholder="Tell us how we can help..."
                      data-qa="contact-message-input"
                    />
                  </Field>
                </div>

                {submitError && (
                  <div className="mb-6">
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
                  </div>
                )}

                <MarketingButton
                  type="submit"
                  intent="primary"
                  size="cta"
                  disabled={submitting}
                  className="w-full"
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
                </MarketingButton>
              </form>
            </div>
          </MarketingOverlapPanel>
        </MarketingSection>
      </AppPage>
    </HelpCenterShell>
  );
}
