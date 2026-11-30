import { useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { downloadBlob } from '@/lib/media';
import SettingsSection from '@/components/patterns/SettingsSection';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { useAuth } from '@/lib/AuthContext';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';

export default function PrivacySettings() {
  const resetPrototype = usePrototypeStore((s) => s.resetPrototype);
  const { logout } = useAuth();
  const [analytics, setAnalytics] = useState(true);
  const [practiceShare, setPracticeShare] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleteState, setDeleteState] = useState('confirm'); // 'confirm' | 'processing' | 'scheduled'

  const exportData = () => {
    setExporting(true);
    setTimeout(() => {
      const state = usePrototypeStore.getState();
      const exportPayload = {
        exportedAt: new Date().toISOString(),
        version: '1.0',
        scores: state.scores,
        folders: state.folders,
        practiceActivities: state.practiceActivities,
        savedPerformances: state.savedPerformances,
      };
      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
      downloadBlob(blob, `yueora-data-${new Date().toISOString().slice(0, 10)}.json`);
      setExporting(false);
      setExported(true);
    }, 600);
  };

  const doDelete = () => {
    if (confirmText !== 'DELETE') return;
    setDeleteState('processing');
    setTimeout(() => {
      setDeleteState('scheduled');
      resetPrototype();
    }, 1500);
  };

  const signOutAfterDelete = () => {
    setDeleteOpen(false);
    logout?.('/');
  };

  return (
    <Surface asChild divided border={false} tone="canvas" radius="none">
      <div>
        <SettingsSection title="Data sharing" desc="Control how your data is used to improve Yueora.">
          <div className="max-w-sm space-y-5">
            <div className="flex items-center justify-between">
              <div><Label>Anonymous analytics</Label><p className="type-metadata text-ink-tertiary">Help improve Yueora with usage data — no personal content.</p></div>
              <Switch checked={analytics} onCheckedChange={setAnalytics} />
            </div>
            <div className="flex items-center justify-between">
              <div><Label>Share practice stats with collaborators</Label><p className="type-metadata text-ink-tertiary">Let editors see your tempo and progress.</p></div>
              <Switch checked={practiceShare} onCheckedChange={setPracticeShare} />
            </div>
          </div>
        </SettingsSection>

        <SettingsSection title="Your data" desc="Download a copy of your scores, folders, practice history, and saved performance metadata.">
          {exported ? (
            <p className="type-body-small text-brand">Export ready — we've saved a copy to your downloads.</p>
          ) : (
            <Button intent="secondary" onClick={exportData} disabled={exporting}>{exporting ? 'Preparing export…' : 'Export my data'}</Button>
          )}
        </SettingsSection>

        <SettingsSection title="Delete account" desc="Permanently delete your account, scores, and practice history.">
          <p className="type-body-small text-ink-secondary">This can't be undone. If you just want a break, you can sign out instead.</p>
          <Button intent="danger" size="md" className="mt-3" onClick={() => setDeleteOpen(true)}>Delete account</Button>
        </SettingsSection>

        <Dialog open={deleteOpen} onOpenChange={(o) => { if (!o && deleteState !== 'scheduled') setDeleteOpen(false); }}>
          <DialogContent className="max-w-sm">
            {deleteState === 'scheduled' ? (
              <div className="py-4 text-center">
                <Notice tone="circle" className="mx-auto mb-3 h-12 w-12">
                  <CheckCircle2 className="h-6 w-6 text-brand" />
                </Notice>
                <p className="type-body-small font-medium text-ink-primary">Account scheduled for deletion</p>
                <p className="mt-1 type-metadata text-ink-tertiary">Your account will be removed shortly. We're sorry to see you go.</p>
                <Button onClick={signOutAfterDelete} className="mt-5 w-full">Sign out</Button>
              </div>
            ) : (
              <>
                <DialogHeader><DialogTitle>Delete account?</DialogTitle></DialogHeader>
                <p className="type-body-small text-ink-secondary">This permanently deletes your scores, practice history, and account. To confirm, type <strong>DELETE</strong> below.</p>
                <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="DELETE" className="mt-3" disabled={deleteState === 'processing'} />
                <DialogFooter>
                  <Button intent="secondary" onClick={() => setDeleteOpen(false)} disabled={deleteState === 'processing'}>Cancel</Button>
                  <Button intent="danger" onClick={doDelete} disabled={confirmText !== 'DELETE' || deleteState === 'processing'}>
                    {deleteState === 'processing' ? <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Processing…</> : 'Delete account'}
                  </Button>
                </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Surface>
  );
}
