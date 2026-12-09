import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import HelpCenterShell from '@/components/help/HelpCenterShell';
import AppPage from '@/components/patterns/AppPage';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/select';
import { getSupportCapabilities, submitGuestAccessRequest } from '@/lib/supportService';

export default function SupportAccessHelp() {
  const capabilities = getSupportCapabilities();
  const [issueType, setIssueType] = useState('login_issues');
  const [contactEmail, setContactEmail] = useState('');
  const [accountIdentifier, setAccountIdentifier] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await submitGuestAccessRequest({
        issueType,
        contactEmail,
        accountIdentifier,
        description,
      });
      if (res.ok) {
        setSubmitted(true);
      } else {
        setError(res.error || 'Recovery request could not be sent.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <HelpCenterShell>
      <AppPage size="form" className="py-8 md:py-12 space-y-6" data-qa="support-access-page">
        <div>
          <Button intent="quiet" size="sm" asChild>
            <Link to="/support/new">
              <ArrowLeft className="icon-xs" />
              <span>Back to Support</span>
            </Link>
          </Button>
        </div>

        <header className="space-y-2">
          <p className="type-caption text-ink-tertiary">Account Recovery Support</p>
          <h1 className="type-page-title text-ink-primary">Account access &amp; sign-in help</h1>
          <p className="type-body text-ink-secondary">
            For locked accounts, login failures, or lost access to your registration email. For your protection, account and billing details cannot be shared before identity verification.
          </p>
        </header>

        {submitted ? (
          <Surface padding="lg" tone="panel" className="space-y-3" data-qa="support-access-submitted">
            <CheckCircle2 className="icon-lg text-brand" />
            <h2 className="type-section-title text-ink-primary">Verification request received</h2>
            <p className="type-body-small text-ink-secondary">
              Our support team will reach out to your contact email with identity verification steps.
            </p>
          </Surface>
        ) : (
          <Surface asChild padding="lg" tone="panel">
            <form onSubmit={handleSubmit} className="space-y-5" data-qa="support-access-form">
              {!capabilities.configured && (
                <Notice tone="neutral" padding="sm" data-qa="support-access-unconfigured">
                  <p className="type-body-small font-medium text-ink-primary">
                    Online recovery intake is not connected in this environment
                  </p>
                  <p className="mt-1 type-metadata text-ink-secondary">
                    When connected, verified access requests route to our security queue. In the meantime, try resetting your password or contacting support@yueora.com from a reachable email.
                  </p>
                </Notice>
              )}

              {error && (
                <Notice role="alert" tone="danger" padding="sm">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 icon-xs shrink-0" />
                    <span className="type-body-small">{error}</span>
                  </div>
                </Notice>
              )}

              <Field label="Access issue" htmlFor="access-issue-type" required>
                <NativeSelect
                  id="access-issue-type"
                  value={issueType}
                  onChange={(e) => setIssueType(e.target.value)}
                  disabled={submitting}
                >
                  <option value="login_issues">Unable to sign in</option>
                  <option value="account_access">Account locked or compromised</option>
                  <option value="lost_email">Lost access to account email</option>
                </NativeSelect>
              </Field>

              <Field
                label="Email where we can reach you"
                htmlFor="access-contact-email"
                required
              >
                <Input
                  id="access-contact-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="reachable@example.com"
                  disabled={submitting}
                  required
                />
              </Field>

              <Field
                label="Account email or display name (if remembered)"
                htmlFor="access-account-id"
              >
                <Input
                  id="access-account-id"
                  value={accountIdentifier}
                  onChange={(e) => setAccountIdentifier(e.target.value)}
                  placeholder="account@example.com"
                  disabled={submitting}
                />
              </Field>

              <Field label="Describe what happened" htmlFor="access-description" required>
                <Textarea
                  id="access-description"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the sign-in error, lock message, or email change issue…"
                  disabled={submitting}
                  required
                />
              </Field>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Link to="/forgot-password" className="type-body-small font-medium text-brand">
                  Try password reset
                </Link>
                <Button type="submit" intent="primary" size="md" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="icon-xs animate-spin" />
                      <span>Submitting…</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="icon-xs" />
                      <span>Request access help</span>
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
