import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CheckCheck, Bell } from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { getCurrentInternalLocation } from '@/lib/commercialNavigation';
import { Button } from '@/components/ui/button';
import AppPage from '@/components/patterns/AppPage';
import PageHeader from '@/components/patterns/PageHeader';
import EmptyState from '@/components/patterns/EmptyState';
import { Surface } from '@/components/patterns/Surface';
import { FilterTabs, FilterTab } from '@/components/patterns/FilterTabs';
import NotificationRow from '@/components/notifications/NotificationRow';
import {
  isRecentNotificationTime,
  filterNotificationsForRecipient,
  filterNotificationsByTab,
} from '@/lib/notificationSemantics';

const filters = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'sharing', label: 'Scores' },
  { key: 'performances', label: 'Preserved Takes' },
  { key: 'comments', label: 'Comments' },
  { key: 'imports', label: 'Imports' },
  { key: 'system', label: 'System' },
];

export default function Notifications() {
  const location = useLocation();
  const navigate = useNavigate();
  const handleNotificationNavigate = (href) => {
    if (href === '/plans' || href?.startsWith('/plans?')) {
      navigate(href, { state: { returnTo: getCurrentInternalLocation(location) } });
      return;
    }
    navigate(href);
  };
  const items = usePrototypeStore((s) => s.notifications);
  const markRead = usePrototypeStore((s) => s.markNotificationRead);
  const markAllRead = usePrototypeStore((s) => s.markAllNotificationsRead);

  const [tab, setTab] = useState('all');

  // Notifications can be addressed to a specific person; only yours are listed.
  const mine = useMemo(() => filterNotificationsForRecipient(items, 'you'), [items]);

  const filtered = useMemo(() => filterNotificationsByTab(mine, tab), [mine, tab]);

  const unreadCount = useMemo(() => mine.filter((n) => n.unread).length, [mine]);

  const groups = useMemo(() => {
    const today = [];
    const earlier = [];
    filtered.forEach((n) => {
      if (isRecentNotificationTime(n.time)) {
        today.push(n);
      } else {
        earlier.push(n);
      }
    });
    return { today, earlier };
  }, [filtered]);

  return (
    <AppPage size="standard">
      <PageHeader
        title="Notifications"
        description={`${unreadCount} unread`}
        primaryAction={
          unreadCount > 0 ? (
            <Button intent="secondary" size="sm" onClick={markAllRead}>
              <CheckCheck className="mr-1.5 icon-xs" /> Mark all read
            </Button>
          ) : undefined
        }
      />

      <FilterTabs aria-label="Notification filters" className="mt-5">
        {filters.map((t) => (
          <FilterTab
            key={t.key}
            active={tab === t.key}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </FilterTab>
        ))}
      </FilterTabs>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="When something happens — a score is ready, an invitation is accepted — it'll show up here."
        />
      ) : (
        <div className="mt-5 space-y-6">
          {groups.today.length > 0 && (
            <Group
              label="Today"
              items={groups.today}
              onOpen={(id) => markRead(id)}
              navigate={handleNotificationNavigate}
            />
          )}
          {groups.earlier.length > 0 && (
            <Group
              label="Earlier"
              items={groups.earlier}
              onOpen={(id) => markRead(id)}
              navigate={handleNotificationNavigate}
            />
          )}
        </div>
      )}
    </AppPage>
  );
}

function Group({ label, items, onOpen, navigate }) {
  return (
    <div>
      <h2 className="mb-2 type-caption text-ink-tertiary">{label}</h2>
      <Surface asChild divided>
        <ul>
          {items.map((n) => (
            <li key={n.id}>
              <NotificationRow
                item={n}
                onOpen={onOpen}
                onNavigate={navigate}
              />
            </li>
          ))}
        </ul>
      </Surface>
    </div>
  );
}
