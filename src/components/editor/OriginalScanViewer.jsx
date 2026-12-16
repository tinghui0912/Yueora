import React, { useEffect, useState, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  AlertCircle,
  ExternalLink,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { resolveSourceAssetUrl } from '@/lib/sourceAssetStore';
import { formatFileSize } from '@/lib/scoreFiles';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';

/**
 * OriginalScanViewer — Displays actual user-imported PDF or image files (png/jpg/camera)
 * with aspect-ratio-preserving image rendering, PDF page targeting, independent scroll/zoom,
 * active issue callouts, and explicit load-error / reload handling.
 * Never falls back to fabricated or mock scan graphics.
 *
 * @param {Record<string, any>} props
 */
export default function OriginalScanViewer({
  entries = [],
  page = 1,
  onPageChange,
  activeIssue = null,
}) {
  const [reloadTick, setReloadTick] = useState(0);
  const [viewerZoom, setViewerZoom] = useState(1);
  const [assetState, setAssetState] = useState({
    status: 'loading', // 'loading' | 'ready' | 'error'
    url: null,
    errorMsg: '',
  });

  const isMultiEntry = entries.length > 1;
  const activeEntry = isMultiEntry
    ? entries[Math.min(entries.length - 1, Math.max(0, page - 1))]
    : entries[0] || null;

  const isSinglePdf = entries.length === 1 && activeEntry?.kind === 'pdf';
  const totalPages = isMultiEntry ? entries.length : 1;

  const loadAsset = useCallback(async () => {
    if (!activeEntry) {
      setAssetState({
        status: 'error',
        url: null,
        errorMsg: 'Original file reference is missing for this score.',
      });
      return;
    }

    if (activeEntry.url) {
      setAssetState({ status: 'ready', url: activeEntry.url, errorMsg: '' });
      return;
    }

    if (activeEntry.assetId) {
      setAssetState({ status: 'loading', url: null, errorMsg: '' });
      const resolved = await resolveSourceAssetUrl(activeEntry.assetId);
      if (resolved?.url) {
        setAssetState({ status: 'ready', url: resolved.url, errorMsg: '' });
      } else {
        setAssetState({
          status: 'error',
          url: null,
          errorMsg: 'Original file could not be loaded from local storage. Re-upload or replace the source file in Imports if browser data was cleared.',
        });
      }
      return;
    }

    setAssetState({
      status: 'error',
      url: null,
      errorMsg: 'No readable original file reference was found.',
    });
  }, [activeEntry]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (cancelled) return;
      await loadAsset();
    })();
    return () => {
      cancelled = true;
    };
  }, [loadAsset, reloadTick]);

  const pdfSrc = assetState.url && activeEntry?.kind === 'pdf'
    ? `${assetState.url}#page=${Math.max(1, page)}&view=FitH`
    : assetState.url;

  return (
    <div className="flex h-full flex-col gap-2" data-qa="original-scan-viewer">
      {/* Header bar: File identity, page controls, and local zoom */}
      <Surface tone="panel" padding="sm" className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate type-body-small font-medium text-ink-primary">
            {activeEntry?.name || 'Original Source'}
          </p>
          <p className="type-detail text-ink-tertiary">
            {activeEntry?.kind === 'pdf' ? 'Original PDF' : 'Original Image'}
            {activeEntry?.size ? ` · ${formatFileSize(activeEntry.size)}` : ''}
            {isMultiEntry ? ` · File ${Math.min(page, totalPages)} of ${totalPages}` : isSinglePdf ? ` · Page ${page}` : ''}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {(isMultiEntry || isSinglePdf) && onPageChange && (
            <>
              <IconButton
                icon={ChevronLeft}
                label="Previous original page"
                tone="outline"
                size="xs"
                disabled={page <= 1}
                onClick={() => onPageChange(Math.max(1, page - 1))}
                data-qa="original-prev-page"
              />
              <span className="px-1 type-detail text-ink-secondary tabular-nums">
                {isMultiEntry ? `${page}/${totalPages}` : `p.${page}`}
              </span>
              <IconButton
                icon={ChevronRight}
                label="Next original page"
                tone="outline"
                size="xs"
                disabled={isMultiEntry ? page >= totalPages : false}
                onClick={() => onPageChange(isMultiEntry ? Math.min(totalPages, page + 1) : page + 1)}
                data-qa="original-next-page"
              />
            </>
          )}

          {activeEntry?.kind === 'image' && (
            <>
              <IconButton
                icon={ZoomOut}
                label="Zoom out original image"
                tone="quiet"
                size="xs"
                onClick={() => setViewerZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))}
              />
              <span className="min-w-10 text-center type-detail text-ink-secondary tabular-nums">
                {Math.round(viewerZoom * 100)}%
              </span>
              <IconButton
                icon={ZoomIn}
                label="Zoom in original image"
                tone="quiet"
                size="xs"
                onClick={() => setViewerZoom((z) => Math.min(2, +(z + 0.15).toFixed(2)))}
              />
            </>
          )}

          {assetState.status === 'ready' && assetState.url && activeEntry?.kind === 'pdf' && (
            <Button intent="quiet" size="xs" asChild>
              <a href={pdfSrc} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="icon-xs" aria-hidden="true" />
                <span>Open PDF</span>
              </a>
            </Button>
          )}
        </div>
      </Surface>

      {/* Active Review Issue linkage banner */}
      {activeIssue && (
        <Notice tone="muted" padding="sm" data-qa="original-issue-banner">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="type-body-small font-medium text-ink-primary">
              Flagged region · Page {activeIssue.page || 1} · Measure {activeIssue.measure}
            </span>
            <span className="type-detail text-ink-secondary">{activeIssue.type}</span>
          </div>
          {activeIssue.detail && (
            <p className="mt-0.5 type-detail text-ink-secondary">{activeIssue.detail}</p>
          )}
        </Notice>
      )}

      {/* Viewport body */}
      <Surface
        tone="panel"
        padding="sm"
        className="min-h-96 flex-1 overflow-auto"
      >
        {assetState.status === 'loading' && (
          <div className="flex h-64 flex-col items-center justify-center gap-2 text-center">
            <p className="type-body-small text-ink-secondary">Loading original score file…</p>
          </div>
        )}

        {assetState.status === 'error' && (
          <div className="flex h-64 flex-col items-center justify-center gap-3 p-4 text-center" data-qa="original-load-error">
            <AlertCircle className="h-6 w-6 text-danger" aria-hidden="true" />
            <div className="max-w-sm space-y-1">
              <p className="type-body-small font-medium text-ink-primary">Original file unavailable</p>
              <p className="type-detail text-ink-secondary">{assetState.errorMsg}</p>
            </div>
            <Button
              intent="secondary"
              size="xs"
              onClick={() => setReloadTick((n) => n + 1)}
              data-qa="original-reload-btn"
            >
              <RefreshCw className="icon-xs" aria-hidden="true" />
              <span>Reload original</span>
            </Button>
          </div>
        )}

        {assetState.status === 'ready' && assetState.url && activeEntry?.kind === 'image' && (
          <div className="flex min-h-full items-start justify-center overflow-auto p-2">
            <img
              src={assetState.url}
              alt={`${activeEntry.name} — Page ${page}`}
              style={{
                transform: `scale(${viewerZoom})${activeEntry.rotated ? ' rotate(90deg)' : ''}`,
                transformOrigin: 'top center',
              }}
              className="h-auto max-w-full rounded-control border border-line-subtle object-contain transition-transform duration-fast"
              onError={() =>
                setAssetState({
                  status: 'error',
                  url: null,
                  errorMsg: 'The original image file could not be decoded.',
                })
              }
              data-qa="original-image-element"
            />
          </div>
        )}

        {assetState.status === 'ready' && assetState.url && activeEntry?.kind === 'pdf' && (
          <div className="h-full min-h-[540px] w-full">
            <iframe
              key={`${activeEntry.id}-${page}-${reloadTick}`}
              src={pdfSrc}
              title={`${activeEntry.name} — Page ${page}`}
              className="h-[72vh] w-full rounded-control border border-line-subtle bg-surface-canvas"
              data-qa="original-pdf-frame"
            />
          </div>
        )}
      </Surface>
    </div>
  );
}
