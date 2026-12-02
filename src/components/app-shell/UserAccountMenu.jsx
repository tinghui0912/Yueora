import { NavLink } from 'react-router-dom';
import { User, Settings as SettingsIcon, HelpCircle, LogOut } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

/**
 * UserAccountMenu — Unified Avatar dropdown shared across Desktop Global Toolbar and Mobile Header.
 * Hosts account settings entry points, help shortcut, and sign-out action.
 * @param {{
 *   user?: { full_name?: string, email?: string } | null,
 *   account?: { displayName?: string, email?: string } | null,
 *   logout?: () => void,
 *   align?: 'center' | 'start' | 'end',
 *   touchMobile?: boolean,
 *   testId?: string,
 *   signOutTestId?: string,
 * }} props
 */
export default function UserAccountMenu({
  user = null,
  account = null,
  logout,
  align = 'end',
  touchMobile = false,
  testId = 'account-menu-trigger',
  signOutTestId = 'signout-button',
}) {
  const displayName = account?.displayName || user?.full_name || user?.email || 'You';
  const email = account?.email || user?.email || 'Account';
  const initials = displayName.slice(0, 1).toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-qa={testId}
          className={`flex items-center justify-center rounded-full border border-line-subtle bg-surface-panel hover:border-line-strong transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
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
      <DropdownMenuContent align={align} className="w-60">
        <DropdownMenuLabel className="font-normal">
          <p className="type-body-small font-semibold text-ink-primary truncate">{displayName}</p>
          <p className="type-metadata text-ink-tertiary truncate">{email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-line-subtle" />
        <DropdownMenuItem asChild>
          <NavLink to="/settings/account" className="flex items-center gap-2 cursor-pointer">
            <User className="icon-xs" />
            <span>Account</span>
          </NavLink>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <NavLink to="/settings" className="flex items-center gap-2 cursor-pointer">
            <SettingsIcon className="icon-xs" />
            <span>Settings</span>
          </NavLink>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <NavLink to="/help" data-qa="account-menu-help-link" className="flex items-center gap-2 cursor-pointer">
            <HelpCircle className="icon-xs" />
            <span>Help &amp; Support</span>
          </NavLink>
        </DropdownMenuItem>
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
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
