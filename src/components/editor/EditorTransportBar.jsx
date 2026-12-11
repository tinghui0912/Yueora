import React from 'react';
import {
  Play,
  Pause,
  Square,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  SlidersHorizontal,
} from 'lucide-react';
import { Surface } from '@/components/patterns/Surface';
import { Separator } from '@/components/ui/separator';
import { IconButton } from '@/components/ui/icon-button';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from '@/components/ui/popover';

/**
 * EditorTransportBar — Bottom playback simulation, measure navigation, tempo,
 * Page/System layout toggle, lossless SVG zoom controls, and engraving view
 * settings. Voice selection lives strictly in NoteInputToolbar (zero duplicate
 * Voice selector here).
 *
 * @param {Record<string, any>} props
 */
export default function EditorTransportBar({
  isPlaying = false,
  playbackMeasure = 1,
  totalMeasures = 8,
  tempo = 72,
  layoutMode = 'page',
  zoom = 1,
  currentPage = 1,
  totalPages = 1,
  showMargins = true,
  highlightVoices = false,
  previewMode = false,
  onTogglePlay,
  onStopPlay,
  onPrevMeasure,
  onNextMeasure,
  onOpenTempoInspector,
  onChangeLayoutMode,
  onZoomIn,
  onZoomOut,
  onFitPage,
  onFitWidth,
  onToggleMargins,
  onToggleHighlightVoices,
  onTogglePreview,
}) {
  const seconds = Math.max(0, (playbackMeasure - 1) * 3);
  const timeDisplay = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <div>
      <Separator />
      <Surface
        tone="panel"
        radius="none"
        border="none"
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4"
        data-qa="editor-transport-bar"
      >
        {/* Left: Play / Pause / Stop / Playback Position */}
        <div className="flex items-center gap-1.5">
          <IconButton
            icon={isPlaying ? Pause : Play}
            label={isPlaying ? 'Pause simulated playback' : 'Play simulated cursor'}
            tone="primary"
            size="sm"
            onClick={onTogglePlay}
            data-qa="transport-play-btn"
          />
          <span className="hidden sm:inline-flex">
            <IconButton
              icon={Square}
              label="Stop playback"
              tone="outline"
              size="sm"
              onClick={onStopPlay}
              disabled={!isPlaying && playbackMeasure === 1}
              data-qa="transport-stop-btn"
            />
          </span>
          <span className="hidden md:inline ml-1 type-metadata font-medium text-ink-secondary" data-qa="transport-position">
            {timeDisplay} · {isPlaying ? 'Playing (Preview)' : 'Ready'}
          </span>
        </div>

        {/* Middle: Current Measure / Prev / Next / Tempo */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          <IconButton
            icon={ChevronLeft}
            label="Previous measure"
            tone="outline"
            size="xs"
            onClick={onPrevMeasure}
            disabled={playbackMeasure <= 1}
            data-qa="transport-prev-measure"
          />
          <span className="min-w-16 sm:min-w-24 text-center type-metadata font-medium text-ink-primary" data-qa="transport-measure-readout">
            <span className="sm:hidden">m.{playbackMeasure}/{totalMeasures}</span>
            <span className="hidden sm:inline">Measure {playbackMeasure} / {totalMeasures}</span>
          </span>
          <IconButton
            icon={ChevronRight}
            label="Next measure"
            tone="outline"
            size="xs"
            onClick={onNextMeasure}
            disabled={playbackMeasure >= totalMeasures}
            data-qa="transport-next-measure"
          />
          <span className="hidden sm:inline-flex">
            <Button
              intent="quiet"
              size="xs"
              onClick={onOpenTempoInspector}
              data-qa="transport-tempo-btn"
            >
              <span>♩ = {tempo} BPM</span>
            </Button>
          </span>
        </div>

        {/* Right: Layout Mode (Page / System), Zoom, Page Readout, View Settings */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div
            className="hidden sm:flex items-center gap-0.5 rounded-control border border-line-subtle bg-surface-canvas p-0.5"
            role="group"
            aria-label="Canvas layout mode"
            data-qa="transport-layout-mode"
          >
            <Button
              intent={layoutMode === 'page' ? 'primary' : 'quiet'}
              size="xs"
              onClick={() => onChangeLayoutMode('page')}
              data-qa="layout-mode-page"
            >
              Page View
            </Button>
            <Button
              intent={layoutMode === 'system' ? 'primary' : 'quiet'}
              size="xs"
              onClick={() => onChangeLayoutMode('system')}
              data-qa="layout-mode-system"
            >
              System View
            </Button>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1">
            <IconButton icon={ZoomOut} label="Zoom out" tone="quiet" size="xs" onClick={onZoomOut} data-qa="transport-zoom-out" />
            <span className="min-w-9 text-center type-metadata font-medium text-ink-secondary" data-qa="transport-zoom-label">
              {Math.round(zoom * 100)}%
            </span>
            <IconButton icon={ZoomIn} label="Zoom in" tone="quiet" size="xs" onClick={onZoomIn} data-qa="transport-zoom-in" />
            <span className="hidden lg:inline-flex">
              <Button intent="quiet" size="xs" onClick={onFitPage} data-qa="transport-fit-page">
                Fit Page
              </Button>
            </span>
            <span className="hidden xl:inline-flex">
              <Button intent="quiet" size="xs" onClick={onFitWidth} data-qa="transport-fit-width">
                Fit Width
              </Button>
            </span>
          </div>

          <span className="hidden xl:inline type-detail text-ink-tertiary">
            Page {currentPage} of {totalPages}
          </span>

          <Popover>
            <PopoverTrigger asChild>
              <IconButton
                icon={SlidersHorizontal}
                label="Canvas view settings"
                tone="outline"
                size="xs"
                data-qa="transport-view-settings"
              />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64">
              <div className="space-y-3 p-1">
                <p className="type-label font-semibold text-ink-primary">Score Canvas Settings</p>

                <div className="space-y-1.5">
                  <Label className="type-detail text-ink-tertiary">Layout Mode</Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button
                      intent={layoutMode === 'page' ? 'primary' : 'secondary'}
                      size="xs"
                      onClick={() => onChangeLayoutMode('page')}
                      data-qa="popover-layout-page"
                    >
                      Page View
                    </Button>
                    <Button
                      intent={layoutMode === 'system' ? 'primary' : 'secondary'}
                      size="xs"
                      onClick={() => onChangeLayoutMode('system')}
                      data-qa="popover-layout-system"
                    >
                      System View
                    </Button>
                  </div>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <Label className="type-body-small text-ink-secondary">Show page margins</Label>
                  <Switch checked={showMargins} onCheckedChange={onToggleMargins} />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="type-body-small text-ink-secondary">Color voices 2–4</Label>
                  <Switch checked={highlightVoices} onCheckedChange={onToggleHighlightVoices} />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="type-body-small text-ink-secondary">Clean preview mode</Label>
                  <Switch checked={previewMode} onCheckedChange={onTogglePreview} />
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </Surface>
    </div>
  );
}
