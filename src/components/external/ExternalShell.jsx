import ExternalHeader from './ExternalHeader';
import ExternalFooter from './ExternalFooter';

/**
 * ExternalShell — Surface B: task-oriented public surfaces.
 * Only for /s/:shareToken and /invite/:inviteToken.
 * Compact header + footer, no marketing navigation.
 * Flex column with sticky footer behavior (min-h-dvh).
 *
 * @param {{ sharedBy?: string, headerMode?: 'default' | 'invite', children?: import('react').ReactNode }} props
 */
export default function ExternalShell({ sharedBy = undefined, headerMode = 'default', children = null }) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface-canvas" data-qa="external-shell">
      <ExternalHeader sharedBy={sharedBy} headerMode={headerMode} />
      <main className="min-h-0 flex-1">
        {children}
      </main>
      <ExternalFooter />
    </div>
  );
}
