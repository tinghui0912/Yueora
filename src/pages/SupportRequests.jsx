import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight, Inbox, Loader2, Plus } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import AppPage from '@/components/patterns/AppPage';
import PageHeader from '@/components/patterns/PageHeader';
import EmptyState from '@/components/patterns/EmptyState';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { InteractiveRow } from '@/components/patterns/InteractiveRow';
import { FilterTabs, FilterTab } from '@/components/patterns/FilterTabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  getSupportCapabilities,
  getTicketStatusMeta,
  listMyTickets,
  TICKET_STATUSES,
} from '@/lib/supportService';

const SAMPLE_TICKETS = [
  {
    id: 'SUP-1041',
    ownerId: 'you',
    categoryLabel: 'Import failures',
    subject: 'Multi-page Debussy scan stopped on page 3',
    status: 'waiting_for_user',
    createdAt: 'Dec 6, 2026',
    updatedAt: 'Today · 09:40',
  },
  {
    id: 'SUP-1038',
    ownerId: 'you',
    categoryLabel: 'Subscription problems',
    subject: 'Confirming annual billing interval switch',
    status: 'in_progress',
    createdAt: 'Dec 3, 2026',
    updatedAt: 'Yesterday',
  },
  {
    id: 'SUP-1019',
    ownerId: 'you',
    categoryLabel: 'Account access',
    subject: 'Backup recovery email question',
    status: 'resolved',
    createdAt: 'Nov 24, 2026',
    updatedAt: 'Nov 26, 2026',
  },
];

const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'waiting_for_user', label: 'Waiting for your reply' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'closed', label: 'Closed' },
];

export default function SupportRequests() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);

  const fixture = import.meta.env.DEV ? searchParams.get('fixture') : null;
  const capabilities = getSupportCapabilities();

  const loadTickets = useCallback(async () => {
    setLoading(true);
    if (fixture === 'sample') {
      const items =
        statusFilter === 'all'
          ? SAMPLE_TICKETS
          : SAMPLE_TICKETS.filter((t) => t.status === statusFilter);
      setResult({ ok: true, configured: true, status: 'ok', data: { tickets: items } });
      setLoading(false);
      return;
    }

    try {
      const res = await listMyTickets({ userId: user?.id || 'you', status: statusFilter });
      setResult(res);
    } finally {
      setLoading(false);
    }
  }, [fixture, statusFilter, user?.id]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const tickets = Array.isArray(result?.data?.tickets) ? result.data.tickets : [];

  return (
    <AppPage size="standard" className="space-y-6" data-qa="support-requests-page">
      <PageHeader
        title="My support requests"
        description="View submitted cases and continue conversations with our support team."
        primaryAction={
          <Button intent="primary" size="md" asChild>
            <Link to="/support/new" data-qa="support-requests-new-cta">
              <Plus className="icon-xs" />
              <span>New support request</span>
            </Link>
          </Button>
        }
      />

      <FilterTabs aria-label="Filter support requests by status" data-qa="support-status-filters">
        {STATUS_FILTERS.map((f) => (
          <FilterTab
            key={f.key}
            active={statusFilter === f.key}
            onClick={() => setStatusFilter(f.key)}
            data-qa={`support-filter-${f.key}`}
          >
            {f.label}
          </FilterTab>
        ))}
      </FilterTabs>

      {!capabilities.configured && fixture !== 'sample' && (
        <Notice tone="neutral" padding="sm" data-qa="support-requests-unconfigured">
          <p className="type-body-small font-medium text-ink-primary">
            Support request history is not connected yet
          </p>
          <p className="mt-1 type-metadata text-ink-secondary">
            Ticket lists and agent replies synchronize directly from your backend Support Ticket API once configured.
          </p>
        </Notice>
      )}

      {loading ? (
        <Surface padding="md" tone="panel">
          <div className="flex items-center gap-2 type-body-small text-ink-secondary">
            <Loader2 className="icon-xs animate-spin text-ink-tertiary" />
            <span>Loading support requests…</span>
          </div>
        </Surface>
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No support requests"
          description={
            statusFilter === 'all'
              ? 'You have not opened any support requests.'
              : `No requests currently marked ${TICKET_STATUSES[statusFilter]?.label || statusFilter}.`
          }
          action={
            <Button intent="secondary" size="md" asChild>
              <Link to="/support/new">New support request</Link>
            </Button>
          }
        />
      ) : (
        <Surface divided padding="none" tone="panel" data-qa="support-requests-list">
          {tickets.map((ticket) => {
            const statusMeta = getTicketStatusMeta(ticket.status);
            const detailUrl =
              fixture === 'sample'
                ? `/support/requests/${encodeURIComponent(ticket.id)}?fixture=sample`
                : `/support/requests/${encodeURIComponent(ticket.id)}`;
            return (
              <InteractiveRow key={ticket.id} asChild>
                <Link
                  to={detailUrl}
                  className="flex flex-wrap items-center justify-between gap-4 p-4"
                  data-qa={`support-ticket-row-${ticket.id}`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono type-caption text-ink-tertiary">{ticket.id}</span>
                      <Badge variant={/** @type {any} */ (statusMeta.variant)} shape="pill">
                        {statusMeta.label}
                      </Badge>
                    </div>
                    <p className="type-body-small font-medium text-ink-primary truncate">
                      {ticket.subject}
                    </p>
                    <p className="type-metadata text-ink-tertiary">
                      {ticket.categoryLabel} · Created {ticket.createdAt} · Updated {ticket.updatedAt}
                    </p>
                  </div>
                  <ChevronRight className="icon-sm shrink-0 text-ink-tertiary" />
                </Link>
              </InteractiveRow>
            );
          })}
        </Surface>
      )}
    </AppPage>
  );
}
