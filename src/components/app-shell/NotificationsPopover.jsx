import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { filterNotificationsForRecipient } from '@/lib/notificationSemantics';
import { IconButton } from '@/components/ui/icon-button';
import { Button } from '@/components/ui/button';
import { CountBadge } from '@/components/patterns/CountBadge';
import { Surface } from '@/components/patterns/Surface';
import NotificationRow from '@/components/notifications/NotificationRow';
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from '@/components/ui/popover';

/**
 * NotificationsPopover — Global Toolbar notifications trigger & recent feed preview.
 * Scopes recipient items, reveals unread badge, supports quick navigation, and links to /notifications.
 */
export default function NotificationsPopover({
  testId = 'notifications-trigger',
  badgeTestId = 'notification-badge',
}) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const items = usePrototypeStore((s) => s.notifications) || [];
  const markRead = usePrototypeStore((s) => s.markNotificationRead);
  const markAllRead = usePrototypeStore((s) => s.markAllNotificationsRead);

  const mine = useMemo(() => filterNotificationsForRecipient(items, 'you'), [items]);
  const unreadCount = useMemo(() => mine.filter((n) => n.unread).length, [mine]);
  const recent = useMemo(() => mine.slice(0, 5), [mine]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className="relative inline-flex shrink-0">
        <PopoverTrigger asChild>
          <IconButton
            icon={Bell}
            size="md"
            tone="quiet"
            label={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
            data-qa={testId}
          />
        </PopoverTrigger>
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            data-qa={badgeTestId}
            className="pointer-events-none absolute top-1.5 right-1.5 flex h-2 w-2 rounded-full bg-brand"
          />
        )}
      </div>

      <PopoverContent align="end" padding="none" className="w-80 sm:w-96 max-w-[calc(100vw-1.5rem)]">
        <div className="flex items-center justify-between border-b border-line-subtle px-4 py-3">
          <div className="flex items-center gap-2">
            <p className="type-subsection text-ink-primary">Notifications</p>
            {unreadCount > 0 && <CountBadge tone="attention">{unreadCount}</CountBadge>}
          </div>
          {unreadCount > 0 && (
            <Button intent="quiet" size="xs" onClick={markAllRead}>
              <CheckCheck className="icon-xs" />
              <span>Mark all read</span>
            </Button>
          )}
        </div>

        <div className="max-h-80 overflow-y-auto">
          {recent.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="type-body-small text-ink-secondary">You&apos;re all caught up</p>
              <p className="mt-1 type-metadata text-ink-tertiary">
                Updates about your scores, imports, and shared takes appear here.
              </p>
            </div>
          ) : (
            <Surface asChild divided border="none" radius="none">
              <div>
                {recent.map((item) => (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    onOpen={(id) => markRead(id)}
                    onNavigate={(href) => {
                      setOpen(false);
                      navigate(href);
                    }}
                  />
                ))}
              </div>
            </Surface>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line-subtle px-4 py-2.5">
          <Link
            to="/notifications"
            onClick={() => setOpen(false)}
            className="type-body-small font-medium text-brand hover:underline"
          >
            View all notifications
          </Link>
          <Link
            to="/settings/notifications"
            onClick={() => setOpen(false)}
            className="type-metadata text-ink-tertiary hover:text-ink-primary"
          >
            Preferences
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
