import { useState, useEffect } from 'react';
import { Mail, ArrowUpRight } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { FilterTabs, FilterTab } from '@/components/patterns/FilterTabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

const SUPPORT_EMAIL = 'support@yueora.com';

export const SUPPORT_TOPICS = /** @type {const} */ ([
  'Account',
  'Subscription & Billing',
  'Score Import',
  'Recognition Issues',
  'Practice',
  'Other',
]);

/**
 * ContactSupportDialog — Single global modal for product support and issue reporting.
 * Provides preset topic shortcuts plus free-text subject prefill and truthful email draft delivery.
 */
export default function ContactSupportDialog({
  open,
  onOpenChange,
  defaultTopic = '',
}) {
  const [topic, setTopic] = useState(defaultTopic);
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (open) {
      setTopic(defaultTopic);
      setMessage('');
      setEmail('');
      setSent(false);
    }
  }, [open, defaultTopic]);

  const handleSubmit = (e) => {
    e?.preventDefault?.();
    const formEl = e?.currentTarget;
    if (formEl && typeof formEl.checkValidity === 'function' && !formEl.checkValidity()) {
      formEl.reportValidity?.();
      return;
    }

    const trimmedTopic = topic.trim();
    const trimmedMessage = message.trim();
    const trimmedEmail = email.trim();
    if (!trimmedTopic || !trimmedMessage || !trimmedEmail) {
      return;
    }

    const subject = encodeURIComponent(trimmedTopic);
    const bodyText = encodeURIComponent(
      `From: ${trimmedEmail}\n\n${trimmedMessage}`
    );
    const mailtoUri = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${bodyText}`;

    try {
      window.location.href = mailtoUri;
    } catch {
      // browser fallback
    }

    setSent(true);
  };

  const handleClose = () => {
    onOpenChange?.(false);
    setSent(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" data-qa="contact-support-dialog">
        <DialogHeader>
          <DialogTitle>Contact support</DialogTitle>
        </DialogHeader>

        {sent ? (
          <>
            <div className="py-6 text-center" data-qa="contact-support-sent">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-line-subtle bg-surface-canvas text-brand">
                <Mail className="h-5 w-5" />
              </div>
              <p className="mt-3 type-body-small font-medium text-ink-primary">
                Email draft prepared
              </p>
              <p className="mt-1 type-metadata text-ink-secondary max-w-xs mx-auto">
                Your browser attempted to open your email application with a draft for {SUPPORT_EMAIL}. Opening an email app does not send the message automatically.
              </p>
              <div className="mt-4 rounded-control border border-line-subtle bg-neutral-muted/50 p-2.5 type-detail text-ink-secondary">
                <span>If your mail app didn&apos;t open, write directly to: </span>
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="font-medium text-brand hover:underline inline-flex items-center gap-0.5 ml-1"
                >
                  {SUPPORT_EMAIL}
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" onClick={handleClose}>Done</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3" data-qa="contact-support-form">
            <div className="space-y-2">
              <Label htmlFor="support-topic">Topic</Label>
              <FilterTabs aria-label="Common support topics" data-qa="support-topic-presets">
                {SUPPORT_TOPICS.map((preset) => (
                  <FilterTab
                    key={preset}
                    active={topic === preset}
                    onClick={() => setTopic(preset)}
                  >
                    {preset}
                  </FilterTab>
                ))}
              </FilterTabs>
              <Input
                id="support-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Choose a topic above or describe briefly"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="support-msg">Message</Label>
              <Textarea
                id="support-msg"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="How can we help?"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="support-email">Your email</Label>
              <Input
                id="support-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" intent="secondary" onClick={handleClose} data-qa="support-cancel-button">
                Cancel
              </Button>
              <Button type="submit" data-qa="support-submit-button">
                Open email app
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
