import { NavLink } from 'react-router-dom';
import Logo from '@/components/brand/Logo';
import { RepertoireGlyph, PracticeGlyph, MemoryGlyph } from '@/components/brand/MusicalGlyphs';
import { SidebarNavItem } from './SidebarNavItem';

/**
 * Sidebar — Desktop primary workspace navigation rail.
 * Scoped strictly to the three core musical workspaces: Practice, Repertoire, and Preserved Takes.
 */
export default function Sidebar() {
  return (
    <div className="flex h-full flex-col p-6 select-none" data-qa="desktop-sidebar">
      {/* Brand Header */}
      <div>
        <NavLink
          to="/practice"
          aria-label="Yueora Practice"
          className="inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
        >
          <Logo variant="full" size="sidebar" />
        </NavLink>
        <p data-qa="sidebar-descriptor" className="mt-1 type-detail text-ink-tertiary">
          Musical sanctuary
        </p>
      </div>

      {/* Primary Workspaces */}
      <nav className="mt-8 space-y-1" aria-label="Primary workspaces">
        <SidebarNavItem
          to="/practice"
          icon={PracticeGlyph}
          label="Practice"
        />
        <SidebarNavItem
          to="/library"
          icon={RepertoireGlyph}
          label="Repertoire"
        />
        <SidebarNavItem
          to="/performances"
          icon={MemoryGlyph}
          label="Preserved Takes"
        />
      </nav>

      <div className="flex-1 min-h-6" />

      <div className="border-t border-line-subtle/50 pt-4">
        <p className="type-metadata text-ink-tertiary">
          Quick search anytime with <span className="font-medium text-ink-secondary">⌘K</span>
        </p>
      </div>
    </div>
  );
}
