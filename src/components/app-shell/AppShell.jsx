import { useState } from 'react';
import { Outlet, NavLink, Link } from 'react-router-dom';
import { Search, HelpCircle, Plus, LifeBuoy, ChevronDown } from 'lucide-react';
import Sidebar from './Sidebar';
import MobileNav from './MobileNav';
import SearchTrigger from './SearchTrigger';
import SearchPalette from './SearchPalette';
import NotificationsPopover from './NotificationsPopover';
import UserAccountMenu from './UserAccountMenu';
import ContactSupportDialog from '@/components/help/ContactSupportDialog';
import Logo from '@/components/brand/Logo';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { IconButton } from '@/components/ui/icon-button';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';

function GlobalHelpMenu({ compact = false, triggerTestId, onContactSupport }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {compact ? (
          <IconButton
            icon={HelpCircle}
            size="md"
            tone="quiet"
            label="Help & Support"
            data-qa={triggerTestId}
          />
        ) : (
          <Button
            intent="quiet"
            size="sm"
            aria-label="Help & Support"
            data-qa={triggerTestId}
          >
            <HelpCircle className="icon-sm text-ink-secondary" />
            <span className="hidden lg:inline">Help &amp; Support</span>
            <ChevronDown className="icon-xs text-ink-tertiary hidden lg:inline" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem asChild>
          <Link
            to="/help"
            data-qa="global-help-support-link"
            className="flex items-center gap-2 cursor-pointer"
          >
            <HelpCircle className="icon-xs" />
            <span>Help &amp; Support</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={onContactSupport}
          data-qa="global-contact-support-item"
          className="flex items-center gap-2 cursor-pointer"
        >
          <LifeBuoy className="icon-xs" />
          <span>Contact Support</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const account = usePrototypeStore((s) => s.account);
  const [searchOpen, setSearchOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col bg-surface-canvas" data-qa="authenticated-shell">
      {/* Mobile-only header with Global Search, Help, Notifications, and Account Menu (md:hidden) */}
      <header
        className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line-subtle/50 bg-surface-panel/95 backdrop-blur-sm px-4 md:hidden"
        data-qa="mobile-header"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <NavLink to="/practice" aria-label="Yueora home" className="shrink-0">
            <Logo variant="mark" size="sm" />
          </NavLink>
          <span className="truncate type-detail text-ink-tertiary">
            Yueora Sanctuary
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <IconButton
            icon={Search}
            size="md"
            tone="quiet"
            label="Search scores and commands"
            data-qa="mobile-search-trigger"
            onClick={() => setSearchOpen(true)}
          />

          <GlobalHelpMenu
            compact
            triggerTestId="mobile-help-menu-trigger"
            onContactSupport={() => setSupportOpen(true)}
          />

          <NotificationsPopover
            testId="mobile-notifications-link"
            badgeTestId="mobile-notification-badge"
          />

          <UserAccountMenu
            user={user}
            account={account}
            logout={logout}
            testId="mobile-account-trigger"
            signOutTestId="mobile-signout-button"
          />
        </div>
      </header>

      {/* Main layout: 256px (w-64) sidebar + Global Toolbar & main workspace */}
      <div className="flex min-h-0 flex-1 md:flex-row">
        <aside
          className="hidden w-64 shrink-0 border-r border-line-subtle/50 bg-surface-panel md:sticky md:top-0 md:h-dvh md:block"
          aria-label="Application sidebar"
          data-qa="desktop-sidebar"
        >
          <Sidebar />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Desktop Global Toolbar */}
          <header
            className="hidden sticky top-0 z-20 h-14 shrink-0 items-center justify-between gap-4 border-b border-line-subtle/50 bg-surface-panel/95 backdrop-blur-sm px-6 md:flex md:px-10"
            data-qa="desktop-toolbar"
          >
            <SearchTrigger
              label="Search scores, takes…"
              shortcut="⌘K"
              onClick={() => setSearchOpen(true)}
              className="w-64 lg:w-72"
            />

            <div className="flex items-center gap-2 shrink-0">
              <Button intent="secondary" size="sm" asChild>
                <Link to="/add-score" data-qa="desktop-add-score">
                  <Plus className="icon-xs text-brand" />
                  <span>Add score</span>
                </Link>
              </Button>

              <GlobalHelpMenu
                triggerTestId="desktop-help-menu-trigger"
                onContactSupport={() => setSupportOpen(true)}
              />

              <NotificationsPopover
                testId="desktop-notifications-trigger"
                badgeTestId="desktop-notification-badge"
              />

              <UserAccountMenu
                user={user}
                account={account}
                logout={logout}
                testId="desktop-account-trigger"
                signOutTestId="desktop-signout-button"
              />
            </div>
          </header>

          <main
            id="main-content"
            className="flex-1 min-w-0 overflow-y-auto pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0"
          >
            <Outlet />
          </main>
        </div>
      </div>

      <MobileNav />
      <SearchPalette open={searchOpen} onOpenChange={setSearchOpen} />
      <ContactSupportDialog open={supportOpen} onOpenChange={setSupportOpen} />
    </div>
  );
}
