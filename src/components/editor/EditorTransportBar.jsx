import React from 'react';
import {
  Play,
  Pause,
  Square,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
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
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';

const ZOOM_PRESETS = [
  { label: '75%', value: 0.75 },
  { label: '100%', value: 1 },
  { label: '125%', value: 1.25 },
  { label: '150%', value: 1.5 },
];

/**
 * EditorTransportBar — Bottom playback simulation, measure navigation, tempo,
 * single Page/Continuous layout toggle, lossless SVG zoom controls with Fit Page /
 * Fit Width inside the Zoom Popover, and display-only View Settings.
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
  onTogglePlay,
  onStopPlay,
  onPrevMeasure,
  onNextMeasure,
  onOpenTempoInspector,
  onChangeLayoutMode,
  onZoomIn,
  onZoomOut,
  onSetZoom,
  onFitPage,
  onFitWidth,
  onToggleMargins,
  onToggleHighlightVoices,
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
        className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4"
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
          <span className="min-w-14 sm:min-w-24 text-center type-metadata font-medium text-ink-primary" data-qa="transport-measure-readout">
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

        {/* Right: Single Layout Mode Toggle (Page / Continuous), Zoom Popover, View Settings */}
        <div className="flex items-center gap-1 sm:gap-2">
          <div
            className="flex items-center gap-0.5 rounded-control border border-line-subtle bg-surface-canvas p-0.5"
            role="group"
            aria-label="Canvas layout mode"
            data-qa="transport-layout-mode"
          >
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  intent={layoutMode === 'page' ? 'primary' : 'quiet'}
                  size="xs"
                  onClick={() => onChangeLayoutMode('page')}
                  data-qa="layout-mode-page"
                >
                  <span className="sm:hidden">Page</span>
                  <span className="hidden sm:inline">Page View</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Page: respects the page layout and page boundaries</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  intent={layoutMode === 'system' ? 'primary' : 'quiet'}
                  size="xs"
                  onClick={() => onChangeLayoutMode('system')}
                  data-qa="layout-mode-system"
                >
                  <span className="sm:hidden">Continuous</span>
                  <span className="hidden sm:inline">Continuous View</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Continuous: reflows systems based on available canvas width</TooltipContent>
            </Tooltip>
          </div>

          <div className="flex items-center gap-0.5">
            <IconButton
              icon={ZoomOut}
              label="Zoom out"
              tone="quiet"
              size="xs"
              onClick={onZoomOut}
              data-qa="transport-zoom-out"
            />
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  intent="quiet"
                  size="xs"
                  data-qa="transport-zoom-popover-trigger"
                  aria-label="Zoom presets and fit options"
                >
                  <span className="tabular-nums" data-qa="transport-zoom-label">
                    {Math.round(zoom * 100)}%
                  </span>
                  <ChevronDown className="h-3 w-3 text-ink-tertiary" aria-hidden="true" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-44" data-qa="transport-zoom-popover">
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={onFitPage}
                    data-qa="transport-fit-page"
                    className="flex w-full items-center justify-between rounded-control px-2.5 py-1.5 text-left type-body-small text-ink-primary transition-colors hover:bg-neutral-hover"
                  >
                    <span>Fit Page</span>
                  </button>
                  <button
                    type="button"
                    onClick={onFitWidth}
                    data-qa="transport-fit-width"
                    className="flex w-full items-center justify-between rounded-control px-2.5 py-1.5 text-left type-body-small text-ink-primary transition-colors hover:bg-neutral-hover"
                  >
                    <span>Fit Width</span>
                  </button>
                  <Separator className="my-1" />
                  {ZOOM_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => onSetZoom?.(preset.value)}
                      data-qa={`transport-zoom-preset-${preset.value}`}
                      className="flex w-full items-center justify-between rounded-control px-2.5 py-1.5 text-left type-body-small text-ink-primary transition-colors hover:bg-neutral-hover"
                    >
                      <span>{preset.label}</span>
                      {Math.round(zoom * 100) === Math.round(preset.value * 100) && (
                        <span className="type-detail font-medium text-brand">Active</span>
                      )}
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
            <IconButton
              icon={ZoomIn}
              label="Zoom in"
              tone="quiet"
              size="xs"
              onClick={onZoomIn}
              data-qa="transport-zoom-in"
            />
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
            <PopoverContent align="end" className="w-60" data-qa="transport-view-settings-popover">
              <div className="space-y-3 p-1">
                <p className="type-label font-semibold text-ink-primary">Display Settings</p>

                <div className="flex items-center justify-between">
                  <Label className="type-body-small text-ink-secondary">Show page margins</Label>
                  <Switch checked={showMargins} onCheckedChange={onToggleMargins} />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="type-body-small text-ink-secondary">Color voices 2–4</Label>
                  <Switch checked={highlightVoices} onCheckedChange={onToggleHighlightVoices} />
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </Surface>
    </div>
  );
}
