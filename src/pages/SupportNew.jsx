import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  MessageSquare,
  Paperclip,
} from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import AppShell from '@/components/app-shell/AppShell';
import HelpCenterShell from '@/components/help/HelpCenterShell';
import AppPage from '@/components/patterns/AppPage';
import PageHeader from '@/components/patterns/PageHeader';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/select';
import {
  buildSafeSupportContext,
  createTicket,
  getSupportCapabilities,
  MAX_ATTACHMENTS,
  TICKET_CATEGORIES,
  validateAttachment,
} from '@/lib/supportService';

function resolveInitialCategory(paramCategory) {
  if (TICKET_CATEGORIES.some((c) => c.id === paramCategory)) {
    return paramCategory;
  }
  return 'product_bugs';
}

export default function SupportNew() {
  const { isAuthenticated, user } = useAuth();
  const [searchParams] = useSearchParams();

  if (!isAuthenticated) {
    return (
      <HelpCenterShell>
        <AppPage size="form" className="py-8 md:py-12 space-y-6" data-qa="support-gate-page">
          <header className="space-y-2">
            <p className="type-caption text-ink-tertiary">Customer Support</p>
            <h1 className="type-page-title text-ink-primary">Sign in to contact support</h1>
            <p className="type-body text-ink-secondary">
              Support requests are tied to your Yueora account so our team can verify ownership and reply inside My Support Requests.
            </p>
          </header>

          <Surface padding="lg" tone="panel" className="space-y-4">
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 icon-sm shrink-0 text-brand" />
              <div className="space-y-1">
                <h2 className="type-subsection text-ink-primary">Account verified support cases</h2>
                <p className="type-body-small text-ink-secondary">
                  Sign in to open a trackable ticket for import failures, bugs, billing questions, or subscription issues.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              <Button intent="primary" size="md" asChild>
                <Link to="/login?returnTo=%2Fsupport%2Fnew" data-qa="support-gate-login">
                  <span>Sign in to open a request</span>
                  <ArrowRight className="icon-xs" />
                </Link>
              </Button>
              <Button intent="secondary" size="md" asChild>
                <Link to="/help">Browse Help Center</Link>
              </Button>
            </div>
          </Surface>

          <Surface padding="md" tone="panel" className="space-y-3" data-qa="support-gate-recovery-box">
            <div className="flex items-start gap-3">
              <KeyRound className="mt-0.5 icon-sm shrink-0 text-ink-secondary" />
              <div className="space-y-1">
                <h2 className="type-subsection text-ink-primary">Can&apos;t sign in or locked out?</h2>
                <p className="type-body-small text-ink-secondary">
                  If you cannot access your email, your account is locked, or sign-in fails, use our guest account-access help form.
                </p>
              </div>
            </div>
            <Button intent="secondary" size="sm" asChild>
              <Link to="/support/access" data-qa="support-gate-access-help">
                Account access &amp; login help
              </Link>
            </Button>
          </Surface>

          <p className="type-metadata text-ink-tertiary">
            Just reporting a typo or sharing a suggestion?{' '}
            <Link to="/feedback" className="font-medium text-brand">
              Send anonymous feedback
            </Link>
          </p>
        </AppPage>
      </HelpCenterShell>
    );
  }

  return (
    <AppShell>
      <AuthenticatedSupportNew
        user={user}
        searchParams={searchParams}
      />
    </AppShell>
  );
}

function AuthenticatedSupportNew({ user, searchParams }) {
  const account = usePrototypeStore((s) => s.account);
  const subscription = usePrototypeStore((s) => s.subscription);
  const capabilities = getSupportCapabilities();

  const initialCategory = resolveInitialCategory(searchParams.get('category'));
  const initialSubject = searchParams.get('subject') || '';
  const relatedImportId = searchParams.get('importId') || '';
  const relatedScoreId = searchParams.get('scoreId') || '';
  const devFixture =
    import.meta.env.DEV && typeof window !== 'undefined'
      ? searchParams.get('fixture')
      : null;

  const [category, setCategory] = useState(initialCategory);
  const [subject, setSubject] = useState(initialSubject);
  const [description, setDescription] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdTicket, setCreatedTicket] = useState(null);

  const safeContext = buildSafeSupportContext({
    userId: user?.id || 'you',
    accountEmail: account?.email || user?.email || '',
    currentPlan: subscription?.plan || 'free',
    appVersion: 'yueora-web',
    currentUrl: typeof window !== 'undefined' ? window.location.pathname : '/support/new',
    relatedImportId: relatedImportId || null,
    relatedScoreId: relatedScoreId || null,
  });

  const handleAttachmentChange = (e) => {
    setError('');
    const files = Array.from(e.target.files || []);
    if (files.length > MAX_ATTACHMENTS) {
      setError(`You can attach up to ${MAX_ATTACHMENTS} files.`);
      return;
    }
    for (const f of files) {
      const check = validateAttachment(f);
      if (!check.valid) {
        setError(check.error);
        return;
      }
    }
    setAttachments(files);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res =
        devFixture === 'ready'
          ? await createTicket({
              category,
              subject,
              description,
              attachments,
              context: safeContext,
            }).then((r) =>
              r.status === 'not_configured'
                ? {
                    ok: true,
                    configured: true,
                    status: 'ok',
                    data: {
                      id: 'SUP-TEST-1042',
                      subject: subject.trim(),
                      category,
                      status: 'submitted',
                      createdAt: 'Just now',
                    },
                  }
                : r
            )
          : await createTicket({
              category,
              subject,
              description,
              attachments,
              context: safeContext,
            });

      if (res.ok && res.data?.id) {
        setCreatedTicket(res.data);
      } else {
        setError(res.error || 'Support request could not be created.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppPage size="standard" className="space-y-6" data-qa="support-new-page">
      <PageHeader
        title="New support request"
        description="Submit a tracked support case for account, billing, import, or product issues."
        primaryAction={
          <Button intent="secondary" size="sm" asChild>
            <Link to="/support/requests" data-qa="support-new-view-requests">
              My support requests
            </Link>
          </Button>
        }
      />

      {createdTicket ? (
        <Surface padding="lg" tone="panel" className="space-y-4" data-qa="support-created-card">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 icon-md shrink-0 text-brand" />
            <div className="space-y-1">
              <p className="type-caption text-ink-tertiary">Request ID: {createdTicket.id}</p>
              <h2 className="type-section-title text-ink-primary">{createdTicket.subject}</h2>
              <p className="type-body-small text-ink-secondary">
                Your support request has been created with status Submitted. Updates will appear in My Support Requests.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button intent="primary" size="md" asChild>
              <Link to={`/support/requests/${encodeURIComponent(createdTicket.id)}`}>
                View request details
              </Link>
            </Button>
            <Button intent="secondary" size="md" asChild>
              <Link to="/support/requests">All support requests</Link>
            </Button>
          </div>
        </Surface>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
          <div className="lg:col-span-2">
            <Surface asChild padding="lg" tone="panel">
              <form onSubmit={handleSubmit} className="space-y-5" data-qa="support-new-form">
                {!capabilities.configured && devFixture !== 'ready' && (
                  <Notice tone="neutral" padding="sm" data-qa="support-unconfigured-notice">
                    <p className="type-body-small font-medium text-ink-primary">
                      Support ticket backend not connected in this environment
                    </p>
                    <p className="mt-1 type-metadata text-ink-secondary">
                      Ticket creation requires connected server storage so real ticket IDs and team replies can be tracked. No request will be created until the backend is connected.
                    </p>
                  </Notice>
                )}

                {error && (
                  <Notice role="alert" tone="danger" padding="sm" data-qa="support-new-error">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 icon-xs shrink-0" />
                      <span className="type-body-small">{error}</span>
                    </div>
                  </Notice>
                )}

                <Field label="Issue category" htmlFor="support-category" required>
                  <NativeSelect
                    id="support-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    disabled={submitting}
                    data-qa="support-category-select"
                  >
                    {TICKET_CATEGORIES.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>

                <Field label="Subject" htmlFor="support-subject" required>
                  <Input
                    id="support-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Brief summary of the issue"
                    disabled={submitting}
                    required
                    data-qa="support-subject-input"
                  />
                </Field>

                <Field
                  label="Description"
                  htmlFor="support-description"
                  description="Include steps to reproduce, expected behavior, or exact error text."
                  required
                >
                  <Textarea
                    id="support-description"
                    rows={6}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe what happened…"
                    disabled={submitting}
                    required
                    data-qa="support-description-input"
                  />
                </Field>

                <Field
                  label="Attachments"
                  htmlFor="support-attachments"
                  description={
                    capabilities.attachmentsSupported
                      ? 'Up to 3 files (PNG, JPG, PDF, MusicXML, TXT, max 10 MB each).'
                      : 'Attachment upload storage activates once server support storage is connected.'
                  }
                >
                  <div className="space-y-2">
                    <Input
                      id="support-attachments"
                      type="file"
                      multiple
                      accept=".png,.jpg,.jpeg,.webp,.pdf,.xml,.musicxml,.mxl,.txt,.json"
                      disabled={submitting || !capabilities.attachmentsSupported}
                      onChange={handleAttachmentChange}
                      data-qa="support-attachments-input"
                    />
                    {attachments.length > 0 && (
                      <ul className="space-y-1 type-metadata text-ink-secondary">
                        {attachments.map((f) => (
                          <li key={f.name} className="flex items-center gap-1.5">
                            <Paperclip className="icon-xs" />
                            <span>{f.name}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </Field>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <p className="type-metadata text-ink-tertiary">
                    Sharing a typo or suggestion?{' '}
                    <Link to="/feedback" className="font-medium text-brand">
                      Send feedback
                    </Link>
                  </p>
                  <Button
                    type="submit"
                    intent="primary"
                    size="md"
                    disabled={submitting}
                    data-qa="support-submit-button"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="icon-xs animate-spin" />
                        <span>Submitting…</span>
                      </>
                    ) : (
                      <>
                        <MessageSquare className="icon-xs" />
                        <span>Submit support request</span>
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </Surface>
          </div>

          <div className="space-y-4">
            <Surface padding="md" tone="panel" data-qa="support-context-preview">
              <h2 className="type-subsection text-ink-primary">Included context</h2>
              <p className="mt-1 type-metadata text-ink-secondary">
                Attached automatically to speed up troubleshooting. Your private scores and takes are never attached.
              </p>
              <dl className="mt-4 space-y-2.5 type-metadata">
                <div>
                  <dt className="type-caption text-ink-tertiary">Account</dt>
                  <dd className="text-ink-primary truncate">{safeContext.accountEmail || 'Signed-in account'}</dd>
                </div>
                <div>
                  <dt className="type-caption text-ink-tertiary">Plan</dt>
                  <dd className="text-ink-primary">{safeContext.currentPlan}</dd>
                </div>
                {safeContext.relatedImportId && (
                  <div>
                    <dt className="type-caption text-ink-tertiary">Related import</dt>
                    <dd className="font-mono text-ink-primary">{safeContext.relatedImportId}</dd>
                  </div>
                )}
                {safeContext.relatedScoreId && (
                  <div>
                    <dt className="type-caption text-ink-tertiary">Related score ID</dt>
                    <dd className="font-mono text-ink-primary">{safeContext.relatedScoreId}</dd>
                  </div>
                )}
              </dl>
            </Surface>
          </div>
        </div>
      )}
    </AppPage>
  );
}
