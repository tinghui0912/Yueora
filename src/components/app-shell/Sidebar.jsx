import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Crown, Inbox, PanelLeftClose, PanelLeftOpen, Plus, Search } from 'lucide-react';
import BrandHomeLink from '@/components/brand/BrandHomeLink';
import Logo from '@/components/brand/Logo';
import { RepertoireGlyph, PracticeGlyph, MemoryGlyph } from '@/components/brand/MusicalGlyphs';
import { getActiveWorkspace } from '@/lib/navigation';
import { getSidebarSubscriptionSummary } from '@/lib/commercialEntitlements';
import { getCurrentInternalLocation } from '@/lib/commercialNavigation';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Badge } from '@/components/ui/badge';
import { Surface, StretchedSurfaceLink } from '@/components/patterns/Surface';
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';
import { SidebarNavItem } from './SidebarNavItem';
import SearchTrigger from './SearchTrigger';
import UserAccountMenu from './UserAccountMenu';
import NotificationsPopover from './NotificationsPopover';

/**
 * Sidebar — Desktop Sidebar-first Application Shell rail.
 * Organized into 4 areas:
 * A. Brand & Collapse Toggle
 * B. Global Actions (Global Search + Add score)
 * C. Primary Workspaces (Practice, Repertoire, Imports, Preserved Takes)
 * D. Account & Global Utilities (Subscription state + Account Menu + Notifications)
 */
export default function Sidebar({
  collapsed = false,
  onToggleCollapse = undefined,
  onOpenSearch = undefined,
  subscriptionLoading = false,
}) {
  const location = useLocation();
  const { pathname } = location;
  const activeWorkspace = getActiveWorkspace(pathname);
  const returnTo = getCurrentInternalLocation(location);
  const [brandExpandVisible, setBrandExpandVisible] = useState(false);

  useEffect(() => {
    setBrandExpandVisible(false);
  }, [collapsed]);
  const { user, isAuthenticated, logout } = useAuth();
  const account = usePrototypeStore((s) => s.account);
  const subscription = usePrototypeStore((s) => s.subscription);
  const plans = usePrototypeStore((s) => s.plans);

  const subSummary = getSidebarSubscriptionSummary(subscription, plans, {
    isLoading: subscriptionLoading,
  });

  return (
    <TooltipProvider delayDuration={150}>
      <div
        className={`flex h-full flex-col select-none ${collapsed ? 'px-2.5 py-5' : 'p-5'}`}
        data-qa="desktop-sidebar-content"
        data-collapsed={collapsed ? 'true' : 'false'}
      >
        {/* A. Brand Area */}
        <div className="shrink-0">
          {collapsed ? (
            <div className="flex flex-col items-center">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => {
                      setBrandExpandVisible(false);
                      onToggleCollapse?.();
                    }}
                    onMouseEnter={() => setBrandExpandVisible(true)}
                    onMouseLeave={() => setBrandExpandVisible(false)}
                    onFocus={() => setBrandExpandVisible(true)}
                    onBlur={() => setBrandExpandVisible(false)}
                    aria-label="Expand sidebar"
                    data-qa="sidebar-collapse-toggle"
                    className="flex h-control-md w-control-md items-center justify-center rounded-control text-ink-primary transition-colors hover:bg-neutral-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    {brandExpandVisible ? (
                      <span
                        data-qa="sidebar-expand-icon"
                        aria-hidden="true"
                        className="inline-flex items-center justify-center"
                      >
                        <PanelLeftOpen className="icon-sm" />
                      </span>
                    ) : (
                      <span
                        data-qa="sidebar-brand-mark"
                        className="inline-flex items-center justify-center"
                      >
                        <Logo variant="mark" size="sm" />
                      </span>
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">Expand sidebar</TooltipContent>
              </Tooltip>
            </div>
          ) : (
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <BrandHomeLink
                  variant="full"
                  size="sidebar"
                  aria-label="Yueora Practice"
                  data-qa="sidebar-brand-link"
                />
                <p data-qa="sidebar-descriptor" className="mt-1 type-detail text-ink-tertiary">
                  Musical sanctuary
                </p>
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <IconButton
                    icon={PanelLeftClose}
                    size="sm"
                    tone="quiet"
                    label="Collapse sidebar"
                    data-qa="sidebar-collapse-toggle"
                    onClick={onToggleCollapse}
                  />
                </TooltipTrigger>
                <TooltipContent side="right">Collapse sidebar</TooltipContent>
              </Tooltip>
            </div>
          )}
        </div>

        {/* B. Global Actions */}
        <div className={`shrink-0 mt-5 ${collapsed ? 'flex flex-col items-center gap-2' : 'space-y-2.5'}`}>
          {collapsed ? (
            <>
              <Tooltip>
                <TooltipTrigger asChild>
                  <IconButton
                    icon={Search}
                    size="md"
                    tone="outline"
                    label="Search scores, composers (⌘K)"
                    data-qa="desktop-search-trigger"
                    onClick={onOpenSearch}
                  />
                </TooltipTrigger>
                <TooltipContent side="right">Search scores, composers (⌘K)</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <IconButton tone="primary" size="md" label="Add score" asChild>
                    <Link to="/add-score" data-qa="desktop-add-score">
                      <Plus aria-hidden="true" />
                    </Link>
                  </IconButton>
                </TooltipTrigger>
                <TooltipContent side="right">Add score</TooltipContent>
              </Tooltip>
            </>
          ) : (
            <>
              <SearchTrigger
                label="Search scores…"
                shortcut="⌘K"
                onClick={onOpenSearch}
                data-qa="desktop-search-trigger"
                className="w-full sm:w-full xl:w-full 2xl:w-full"
              />

              <Button intent="primary" size="md" asChild className="w-full">
                <Link to="/add-score" data-qa="desktop-add-score">
                  <Plus className="icon-sm" aria-hidden="true" />
                  <span>Add score</span>
                </Link>
              </Button>
            </>
          )}
        </div>

        {/* C. Primary Navigation */}
        <nav
          className="mt-6 min-h-0 flex-1 overflow-y-auto space-y-1"
          aria-label="Primary workspaces"
        >
          <SidebarNavItem
            to="/practice"
            icon={PracticeGlyph}
            label="Practice"
            collapsed={collapsed}
            isActive={activeWorkspace === 'practice'}
          />
          <SidebarNavItem
            to="/library"
            icon={RepertoireGlyph}
            label="Repertoire"
            collapsed={collapsed}
            isActive={activeWorkspace === 'repertoire'}
          />
          <SidebarNavItem
            to="/imports"
            icon={Inbox}
            label="Imports"
            collapsed={collapsed}
            isActive={activeWorkspace === 'imports'}
          />
          <SidebarNavItem
            to="/performances"
            icon={MemoryGlyph}
            label="Preserved Takes"
            collapsed={collapsed}
            isActive={activeWorkspace === 'performances'}
          />
        </nav>

        {/* D. Account & Global Utilities */}
        <div className="shrink-0 border-t border-line-subtle/50 pt-4">
          {collapsed ? (
            <div className="flex flex-col items-center gap-2">
              <NotificationsPopover
                side="right"
                align="end"
                tooltipLabel="Notifications"
                testId="desktop-notifications-trigger"
                badgeTestId="desktop-notification-badge"
              />
              <UserAccountMenu
                collapsed
                side="right"
                align="end"
                tooltipLabel="Account menu"
                user={user}
                account={account}
                subscription={subscription}
                plans={plans}
                subscriptionLoading={subscriptionLoading}
                isAuthenticated={isAuthenticated}
                logout={logout}
                menuScope="app"
                testId="desktop-account-trigger"
                signOutTestId="desktop-signout-button"
              />
            </div>
          ) : (
            <>
              <Surface
                tone="panel"
                elevation="raised"
                interactive={Boolean(subSummary.actionTo)}
                padding="sm"
                radius="container"
                border="subtle"
                className="relative"
                data-qa="sidebar-subscription-area"
                data-subscription-state={subSummary.state}
              >
                {subSummary.actionTo && (
                  <StretchedSurfaceLink
                    to={subSummary.actionTo}
                    state={subSummary.actionTo === '/plans' ? { returnTo } : undefined}
                    data-qa="sidebar-subscription-action"
                    aria-label={`${subSummary.promptTitle} — ${subSummary.promptSubtitle}`}
                  />
                )}
                <div className="relative z-10 pointer-events-none flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="type-body-small font-semibold text-ink-primary truncate"
                        data-qa="sidebar-subscription-plan"
                      >
                        {subSummary.promptTitle}
                      </span>
                      {subSummary.badgeLabel && (
                        <Badge variant="outline" shape="pill">
                          {subSummary.badgeLabel}
                        </Badge>
                      )}
                    </div>
                    {subSummary.promptSubtitle && (
                      <p
                        className="mt-0.5 type-metadata text-ink-secondary truncate"
                        data-qa="sidebar-subscription-subtitle"
                      >
                        {subSummary.promptSubtitle}
                      </p>
                    )}
                  </div>
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand"
                  >
                    <Crown className="icon-sm" />
                  </span>
                </div>
              </Surface>

              <div className="mt-3 flex items-center justify-between gap-2">
                <UserAccountMenu
                  variant="sidebar"
                  side="top"
                  align="start"
                  user={user}
                  account={account}
                  subscription={subscription}
                  plans={plans}
                  subscriptionLoading={subscriptionLoading}
                  isAuthenticated={isAuthenticated}
                  logout={logout}
                  menuScope="app"
                  testId="desktop-account-trigger"
                  signOutTestId="desktop-signout-button"
                />
                <NotificationsPopover
                  side="right"
                  align="end"
                  testId="desktop-notifications-trigger"
                  badgeTestId="desktop-notification-badge"
                />
              </div>
            </>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
