import { Link, useLocation } from 'react-router-dom';
import { Inbox, Plus } from 'lucide-react';
import { RepertoireGlyph, PracticeGlyph, MemoryGlyph } from '@/components/brand/MusicalGlyphs';
import { getActiveWorkspace } from '@/lib/navigation';

const navTabBase = 'flex flex-col items-center justify-center gap-1 min-h-12 py-1.5 type-mobile-nav font-medium transition-colors select-none min-w-0';

export default function MobileNav({ embedded = false }) {
  const { pathname } = useLocation();
  const activeWorkspace = getActiveWorkspace(pathname);

  return (
    <nav
      className={
        embedded
          ? 'grid grid-cols-5 items-center border-t border-line-subtle/50 bg-surface-panel/95'
          : 'fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-center border-t border-line-subtle/50 bg-surface-panel/95 backdrop-blur-lg md:hidden'
      }
      style={{ paddingBottom: embedded ? undefined : 'max(0.35rem, env(safe-area-inset-bottom))' }}
      aria-label="Mobile navigation"
      data-qa={embedded ? 'mobile-navigation-preview' : 'mobile-navigation'}
    >
      <Link
        to="/practice"
        data-qa="mobile-nav-slot"
        aria-current={activeWorkspace === 'practice' ? 'page' : undefined}
        className={`${navTabBase} ${activeWorkspace === 'practice' ? 'text-brand font-medium' : 'text-ink-secondary hover:text-ink-primary'}`}
      >
        <PracticeGlyph className="h-5 w-5" />
        <span className="max-w-full truncate px-0.5">Practice</span>
      </Link>

      <Link
        to="/library"
        data-qa="mobile-nav-slot"
        aria-current={activeWorkspace === 'repertoire' ? 'page' : undefined}
        className={`${navTabBase} ${activeWorkspace === 'repertoire' ? 'text-brand font-medium' : 'text-ink-secondary hover:text-ink-primary'}`}
      >
        <RepertoireGlyph className="h-5 w-5" />
        <span className="max-w-full truncate px-0.5">Repertoire</span>
      </Link>

      <Link
        to="/add-score"
        data-qa="mobile-nav-slot"
        className="flex flex-col items-center justify-center min-h-12 py-1 select-none min-w-0"
        aria-label="Add score"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-control bg-brand text-brand-foreground shadow hover:bg-brand/90 transition-transform">
          <Plus className="h-4 w-4" />
        </span>
      </Link>

      <Link
        to="/imports"
        data-qa="mobile-nav-slot"
        aria-current={activeWorkspace === 'imports' ? 'page' : undefined}
        className={`${navTabBase} ${activeWorkspace === 'imports' ? 'text-brand font-medium' : 'text-ink-secondary hover:text-ink-primary'}`}
      >
        <Inbox className="h-5 w-5" />
        <span className="max-w-full truncate px-0.5">Imports</span>
      </Link>

      <Link
        to="/performances"
        data-qa="mobile-nav-slot"
        aria-current={activeWorkspace === 'performances' ? 'page' : undefined}
        className={`${navTabBase} ${activeWorkspace === 'performances' ? 'text-brand font-medium' : 'text-ink-secondary hover:text-ink-primary'}`}
      >
        <MemoryGlyph className="h-5 w-5" />
        <span className="max-w-full truncate px-0.5">Takes</span>
      </Link>
    </nav>
  );
}
