import { Link, NavLink } from 'react-router-dom';
import {
  Settings as SettingsIcon,
  CreditCard,
  HelpCircle,
  LifeBuoy,
  BookOpen,
  Inbox,
  MessageSquare,
  LogOut,
  LogIn,
} from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';
import { usePrototypeStore } from '@/stores/prototypeStore';
import {
  normalizeSubscription,
  getSubscriptionAction,
  getSidebarSubscriptionSummary,
} from '@/lib/commercialEntitlements';

/**
 * UserAccountMenu — Unified Avatar dropdown shared across Desktop Sidebar,
 * Mobile Header, PublicHeader, and HelpCenterHeader.
 * Hosts account identity & real plan status, unified Plan & Settings routes,
 * context-aware Help & Support submenu (Help Center, Contact Support, Requests, Feedback), and auth action.
 *
 * @param {{
 *   user?: { full_name?: string, email?: string } | null,
 *   account?: { displayName?: string, email?: string } | null,
 *   subscription?: Record<string, any> | null,
 *   plans?: Record<string, any> | null,
 *   subscriptionLoading?: boolean,
 *   isAuthenticated?: boolean,
 *   context?: 'app' | 'public' | 'help',
 *   logout?: () => void,
 *   variant?: 'avatar' | 'sidebar',
 *   collapsed?: boolean,
 *   side?: 'top' | 'right' | 'bottom' | 'left',
 *   align?: 'center' | 'start' | 'end',
 *   touchMobile?: boolean,
 *   tooltipLabel?: string,
 *   testId?: string,
 *   signOutTestId?: string,
 * }} props
 */
export default function UserAccountMenu({
  user = null,
  account = null,
  subscription: subscriptionProp = undefined,
  plans: plansProp = undefined,
  subscriptionLoading = false,
  isAuthenticated: isAuthenticatedProp = undefined,
  context = 'app',
  logout,
  variant = 'avatar',
  collapsed = false,
  side = 'bottom',
  align = 'end',
  touchMobile = false,
  tooltipLabel = undefined,
  testId = 'account-menu-trigger',
  signOutTestId = 'signout-button',
}) {
  const storeSubscription = usePrototypeStore((s) => s.subscription);
  const storePlans = usePrototypeStore((s) => s.plans);

  const authed = typeof isAuthenticatedProp === 'boolean' ? isAuthenticatedProp : Boolean(user);
  const subscription = subscriptionProp !== undefined ? subscriptionProp : storeSubscription;
  const plans = plansProp !== undefined ? plansProp : storePlans;
  const normalizedSub = normalizeSubscription(subscription, plans, {
    isLoading: subscriptionLoading,
  });
  const subscriptionAction = getSubscriptionAction(normalizedSub, 'menu');
  const subSummary = getSidebarSubscriptionSummary(subscription, plans, {
    isLoading: subscriptionLoading,
  });

  const displayName = authed
    ? account?.displayName || user?.full_name || user?.email || 'You'
    : 'Guest';
  const email = authed
    ? account?.email || user?.email || 'Account'
    : 'Not signed in';
  const initials = displayName.slice(0, 1).toUpperCase();

  const triggerEl =
    variant === 'sidebar' && !collapsed ? (
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-qa={testId}
          aria-label="Account menu"
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-control px-2 py-1.5 text-left transition-colors hover:bg-neutral-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Avatar className="h-8 w-8 shrink-0">
            <AvatarFallback className="bg-brand type-body-small font-semibold text-brand-foreground">
              {initials}
            </AvatarFallback>
          </Avatar>
          <span className="min-w-0 flex-1">
            <span className="block truncate type-body-small font-medium text-ink-primary">
              {displayName}
            </span>
            <span className="block truncate type-caption text-ink-tertiary" data-qa="account-trigger-plan">
              {authed ? subSummary.planLabel : 'Guest session'}
            </span>
          </span>
        </button>
      </DropdownMenuTrigger>
    ) : (
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-qa={testId}
          className={`flex shrink-0 items-center justify-center rounded-full border border-line-subtle bg-surface-panel transition-colors hover:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
            touchMobile
              ? 'h-control-xl w-control-xl md:h-control-md md:w-control-md'
              : 'h-9 w-9 min-h-control-md min-w-control-md'
          }`}
          aria-label="Account menu"
        >
          <Avatar className="h-7 w-7">
            <AvatarFallback className="bg-brand type-body-small font-semibold text-brand-foreground">
              {initials}
            </AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
    );

  return (
    <>
      <DropdownMenu>
        {tooltipLabel ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex shrink-0">{triggerEl}</span>
            </TooltipTrigger>
            <TooltipContent side="right">{tooltipLabel}</TooltipContent>
          </Tooltip>
        ) : (
          triggerEl
        )}

        <DropdownMenuContent
          side={side}
          align={align}
          className="w-60 max-w-[calc(100vw-1rem)]"
          data-qa="account-menu-content"
        >
          <DropdownMenuLabel className="font-normal">
            <div className="flex items-center gap-2.5">
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarFallback className="bg-brand type-body-small font-semibold text-brand-foreground">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="type-body-small font-semibold text-ink-primary truncate">
                  {displayName}
                </p>
                <p className="type-metadata text-ink-tertiary truncate">{email}</p>
              </div>
            </div>
            {authed && (
              <div className="mt-2">
                <Badge variant="secondary" shape="pill" data-qa="account-menu-plan-badge">
                  {subSummary.planLabel}
                </Badge>
              </div>
            )}
          </DropdownMenuLabel>

          <DropdownMenuSeparator className="bg-line-subtle" />

          {authed ? (
            <>
              {subscriptionAction.label && subscriptionAction.to && (
                <DropdownMenuItem asChild>
                  <NavLink
                    to={subscriptionAction.to}
                    data-qa="account-menu-subscription-link"
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <CreditCard className="icon-xs" />
                    <span>{subscriptionAction.label}</span>
                  </NavLink>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem asChild>
                <NavLink
                  to="/settings/account"
                  data-qa="account-menu-settings-link"
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <SettingsIcon className="icon-xs" />
                  <span>Settings</span>
                </NavLink>
              </DropdownMenuItem>
            </>
          ) : (
            <DropdownMenuItem asChild>
              <Link to="/login" className="flex items-center gap-2 cursor-pointer">
                <LogIn className="icon-xs" />
                <span>Log in</span>
              </Link>
            </DropdownMenuItem>
          )}

          <DropdownMenuSeparator className="bg-line-subtle" />

          <DropdownMenuSub>
            <DropdownMenuSubTrigger
              data-qa="account-menu-help-trigger"
              className="cursor-pointer"
            >
              <HelpCircle className="icon-xs" />
              <span>Help &amp; Support</span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-52 max-w-[calc(100vw-1rem)]">
              {context !== 'help' && (
                <DropdownMenuItem asChild>
                  <Link
                    to="/help"
                    data-qa="account-menu-help-link"
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <BookOpen className="icon-xs" />
                    <span>Help Center</span>
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem asChild>
                <Link
                  to="/support/new"
                  data-qa="account-menu-contact-support"
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <LifeBuoy className="icon-xs" />
                  <span>Contact Support</span>
                </Link>
              </DropdownMenuItem>
              {authed && (
                <DropdownMenuItem asChild>
                  <Link
                    to="/support/requests"
                    data-qa="account-menu-support-requests"
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <Inbox className="icon-xs" />
                    <span>My support requests</span>
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem asChild>
                <Link
                  to="/feedback"
                  data-qa="account-menu-send-feedback"
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <MessageSquare className="icon-xs" />
                  <span>Send Feedback</span>
                </Link>
              </DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>

          {authed && (
            <>
              <DropdownMenuSeparator className="bg-line-subtle" />
              <DropdownMenuItem
                onClick={logout}
                intent="danger"
                data-qa={signOutTestId}
                className="cursor-pointer"
              >
                <LogOut />
                <span>Sign out</span>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
