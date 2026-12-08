import { useState } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { Search } from 'lucide-react';
import Sidebar from './Sidebar';
import MobileNav from './MobileNav';
import SearchPalette from './SearchPalette';
import NotificationsPopover from './NotificationsPopover';
import UserAccountMenu from './UserAccountMenu';
import ContactSupportDialog from '@/components/help/ContactSupportDialog';
import Logo from '@/components/brand/Logo';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { IconButton } from '@/components/ui/icon-button';

const SIDEBAR_COLLAPSED_STORAGE_KEY = 'yueora_sidebar_collapsed';

function readInitialSidebarCollapsed() {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export default function AppShell() {
  const { user, isAuthenticated, logout } = useAuth();
  const account = usePrototypeStore((s) => s.account);
  const subscription = usePrototypeStore((s) => s.subscription);
  const plans = usePrototypeStore((s) => s.plans);
  const [searchOpen, setSearchOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readInitialSidebarCollapsed);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, next ? 'true' : 'false');
      } catch {
        // storage unavailable
      }
      return next;
    });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-surface-canvas" data-qa="authenticated-shell">
      {/* Mobile-only header with Brand, Global Search, Notifications, and Account Menu (md:hidden) */}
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

        <div className="flex items-center gap-1.5 shrink-0">
          <IconButton
            icon={Search}
            size="md"
            tone="quiet"
            label="Search scores and commands"
            data-qa="mobile-search-trigger"
            onClick={() => setSearchOpen(true)}
          />

          <NotificationsPopover
            side="bottom"
            align="end"
            testId="mobile-notifications-link"
            badgeTestId="mobile-notification-badge"
          />

          <UserAccountMenu
            side="bottom"
            align="end"
            user={user}
            account={account}
            subscription={subscription}
            plans={plans}
            isAuthenticated={isAuthenticated}
            logout={logout}
            onContactSupport={() => setSupportOpen(true)}
            testId="mobile-account-trigger"
            signOutTestId="mobile-signout-button"
          />
        </div>
      </header>

      {/* Sidebar-first Desktop layout: collapsible sticky rail (256px expanded / 80px collapsed) + workspace */}
      <div className="flex min-h-0 flex-1 md:flex-row">
        <aside
          className={`hidden shrink-0 border-r border-line-subtle/50 bg-surface-panel transition-[width] duration-base md:sticky md:top-0 md:h-dvh md:block ${
            sidebarCollapsed ? 'w-20' : 'w-64'
          }`}
          aria-label="Application sidebar"
          data-qa="desktop-sidebar"
          data-collapsed={sidebarCollapsed ? 'true' : 'false'}
        >
          <Sidebar
            collapsed={sidebarCollapsed}
            onToggleCollapse={toggleSidebarCollapsed}
            onOpenSearch={() => setSearchOpen(true)}
            onContactSupport={() => setSupportOpen(true)}
          />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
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
