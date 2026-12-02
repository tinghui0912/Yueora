import HelpCenterHeader from './HelpCenterHeader';
import HelpCenterFooter from './HelpCenterFooter';

/**
 * HelpCenterShell — Dedicated outer shell for Help Center & Help Article routes.
 * Owns Help header, semantic <main> landmark, and focused support footer cleanly separate from Marketing PublicShell.
 */
export default function HelpCenterShell({ children = null, onContactSupport = undefined }) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface-canvas" data-qa="help-center-shell">
      <HelpCenterHeader />

      <main className="min-h-0 min-w-0 flex-1">
        {children}
      </main>

      <HelpCenterFooter onContactSupport={onContactSupport} />
    </div>
  );
}
