import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2, Paperclip, Send, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import AppPage from '@/components/patterns/AppPage';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import StateMessage from '@/components/patterns/StateMessage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import {
  getTicket,
  getTicketStatusMeta,
  replyTicket,
} from '@/lib/supportService';

const SAMPLE_DETAIL = {
  id: 'SUP-1041',
  ownerId: 'you',
  categoryLabel: 'Import failures',
  subject: 'Multi-page Debussy scan stopped on page 3',
  status: 'waiting_for_user',
  createdAt: 'Dec 6, 2026',
  updatedAt: 'Today · 09:40',
  messages: [
    {
      id: 'm1',
      authorRole: 'user',
      authorName: 'You',
      createdAt: 'Dec 6, 2026 · 18:12',
      body: 'I uploaded a 5-page PDF of Clair de Lune. Recognition stopped at page 3 with a staff detection error.',
      attachments: [{ name: 'page-3-crop.png' }],
    },
    {
      id: 'm2',
      authorRole: 'support',
      authorName: 'Yueora Support',
      createdAt: 'Today · 09:40',
      body: 'Thanks for reporting this. Could you share whether page 3 was rotated before upload or scanned in dim lighting?',
      attachments: [],
    },
  ],
};

export default function SupportRequestDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const fixture = import.meta.env.DEV ? searchParams.get('fixture') : null;

  const [loading, setLoading] = useState(true);
  const [ticket, setTicket] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const loadTicket = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    if (fixture === 'unauthorized') {
      setTicket(null);
      setLoadError({
        status: 'forbidden',
        message: 'You do not have permission to view this support request.',
      });
      setLoading(false);
      return;
    }

    if (fixture === 'sample') {
      setTicket({ ...SAMPLE_DETAIL, id: id || SAMPLE_DETAIL.id });
      setLoading(false);
      return;
    }

    try {
      const res = await getTicket(id, { userId: user?.id || 'you' });
      if (res.ok && res.data) {
        setTicket(res.data);
      } else {
        setTicket(null);
        setLoadError({ status: res.status, message: res.error });
      }
    } finally {
      setLoading(false);
    }
  }, [fixture, id, user?.id]);

  useEffect(() => {
    loadTicket();
  }, [loadTicket]);

  const handleReply = async (e) => {
    e.preventDefault();
    setReplyError('');
    setSendingReply(true);
    try {
      if (fixture === 'sample') {
        const trimmed = replyText.trim();
        if (!trimmed) {
          setReplyError('Please enter a reply before sending.');
          return;
        }
        setTicket((prev) =>
          prev
            ? {
                ...prev,
                messages: [
                  ...(prev.messages || []),
                  {
                    id: `m-${Date.now()}`,
                    authorRole: 'user',
                    authorName: 'You',
                    createdAt: 'Just now',
                    body: trimmed,
                    attachments: [],
                  },
                ],
              }
            : prev
        );
        setReplyText('');
        return;
      }

      const res = await replyTicket(id, {
        message: replyText,
        userId: user?.id || 'you',
      });
      if (res.ok && res.data) {
        setTicket((prev) => (res.data.ticket ? res.data.ticket : prev));
        setReplyText('');
      } else {
        setReplyError(res.error || 'Unable to send reply.');
      }
    } finally {
      setSendingReply(false);
    }
  };

  if (loading) {
    return (
      <AppPage size="form" className="py-10">
        <Surface padding="md" tone="panel">
          <div className="flex items-center gap-2 type-body-small text-ink-secondary">
            <Loader2 className="icon-xs animate-spin" />
            <span>Loading support request…</span>
          </div>
        </Surface>
      </AppPage>
    );
  }

  if (loadError?.status === 'forbidden') {
    return (
      <AppPage size="form" data-qa="support-detail-forbidden">
        <StateMessage
          icon={ShieldAlert}
          tone="danger"
          title="Access restricted"
          description={loadError.message}
          primaryAction={
            <Button intent="primary" size="md" asChild>
              <Link to="/support/requests">Back to my requests</Link>
            </Button>
          }
        />
      </AppPage>
    );
  }

  if (!ticket) {
    return (
      <AppPage size="form" data-qa="support-detail-unavailable">
        <StateMessage
          icon={AlertCircle}
          title="Support request unavailable"
          description={loadError?.message || 'This support request could not be loaded.'}
          primaryAction={
            <Button intent="primary" size="md" asChild>
              <Link to="/support/requests">Back to my requests</Link>
            </Button>
          }
        />
      </AppPage>
    );
  }

  const statusMeta = getTicketStatusMeta(ticket.status);
  const canReply = ticket.status !== 'closed';

  return (
    <AppPage size="form" className="space-y-6" data-qa="support-request-detail-page">
      <div>
        <Button intent="quiet" size="sm" asChild>
          <Link to="/support/requests">
            <ArrowLeft className="icon-xs" />
            <span>My support requests</span>
          </Link>
        </Button>
      </div>

      <Surface padding="md" tone="panel" className="space-y-3" data-qa="support-detail-header">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono type-caption text-ink-tertiary">{ticket.id}</span>
          <Badge variant={/** @type {any} */ (statusMeta.variant)} shape="pill" data-qa="support-detail-status">
            {statusMeta.label}
          </Badge>
        </div>
        <h1 className="type-page-title text-ink-primary">{ticket.subject}</h1>
        <p className="type-metadata text-ink-tertiary">
          {ticket.categoryLabel} · Created {ticket.createdAt} · Last updated {ticket.updatedAt}
        </p>
        <p className="type-metadata text-ink-secondary">
          Ticket status is managed by our support team as we investigate your case.
        </p>
      </Surface>

      {/* Conversation history */}
      <div className="space-y-3" data-qa="support-detail-messages">
        {(ticket.messages || []).map((msg) => (
          <Surface
            key={msg.id}
            padding="md"
            tone={msg.authorRole === 'support' ? 'canvas' : 'panel'}
            border={msg.authorRole === 'support' ? 'brand' : 'subtle'}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="type-body-small font-medium text-ink-primary">
                {msg.authorName}
              </span>
              <span className="type-caption text-ink-tertiary">{msg.createdAt}</span>
            </div>
            <p className="mt-2 type-body-small text-ink-secondary">{msg.body}</p>
            {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {msg.attachments.map((att) => (
                  <Badge key={att.name} variant="outline" shape="pill">
                    <Paperclip className="mr-1 icon-xs" />
                    <span>{att.name}</span>
                  </Badge>
                ))}
              </div>
            )}
          </Surface>
        ))}
      </div>

      {canReply && (
        <Surface asChild padding="md" tone="panel">
          <form onSubmit={handleReply} className="space-y-4" data-qa="support-reply-form">
            {replyError && (
              <Notice role="alert" tone="danger" padding="sm">
                <p className="type-body-small">{replyError}</p>
              </Notice>
            )}
            <Field label="Add a reply" htmlFor="support-reply-input" required>
              <Textarea
                id="support-reply-input"
                rows={4}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Share additional details for our team…"
                disabled={sendingReply}
                required
              />
            </Field>
            <Separator />
            <div className="flex justify-end">
              <Button
                type="submit"
                intent="primary"
                size="sm"
                disabled={sendingReply}
                data-qa="support-reply-submit"
              >
                {sendingReply ? (
                  <>
                    <Loader2 className="icon-xs animate-spin" />
                    <span>Sending…</span>
                  </>
                ) : (
                  <>
                    <Send className="icon-xs" />
                    <span>Send reply</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </Surface>
      )}
    </AppPage>
  );
}
