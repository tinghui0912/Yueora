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
import { cn } from '@/lib/utils';
import { VOICE_OPTIONS } from '@/lib/editorConfig';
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
 * voice selector, lossless SVG zoom controls, and engraving view settings.
 */
export default function EditorTransportBar({
  isPlaying = false,
  playbackMeasure = 1,
  totalMeasures = 8,
  tempo = 72,
  activeVoice = 1,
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
  onOpenScoreInfo,
  onSelectVoice,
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
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4"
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
        <IconButton
          icon={Square}
          label="Stop playback"
          tone="outline"
          size="sm"
          onClick={onStopPlay}
          disabled={!isPlaying && playbackMeasure === 1}
          data-qa="transport-stop-btn"
        />
        <span className="ml-1 type-metadata font-medium text-ink-secondary" data-qa="transport-position">
          {timeDisplay} · {isPlaying ? 'Playing (Preview)' : 'Ready'}
        </span>
      </div>

      {/* Middle: Current Measure / Prev / Next / Tempo */}
      <div className="flex items-center gap-1.5">
        <IconButton
          icon={ChevronLeft}
          label="Previous measure"
          tone="outline"
          size="xs"
          onClick={onPrevMeasure}
          disabled={playbackMeasure <= 1}
          data-qa="transport-prev-measure"
        />
        <span className="min-w-24 text-center type-metadata font-medium text-ink-primary" data-qa="transport-measure-readout">
          Measure {playbackMeasure} / {totalMeasures}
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
            onClick={onOpenScoreInfo}
            data-qa="transport-tempo-btn"
          >
            <span>♩ = {tempo} BPM</span>
          </Button>
        </span>
      </div>

      {/* Right: Voice Selector, Zoom, Page Number, View Settings */}
      <div className="flex items-center gap-2">
        <div className="hidden items-center gap-0.5 rounded-control border border-line-subtle bg-surface-canvas p-0.5 md:flex">
          {VOICE_OPTIONS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => onSelectVoice(v.id)}
              aria-label={`Select ${v.label}`}
              className={cn(
                'rounded px-1.5 py-0.5 type-detail font-medium transition-colors',
                activeVoice === v.id
                  ? 'bg-brand text-brand-foreground'
                  : 'text-ink-tertiary hover:text-ink-primary'
              )}
            >
              {v.shortLabel}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <IconButton icon={ZoomOut} label="Zoom out" tone="quiet" size="xs" onClick={onZoomOut} data-qa="transport-zoom-out" />
          <span className="min-w-10 text-center type-metadata font-medium text-ink-secondary" data-qa="transport-zoom-label">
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

        <span className="hidden md:inline type-detail text-ink-tertiary">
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
          <PopoverContent align="end" className="w-60">
            <div className="space-y-3 p-1">
              <p className="type-label font-semibold text-ink-primary">View Settings</p>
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
