import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  CreditCard,
  Loader2,
  Send,
  Wrench,
} from 'lucide-react';
import HelpCenterShell from '@/components/help/HelpCenterShell';
import AppPage from '@/components/patterns/AppPage';
import { Notice } from '@/components/patterns/Notice';
import { MarketingSection } from '@/components/public/MarketingSection';
import MarketingFeatureCard from '@/components/public/MarketingFeatureCard';
import MarketingMediaFrame from '@/components/public/MarketingMediaFrame';
import PublicPageHero from '@/components/public/PublicPageHero';
import MarketingOverlapPanel from '@/components/public/MarketingOverlapPanel';
import AudioWaveform from '@/components/visuals/AudioWaveform';
import RhythmGrid from '@/components/visuals/RhythmGrid';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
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

function ContactHeroVisual() {
  return (
    <MarketingMediaFrame
      variant="layered"
      accent="lilac"
      label="Creative Music Technology · Direct Support"
    >
      <AudioWaveform />
      <Separator className="my-4" />
      <div className="flex items-center justify-between gap-4">
        <p className="type-metadata text-ink-secondary">
          Scores, imports, and account questions answered with context.
        </p>
        <RhythmGrid variant="card" className="h-9 w-24 shrink-0" />
      </div>
    </MarketingMediaFrame>
  );
}

function ContactDiscoveryCards() {
  return (
    <MarketingSection tone="panel" border="t" className="py-12 md:py-16" data-qa="contact-discovery-section">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-10">
        <div className="mb-8 max-w-2xl">
          <p className="type-eyebrow text-brand">Explore Self-Service</p>
          <h2 className="mt-2 type-section-title text-ink-primary">
            Other ways to find answers
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3" data-qa="contact-support-cards">
          <MarketingFeatureCard
            tone="lilac"
            icon={BookOpen}
            eyebrow="Guides & Answers"
            title="Help Center"
            description="Search step-by-step guides, supported formats, and workflow documentation across all 40 articles."
          >
            <div className="mt-5">
              <Button intent="secondary" size="sm" asChild>
                <Link to="/help" data-qa="contact-card-help-link">
                  Explore guides
                </Link>
              </Button>
            </div>
          </MarketingFeatureCard>

          <MarketingFeatureCard
            tone="mint"
            icon={CreditCard}
            eyebrow="Plans & Access"
            title="Account & Billing"
            description="Review plan limits, understand billing cycles, or read how to upgrade, switch, or cancel safely."
          >
            <div className="mt-5">
              <Button intent="secondary" size="sm" asChild>
                <Link to="/help/change-plan" data-qa="contact-card-billing-link">
                  Plans &amp; billing help
                </Link>
              </Button>
            </div>
          </MarketingFeatureCard>

          <MarketingFeatureCard
            tone="coral"
            icon={Wrench}
            eyebrow="Quick Diagnostics"
            title="Troubleshooting"
            description="Diagnose scan recognition failures, audio or MIDI input setup, and camera capture clarity."
          >
            <div className="mt-5">
              <Button intent="secondary" size="sm" asChild>
                <Link to="/help/recognition-failure" data-qa="contact-card-troubleshooting-link">
                  Troubleshooting guide
                </Link>
              </Button>
            </div>
          </MarketingFeatureCard>
        </div>
      </div>
    </MarketingSection>
  );
}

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
      <HelpCenterShell>
        <AppPage size="full" padding="none" data-qa="contact-us-page">
          <PublicPageHero
            tone="brand"
            border="none"
            align="split"
            density="overlap"
            eyebrow="Yueora Support"
            title="Contact Yueora"
            description="Your message has been handed off cleanly. Return to the Help Center anytime while you keep playing."
            visual={<ContactHeroVisual />}
            data-qa="contact-hero"
          />

          <MarketingSection tone="canvas" className="pb-12 md:pb-16">
            <MarketingOverlapPanel maxWidth="standard" overlap="standard" padding="lg">
              <div className="space-y-4" data-qa="contact-us-confirmation">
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
                  <Button intent="primary" size="md" asChild>
                    <Link to="/help" data-qa="contact-confirmation-help-link">
                      Return to Help Center
                    </Link>
                  </Button>
                </div>
              </div>
            </MarketingOverlapPanel>
          </MarketingSection>

          <ContactDiscoveryCards />
        </AppPage>
      </HelpCenterShell>
    );
  }

  return (
    <HelpCenterShell>
      <AppPage size="full" padding="none" data-qa="contact-us-page">
        {/* 1. Brand Cobalt Support Hero */}
        <PublicPageHero
          tone="brand"
          border="none"
          align="split"
          density="overlap"
          eyebrow="Yueora Support"
          title="Contact Yueora"
          description="Have a question or need assistance with scores, practice, or billing? Send us a note and we'll follow up by email."
          visual={<ContactHeroVisual />}
          data-qa="contact-hero"
        />

        {/* 2. Floating Overlap Form Surface */}
        <MarketingSection tone="canvas" className="pb-12 md:pb-16">
          <MarketingOverlapPanel maxWidth="standard" overlap="standard" padding="lg">
            <div className="space-y-5">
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
                    Referenced page:{' '}
                    <span className="font-medium text-ink-primary">
                      {cleanContext.pageTitle || cleanContext.sourceUrl}
                    </span>
                  </p>
                </Notice>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-5" data-qa="contact-us-form">
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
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
                </div>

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
            </div>
          </MarketingOverlapPanel>
        </MarketingSection>

        {/* 3. Support Discovery Cards */}
        <ContactDiscoveryCards />
      </AppPage>
    </HelpCenterShell>
  );
}
