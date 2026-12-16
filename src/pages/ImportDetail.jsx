import { useRef, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Upload,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Pencil,
  ArrowRight,
  Trash2,
  XCircle,
} from 'lucide-react';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { SOURCE_FILE_RULES, formatFileSize, validateSelectedFiles } from '@/lib/scoreFiles';
import { saveSourceAsset } from '@/lib/sourceAssetStore';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import AppPage from '@/components/patterns/AppPage';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { InteractiveRow } from '@/components/patterns/InteractiveRow';
import ImportStatusBadge from '@/components/imports/ImportStatusBadge';
import { Progress } from '@/components/ui/progress';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import FileThumbnail from '@/components/visuals/FileThumbnail';

export default function ImportDetail() {
  const { importId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const imp = usePrototypeStore((s) => s.imports.find((i) => i.id === importId));
  const issueCount = usePrototypeStore((s) => s.getUnresolvedIssueCount(importId));
  const retryImport = usePrototypeStore((s) => s.retryImport);
  const replaceImportSource = usePrototypeStore((s) => s.replaceImportSource);
  const cancelImport = usePrototypeStore((s) => s.cancelImport);
  const removeImport = usePrototypeStore((s) => s.removeImport);

  const [removeOpen, setRemoveOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [replaceTarget, setReplaceTarget] = useState(null); // { scope: 'page' | 'all', pageNumber?: number }
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [replaceError, setReplaceError] = useState('');
  const replaceFileInputRef = useRef(null);

  if (!imp) {
    return (
      <AppPage size="form">
        <div className="py-16 text-center">
          <h1 className="type-section-title text-ink-primary">Import not found</h1>
          <p className="mt-2 type-body-small text-ink-secondary">The requested import session could not be located.</p>
          <Link to="/imports" className="mt-4 inline-block type-body-small text-brand hover:underline">Back to imports</Link>
        </div>
      </AppPage>
    );
  }

  const pageCount = Math.max(1, imp.pages || 1);
  const sourceFiles = Array.isArray(imp.sourceFiles) && imp.sourceFiles.length === pageCount
    ? imp.sourceFiles
    : Array.from({ length: pageCount }, (_, idx) => ({
        id: `${imp.id}-page-${idx + 1}`,
        name: `Page ${idx + 1} (${imp.source})`,
        size: null,
      }));

  const openReplaceDialog = (scope, pageNumber = null) => {
    setReplaceTarget({ scope, pageNumber });
    setSelectedFiles([]);
    setReplaceError('');
  };

  const closeReplaceDialog = () => {
    setReplaceTarget(null);
    setSelectedFiles([]);
    setReplaceError('');
  };

  const handleReplaceFilePick = (e) => {
    const raw = e.target.files;
    if (!raw || raw.length === 0) return;
    const isAll = replaceTarget?.scope === 'all';
    const isImageSource = imp.source === 'Upload images' || imp.source === 'Take photos';
    const mode = isImageSource ? 'images' : 'pdf';
    const { accepted, errors } = validateSelectedFiles(raw, mode, []);
    // Also permit images when replacing an individual page of a PDF import
    if (accepted.length === 0 && mode === 'pdf' && !isAll) {
      const imgCheck = validateSelectedFiles(raw, 'images', []);
      if (imgCheck.accepted.length > 0) {
        setSelectedFiles([imgCheck.accepted[0]]);
        setReplaceError(imgCheck.errors.join(' '));
        e.target.value = '';
        return;
      }
    }
    setReplaceError(errors.join(' '));
    if (accepted.length > 0) {
      setSelectedFiles(isAll ? accepted : [accepted[0]]);
    }
    e.target.value = '';
  };

  const handleRetry = () => {
    retryImport(imp.id);
    toast({ title: 'Import restarted', description: `${imp.title} is processing again in the background.` });
  };

  const handleConfirmReplace = async () => {
    if (!replaceTarget || selectedFiles.length === 0) return;
    if (replaceTarget.scope === 'page') {
      const f = selectedFiles[0];
      const assetId = f.id || `asset-${Date.now()}-p${replaceTarget.pageNumber}`;
      if (f.file) {
        await saveSourceAsset(assetId, f.file);
      }
      replaceImportSource(imp.id, {
        scope: 'page',
        pageNumber: replaceTarget.pageNumber,
        assetId: f.file ? assetId : null,
        fileName: f.name,
        fileSize: f.size,
        fileType: f.type || f.file?.type || '',
      });
      toast({
        title: `Page ${replaceTarget.pageNumber} replaced`,
        description: `Processing restarted locally using ${f.name}.`,
      });
    } else {
      const persistedFiles = await Promise.all(
        selectedFiles.map(async (f, idx) => {
          const assetId = f.id || `asset-${Date.now()}-${idx}`;
          if (f.file) {
            await saveSourceAsset(assetId, f.file);
          }
          return {
            id: f.id,
            assetId: f.file ? assetId : null,
            name: f.name,
            size: f.size,
            type: f.type || f.file?.type || '',
            mimeType: f.file?.type || f.type || '',
          };
        })
      );
      replaceImportSource(imp.id, {
        scope: 'all',
        files: persistedFiles,
        pages: persistedFiles.length,
        source: imp.source,
      });
      toast({
        title: 'Source replaced',
        description: `Processing restarted locally with ${selectedFiles.length} ${selectedFiles.length === 1 ? 'file' : 'files'}.`,
      });
    }
    closeReplaceDialog();
  };

  const handleCancelImport = () => {
    cancelImport(imp.id);
    setCancelOpen(false);
    navigate('/imports');
    toast({ title: 'Import cancelled', description: `${imp.title} was stopped and removed from active processing.` });
  };

  const handleRemove = () => {
    removeImport(imp.id);
    setRemoveOpen(false);
    navigate('/imports');
    toast({ title: 'Import removed', description: 'This record was removed from history. Scores in your Repertoire remain untouched.' });
  };

  const isReplacingAll = replaceTarget?.scope === 'all';
  const acceptAttr = isReplacingAll
    ? (imp.source === 'Upload images' || imp.source === 'Take photos' ? SOURCE_FILE_RULES.images.accept : SOURCE_FILE_RULES.pdf.accept)
    : `${SOURCE_FILE_RULES.pdf.accept},${SOURCE_FILE_RULES.images.accept}`;

  return (
    <AppPage size="form">
      <Link to="/imports" className="inline-flex items-center gap-1.5 type-body-small text-ink-secondary hover:text-ink-primary">
        <ArrowLeft className="icon-sm" /> Imports
      </Link>

      <div className="mt-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="type-page-title text-ink-primary truncate">{imp.title}</h1>
          <p className="mt-1 type-caption text-ink-secondary">
            Started {imp.started} · {imp.source} · {pageCount} {pageCount === 1 ? 'page' : 'pages'}
          </p>
        </div>
        <ImportStatusBadge status={imp.status} shrink />
      </div>

      {/* Progress / Status Box */}
      <Surface className="mt-6" padding="md">
        {imp.status === 'processing' && (
          <>
            <div className="mb-1 flex justify-between type-body-small">
              <span className="text-ink-secondary">Processing locally…</span>
              <span>{imp.progress}%</span>
            </div>
            <Progress value={imp.progress} />
            <p className="mt-3 type-body-small text-ink-secondary">
              You can leave this page while processing continues across Yueora. We&apos;ll notify you when it needs review or finishes.
            </p>
          </>
        )}
        {imp.status === 'needs_review' && (
          <div className="flex items-center gap-3">
            <AlertTriangle className="icon-md text-brand shrink-0" />
            <p className="type-body-small text-ink-secondary">
              {issueCount > 0
                ? `${issueCount} ${issueCount === 1 ? 'spot needs' : 'spots need'} your review before saving to your Repertoire.`
                : 'All flagged spots have been reviewed. Complete the review to finish saving to your Repertoire.'}
            </p>
          </div>
        )}
        {imp.status === 'failed' && (
          <div className="flex items-center gap-3">
            <AlertTriangle className="icon-md text-danger shrink-0" />
            <p className="type-body-small text-ink-primary">{imp.failure}</p>
          </div>
        )}
        {imp.status === 'completed' && (
          <div className="flex items-center gap-3">
            <CheckCircle2 className="icon-md text-brand shrink-0" />
            <p className="type-body-small text-ink-secondary">Import complete. Your score is ready in your Repertoire.</p>
          </div>
        )}
      </Surface>

      {/* Source files */}
      <div className="mt-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="type-caption text-ink-tertiary">Source files</h2>
          {imp.status !== 'completed' && (
            <Button intent="quiet" size="xs" onClick={() => openReplaceDialog('all')}>
              <Upload className="icon-xs" /> Replace entire source
            </Button>
          )}
        </div>
        <div className="mt-2 space-y-2">
          {sourceFiles.map((file, i) => (
            <Surface key={file.id || i} padding="sm" className="flex items-center gap-3 p-3">
              <FileThumbnail seed={importId + '-page-' + (i + 1)} className="h-14 w-12" />
              <div className="min-w-0 flex-1">
                <p className="truncate type-body-small text-ink-primary">{file.name}</p>
                <p className="type-metadata text-ink-tertiary">
                  Page {i + 1} of {pageCount}
                  {file.size ? ` · ${formatFileSize(file.size)}` : ''}
                </p>
              </div>
              {imp.status !== 'completed' && (
                <IconButton
                  icon={RefreshCw}
                  label={`Replace page ${i + 1}`}
                  tone="quiet"
                  size="sm"
                  onClick={() => openReplaceDialog('page', i + 1)}
                />
              )}
            </Surface>
          ))}
        </div>
      </div>

      {/* Resulting score link row for completed imports */}
      {imp.status === 'completed' && imp.scoreId && (
        <Surface className="mt-6" padding="md">
          <p className="type-caption text-ink-tertiary">Resulting score</p>
          <InteractiveRow asChild>
            <Link to={`/score/${imp.scoreId}`} className="mt-2 flex items-center justify-between p-2">
              <span className="type-body-small font-medium text-ink-primary">{imp.title}</span>
              <span className="flex items-center gap-1 type-body-small text-brand">
                In Repertoire <ArrowRight className="icon-sm" />
              </span>
            </Link>
          </InteractiveRow>
        </Surface>
      )}

      {/* Simplified Single-Primary-Action Bar per State */}
      <div className="mt-6 flex flex-wrap gap-2">
        {imp.status === 'processing' && (
          <Button intent="secondary" size="md" onClick={() => setCancelOpen(true)}>
            <XCircle className="icon-sm" /> Cancel import
          </Button>
        )}

        {imp.status === 'needs_review' && (
          <Button asChild intent="primary" size="md">
            <Link to={`/review/${imp.id}`}>
              <Pencil className="icon-sm" /> Review recognition
            </Link>
          </Button>
        )}

        {imp.status === 'failed' && (
          <Button onClick={handleRetry} intent="primary" size="md">
            <RefreshCw className="icon-sm" /> Try again
          </Button>
        )}

        {imp.status === 'completed' && imp.scoreId && (
          <Button asChild intent="primary" size="md">
            <Link to={`/score/${imp.scoreId}`}>
              Open score
            </Link>
          </Button>
        )}

        {imp.status !== 'processing' && (
          <Button onClick={() => setRemoveOpen(true)} intent="secondary" size="md">
            <Trash2 className="icon-sm" /> Remove from import history
          </Button>
        )}
      </div>

      {/* Real file selection dialog for page or whole-source replacement */}
      <Dialog open={!!replaceTarget} onOpenChange={(open) => !open && closeReplaceDialog()}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {isReplacingAll
                ? 'Replace entire source'
                : `Replace page ${replaceTarget?.pageNumber}`}
            </DialogTitle>
          </DialogHeader>
          <p className="type-body-small text-ink-secondary">
            {isReplacingAll
              ? 'Select replacement file(s) from your device. This replaces all current source pages and restarts processing.'
              : `Select a replacement file for page ${replaceTarget?.pageNumber} only. All other pages stay intact while processing restarts.`}
          </p>

          <input
            ref={replaceFileInputRef}
            type="file"
            accept={acceptAttr}
            multiple={isReplacingAll}
            onChange={handleReplaceFilePick}
            className="hidden"
            aria-label="Choose replacement file"
            data-qa="replace-source-file-input"
          />

          {replaceError && (
            <Notice tone="danger" padding="sm" className="type-metadata">
              {replaceError}
            </Notice>
          )}

          <Notice tone="dashed" padding="lg" className="text-center space-y-2">
            <Upload className="mx-auto icon-lg text-ink-secondary" />
            {selectedFiles.length === 0 ? (
              <p className="type-body-small text-ink-secondary">
                No replacement file selected yet.
              </p>
            ) : (
              <div className="space-y-1">
                {selectedFiles.map((f) => (
                  <p key={f.id} className="truncate type-body-small font-medium text-ink-primary">
                    {f.name} ({formatFileSize(f.size)})
                  </p>
                ))}
              </div>
            )}
            <Button intent="secondary" size="sm" onClick={() => replaceFileInputRef.current?.click()}>
              {selectedFiles.length > 0 ? 'Choose different file' : 'Choose file from device'}
            </Button>
          </Notice>

          <DialogFooter>
            <Button intent="secondary" size="sm" onClick={closeReplaceDialog}>
              Cancel
            </Button>
            <Button
              intent="primary"
              size="sm"
              disabled={selectedFiles.length === 0}
              onClick={handleConfirmReplace}
            >
              Replace and restart
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel active import confirmation */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Cancel active import?</DialogTitle>
          </DialogHeader>
          <p className="type-body-small text-ink-secondary">
            This stops background processing for {imp.title} and discards this import session. Existing scores in your Repertoire will not be affected.
          </p>
          <DialogFooter>
            <Button intent="secondary" size="sm" onClick={() => setCancelOpen(false)}>Keep running</Button>
            <Button intent="danger" size="sm" onClick={handleCancelImport}>Cancel import</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove history record confirmation */}
      <Dialog open={removeOpen} onOpenChange={setRemoveOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Remove from import history?</DialogTitle>
          </DialogHeader>
          <p className="type-body-small text-ink-secondary">
            This removes the import record only. The score in your Repertoire will not be deleted.
          </p>
          <DialogFooter>
            <Button intent="secondary" size="sm" onClick={() => setRemoveOpen(false)}>Cancel</Button>
            <Button intent="danger" size="sm" onClick={handleRemove}>Remove</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppPage>
  );
}
