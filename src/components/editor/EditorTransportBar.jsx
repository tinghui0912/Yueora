import React, { useState } from 'react';
import {
  Play,
  Pause,
  Square,
  ChevronDown,
  ZoomIn,
  ZoomOut,
  SlidersHorizontal,
  Check,
  RotateCcw,
} from 'lucide-react';
import { Surface } from '@/components/patterns/Surface';
import { Separator } from '@/components/ui/separator';
import { IconButton } from '@/components/ui/icon-button';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from '@/components/ui/popover';
import {
  PLAYBACK_SPEED_DEFAULT,
  PLAYBACK_SPEED_MAX,
  PLAYBACK_SPEED_MIN,
  PLAYBACK_SPEED_STEP,
} from '@/lib/editorPlayback';

const ZOOM_PRESETS = [
  { label: '75%', value: 0.75 },
  { label: '100%', value: 1 },
  { label: '125%', value: 1.25 },
  { label: '150%', value: 1.5 },
];

const LAYOUT_OPTIONS = [
  {
    id: 'page',
    label: 'Page View',
    shortLabel: 'Page',
    description: 'Respects page boundaries and layout preset',
  },
  {
    id: 'system',
    label: 'Continuous View',
    shortLabel: 'Continuous',
    description: 'Reflows systems based on available width',
  },
];

/**
 * EditorTransportBar — Compact bottom bar:
 * - Left: Play / Pause, Stop, temporary Playback Speed Popover
 * - Right: Layout Popover (Page View / Continuous View), Zoom Out / Zoom Popover / Zoom In, View Settings
 *
 * @param {Record<string, any>} props
 */
export default function EditorTransportBar({
  isPlaying = false,
  playbackMeasure = 1,
  writtenTempo = 72,
  effectiveTempo = 72,
  playbackSpeedPercent = PLAYBACK_SPEED_DEFAULT,
  layoutMode = 'page',
  zoom = 1,
  showMargins = true,
  highlightVoices = false,
  onTogglePlay,
  onStopPlay,
  onChangePlaybackSpeed,
  onChangeLayoutMode,
  onZoomIn,
  onZoomOut,
  onSetZoom,
  onFitPage,
  onFitWidth,
  onToggleMargins,
  onToggleHighlightVoices,
}) {
  const [speedPopoverOpen, setSpeedPopoverOpen] = useState(false);
  const [layoutPopoverOpen, setLayoutPopoverOpen] = useState(false);
  const [zoomPopoverOpen, setZoomPopoverOpen] = useState(false);

  const activeLayout = LAYOUT_OPTIONS.find((opt) => opt.id === layoutMode) || LAYOUT_OPTIONS[0];
  const isDefaultSpeed = playbackSpeedPercent === PLAYBACK_SPEED_DEFAULT;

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
        {/* Left: Playback & Playback Speed */}
        <div className="flex items-center gap-1.5" data-qa="transport-playback-group">
          <IconButton
            icon={isPlaying ? Pause : Play}
            label={isPlaying ? 'Pause simulated playback' : 'Play simulated cursor'}
            tone="primary"
            size="sm"
            onClick={onTogglePlay}
            data-qa="transport-play-btn"
          />
          <IconButton
            icon={Square}
            label="Stop playback"
            tone="outline"
            size="sm"
            onClick={onStopPlay}
            disabled={!isPlaying && playbackMeasure === 1}
            data-qa="transport-stop-btn"
          />

          <Popover open={speedPopoverOpen} onOpenChange={setSpeedPopoverOpen}>
            <Tooltip>
              <TooltipTrigger asChild>
                <PopoverTrigger asChild>
                  <Button
                    intent={isDefaultSpeed ? 'quiet' : 'secondary'}
                    size="xs"
                    data-qa="transport-tempo-btn"
                    aria-label={`Playback Speed: ${effectiveTempo} BPM (${playbackSpeedPercent}%)`}
                  >
                    <span className="tabular-nums">♩ = {effectiveTempo} BPM</span>
                  </Button>
                </PopoverTrigger>
              </TooltipTrigger>
              <TooltipContent>Playback Speed</TooltipContent>
            </Tooltip>
            <PopoverContent align="start" className="w-64" data-qa="transport-playback-speed-popover">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="type-label font-semibold text-ink-primary">Playback Speed</p>
                  <span
                    className="type-body-small font-semibold tabular-nums text-brand"
                    data-qa="playback-speed-percent"
                  >
                    {playbackSpeedPercent}%
                  </span>
                </div>

                <Slider
                  min={PLAYBACK_SPEED_MIN}
                  max={PLAYBACK_SPEED_MAX}
                  step={PLAYBACK_SPEED_STEP}
                  value={[playbackSpeedPercent]}
                  onValueChange={([val]) => onChangePlaybackSpeed?.(val)}
                  aria-label="Playback Speed percentage"
                  data-qa="playback-speed-slider"
                />

                <div className="space-y-1.5 rounded-control bg-surface-canvas px-2.5 py-2">
                  <div className="flex items-center justify-between gap-2 type-detail">
                    <span className="text-ink-secondary">Written Tempo</span>
                    <span
                      className="font-medium tabular-nums text-ink-primary"
                      data-qa="playback-speed-written-tempo"
                    >
                      {writtenTempo} BPM
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 type-detail">
                    <span className="text-ink-secondary">Playback Speed</span>
                    <span className="font-medium tabular-nums text-ink-primary">
                      {playbackSpeedPercent}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 type-detail">
                    <span className="text-ink-secondary">Effective Tempo</span>
                    <span
                      className="font-semibold tabular-nums text-ink-primary"
                      data-qa="playback-speed-effective-tempo"
                    >
                      {effectiveTempo} BPM
                    </span>
                  </div>
                </div>

                <Button
                  intent="secondary"
                  size="xs"
                  className="w-full"
                  disabled={isDefaultSpeed}
                  onClick={() => onChangePlaybackSpeed?.(PLAYBACK_SPEED_DEFAULT)}
                  data-qa="playback-speed-reset"
                >
                  <RotateCcw className="icon-xs" aria-hidden="true" />
                  <span>Reset to Written Tempo</span>
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {/* Right: Layout Dropdown, Zoom Controls + Popover, Display Settings */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          <Popover open={layoutPopoverOpen} onOpenChange={setLayoutPopoverOpen}>
            <PopoverTrigger asChild>
              <Button
                intent="quiet"
                size="xs"
                data-qa="transport-layout-popover-trigger"
                aria-label="Canvas layout mode"
              >
                <span className="sm:hidden">{activeLayout.shortLabel}</span>
                <span className="hidden sm:inline">{activeLayout.label}</span>
                <ChevronDown className="h-3 w-3 text-ink-tertiary" aria-hidden="true" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-56" data-qa="transport-layout-popover">
              <div className="space-y-1">
                {LAYOUT_OPTIONS.map((opt) => {
                  const isActive = layoutMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onChangeLayoutMode(opt.id);
                        setLayoutPopoverOpen(false);
                      }}
                      data-qa={opt.id === 'page' ? 'layout-mode-page' : 'layout-mode-system'}
                      aria-pressed={isActive}
                      className="flex w-full items-start justify-between gap-2 rounded-control px-2.5 py-2 text-left transition-colors hover:bg-neutral-hover"
                    >
                      <div className="min-w-0">
                        <p className="type-body-small font-medium text-ink-primary">{opt.label}</p>
                        <p className="type-detail text-ink-tertiary">{opt.description}</p>
                      </div>
                      {isActive && (
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </PopoverContent>
          </Popover>

          <div className="flex items-center gap-0.5">
            <IconButton
              icon={ZoomOut}
              label="Zoom out"
              tone="quiet"
              size="xs"
              onClick={onZoomOut}
              data-qa="transport-zoom-out"
            />
            <Popover open={zoomPopoverOpen} onOpenChange={setZoomPopoverOpen}>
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
                    onClick={() => {
                      onFitPage?.();
                      setZoomPopoverOpen(false);
                    }}
                    data-qa="transport-fit-page"
                    className="flex w-full items-center justify-between rounded-control px-2.5 py-1.5 text-left type-body-small text-ink-primary transition-colors hover:bg-neutral-hover"
                  >
                    <span>Fit Page</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onFitWidth?.();
                      setZoomPopoverOpen(false);
                    }}
                    data-qa="transport-fit-width"
                    className="flex w-full items-center justify-between rounded-control px-2.5 py-1.5 text-left type-body-small text-ink-primary transition-colors hover:bg-neutral-hover"
                  >
                    <span>Fit Width</span>
                  </button>
                  <Separator className="my-1" />
                  {ZOOM_PRESETS.map((preset) => {
                    const isActive = Math.round(zoom * 100) === Math.round(preset.value * 100);
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          onSetZoom?.(preset.value);
                          setZoomPopoverOpen(false);
                        }}
                        data-qa={`transport-zoom-preset-${preset.value}`}
                        className="flex w-full items-center justify-between rounded-control px-2.5 py-1.5 text-left type-body-small text-ink-primary transition-colors hover:bg-neutral-hover"
                      >
                        <span>{preset.label}</span>
                        {isActive && (
                          <Check className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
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
