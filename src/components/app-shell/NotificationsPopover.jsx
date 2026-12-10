import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { getCurrentInternalLocation } from '@/lib/commercialNavigation';
import {
  filterNotificationsForRecipient,
  formatNotificationBadge,
} from '@/lib/notificationSemantics';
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
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';

/**
 * NotificationsPopover — Sidebar & Mobile Header notifications trigger & recent feed preview.
 * Scopes recipient items, renders numeric/9+ unread CountBadge, supports mark-all-read and deep links.
 * @param {{
 *   testId?: string,
 *   badgeTestId?: string,
 *   side?: 'top' | 'right' | 'bottom' | 'left',
 *   align?: 'center' | 'start' | 'end',
 *   tooltipLabel?: string,
 * }} props
 */
export default function NotificationsPopover({
  testId = 'notifications-trigger',
  badgeTestId = 'notification-badge',
  side = 'bottom',
  align = 'end',
  tooltipLabel = undefined,
}) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const items = usePrototypeStore((s) => s.notifications) || [];
  const markRead = usePrototypeStore((s) => s.markNotificationRead);
  const markAllRead = usePrototypeStore((s) => s.markAllNotificationsRead);

  const mine = useMemo(() => filterNotificationsForRecipient(items, 'you'), [items]);
  const unreadCount = useMemo(() => mine.filter((n) => n.unread).length, [mine]);
  const badgeText = formatNotificationBadge(unreadCount);
  const recent = useMemo(() => mine.slice(0, 5), [mine]);

  const triggerWrapper = (
    <div className="relative inline-flex shrink-0 pt-1 pr-1">
      <PopoverTrigger asChild>
        <IconButton
          icon={Bell}
          size="md"
          tone="quiet"
          label={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
          data-qa={testId}
        />
      </PopoverTrigger>
      {badgeText && (
        <CountBadge
          tone="attention"
          data-qa={badgeTestId}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0"
        >
          {badgeText}
        </CountBadge>
      )}
    </div>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {tooltipLabel ? (
        <Tooltip>
          <TooltipTrigger asChild>{triggerWrapper}</TooltipTrigger>
          <TooltipContent side="right">{tooltipLabel}</TooltipContent>
        </Tooltip>
      ) : (
        triggerWrapper
      )}

      <PopoverContent
        side={side}
        align={align}
        padding="none"
        className="w-80 sm:w-96 max-w-[calc(100vw-1rem)]"
        data-qa="notifications-popover-content"
      >
        <div className="flex items-center justify-between border-b border-line-subtle px-4 py-3">
          <div className="flex items-center gap-2">
            <p className="type-subsection text-ink-primary">Notifications</p>
            {unreadCount > 0 && <CountBadge tone="attention">{unreadCount}</CountBadge>}
          </div>
          {unreadCount > 0 && (
            <Button intent="quiet" size="xs" onClick={markAllRead} data-qa="notifications-mark-all-read">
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
                      if (href === '/plans' || href.startsWith('/plans?')) {
                        navigate(href, { state: { returnTo: getCurrentInternalLocation(location) } });
                        return;
                      }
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
