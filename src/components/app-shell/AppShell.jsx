import { useState } from 'react';
import { Outlet, NavLink, Link } from 'react-router-dom';
import { Search, HelpCircle, Plus } from 'lucide-react';
import Sidebar from './Sidebar';
import MobileNav from './MobileNav';
import SearchTrigger from './SearchTrigger';
import SearchPalette from './SearchPalette';
import NotificationsPopover from './NotificationsPopover';
import UserAccountMenu from './UserAccountMenu';
import Logo from '@/components/brand/Logo';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { IconButton } from '@/components/ui/icon-button';
import { Button } from '@/components/ui/button';

export default function AppShell() {
  const { user, logout } = useAuth();
  const account = usePrototypeStore((s) => s.account);
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col bg-surface-canvas" data-qa="authenticated-shell">
      {/* Mobile-only header with Global Search, Notifications, and Account Menu (md:hidden) */}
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

        <div className="flex items-center gap-1.5">
          <IconButton
            icon={Search}
            size="md"
            tone="quiet"
            label="Search scores and commands"
            data-qa="mobile-search-trigger"
            onClick={() => setSearchOpen(true)}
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

            <div className="flex items-center gap-2">
              <Button intent="secondary" size="sm" asChild>
                <Link to="/add-score" data-qa="desktop-add-score">
                  <Plus className="icon-xs text-brand" />
                  <span>Add score</span>
                </Link>
              </Button>

              <Button intent="quiet" size="sm" asChild>
                <Link to="/help" aria-label="Help and Guides" data-qa="desktop-help-link">
                  <HelpCircle className="icon-sm text-ink-secondary" />
                  <span className="hidden lg:inline">Help</span>
                </Link>
              </Button>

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
    </div>
  );
}
