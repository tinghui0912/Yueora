import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Settings as SettingsIcon,
  CreditCard,
  BookOpen,
  MessageSquare,
  LogOut,
  LogIn,
} from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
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
} from '@/lib/commercialEntitlements';
import { getCurrentInternalLocation } from '@/lib/commercialNavigation';

/**
 * UserAccountMenu — Unified Avatar dropdown shared across Desktop Sidebar,
 * Mobile Header, PublicHeader, and HelpCenterHeader.
 * Hosts account identity, subscription/settings actions, Help Center & Contact Us links,
 * and session action scoped by shell.
 *
 * @param {{
 *   user?: { full_name?: string, email?: string } | null,
 *   account?: { displayName?: string, email?: string } | null,
 *   subscription?: Record<string, any> | null,
 *   plans?: Record<string, any> | null,
 *   subscriptionLoading?: boolean,
 *   isAuthenticated?: boolean,
 *   logout?: () => void,
 *   menuScope?: 'app' | 'help' | 'public' | 'settings',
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
  logout,
  menuScope = 'public',
  variant = 'avatar',
  collapsed = false,
  side = 'bottom',
  align = 'end',
  touchMobile = false,
  tooltipLabel = undefined,
  testId = 'account-menu-trigger',
  signOutTestId = 'signout-button',
}) {
  const location = useLocation();
  const returnTo = getCurrentInternalLocation(location);
  const storeSubscription = usePrototypeStore((s) => s.subscription);
  const storePlans = usePrototypeStore((s) => s.plans);

  const authed = typeof isAuthenticatedProp === 'boolean' ? isAuthenticatedProp : Boolean(user);
  const subscription = subscriptionProp !== undefined ? subscriptionProp : storeSubscription;
  const plans = plansProp !== undefined ? plansProp : storePlans;
  const normalizedSub = normalizeSubscription(subscription, plans, {
    isLoading: subscriptionLoading,
  });
  const subscriptionAction = getSubscriptionAction(normalizedSub, 'menu');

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
            <span className="block truncate type-detail text-ink-tertiary" data-qa="account-trigger-email">
              {authed ? email : 'Guest session'}
            </span>
          </span>
        </button>
      </DropdownMenuTrigger>
    ) : (
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-qa={testId}
          className={`flex shrink-0 items-center justify-center rounded-full bg-transparent transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
            touchMobile
              ? 'h-control-xl w-control-xl md:h-control-md md:w-control-md'
              : 'h-9 w-9 min-h-control-md min-w-control-md'
          }`}
          aria-label="Account menu"
        >
          <Avatar className={touchMobile ? 'h-9 w-9 md:h-control-md md:w-control-md' : 'h-9 w-9'}>
            <AvatarFallback className="bg-brand type-body-small font-semibold text-brand-foreground">
              {initials}
            </AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
    );

  return (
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
        </DropdownMenuLabel>

        <DropdownMenuSeparator className="bg-line-subtle" />

        {authed ? (
          menuScope !== 'help' && (
            <>
              {subscriptionAction.label && subscriptionAction.to && (
                <DropdownMenuItem asChild>
                  <NavLink
                    to={subscriptionAction.to}
                    state={subscriptionAction.to === '/plans' ? { returnTo } : undefined}
                    data-qa="account-menu-subscription-link"
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <CreditCard className="icon-xs" />
                    <span>{subscriptionAction.label}</span>
                  </NavLink>
                </DropdownMenuItem>
              )}
              {menuScope !== 'settings' && (
                <DropdownMenuItem asChild>
                  <NavLink
                    to="/settings/account"
                    state={{ returnTo }}
                    data-qa="account-menu-settings-link"
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <SettingsIcon className="icon-xs" />
                    <span>Settings</span>
                  </NavLink>
                </DropdownMenuItem>
              )}
            </>
          )
        ) : (
          <DropdownMenuItem asChild>
            <Link to="/login" className="flex items-center gap-2 cursor-pointer">
              <LogIn className="icon-xs" />
              <span>Log in</span>
            </Link>
          </DropdownMenuItem>
        )}

        {(menuScope === 'app' || menuScope === 'settings') && (
          <>
            <DropdownMenuItem asChild>
              <Link
                to="/help"
                target="_blank"
                rel="noopener noreferrer"
                data-qa="account-menu-help-link"
                className="flex items-center gap-2 cursor-pointer"
              >
                <BookOpen className="icon-xs" />
                <span>Help Center</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link
                to="/contact"
                target="_blank"
                rel="noopener noreferrer"
                data-qa="account-menu-contact-link"
                className="flex items-center gap-2 cursor-pointer"
              >
                <MessageSquare className="icon-xs" />
                <span>Contact Us</span>
              </Link>
            </DropdownMenuItem>
          </>
        )}

        {menuScope === 'public' && (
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

        {authed && (
          <DropdownMenuItem
            onClick={logout}
            data-qa={signOutTestId}
            className="cursor-pointer"
          >
            <LogOut className="icon-xs" />
            <span>Sign out</span>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
