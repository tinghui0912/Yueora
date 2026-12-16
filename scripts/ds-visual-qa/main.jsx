import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Bell, CheckCircle2, Heart, Play, Sparkles } from 'lucide-react';
import '@/index.css';

import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  NativeSelect,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { SegmentedControl, SegmentedControlItem } from '@/components/patterns/SegmentedControl';
import { FilterTabs, FilterTab } from '@/components/patterns/FilterTabs';

const TOKEN_PROBES = [
  { name: '--brand', cssVar: '--brand' },
  { name: '--brand-foreground', cssVar: '--brand-foreground' },
  { name: '--brand-soft', cssVar: '--brand-soft' },
  { name: '--ink-primary', cssVar: '--ink-primary' },
  { name: '--ink-secondary', cssVar: '--ink-secondary' },
  { name: '--ink-tertiary', cssVar: '--ink-tertiary' },
  { name: '--surface-canvas', cssVar: '--surface-canvas' },
  { name: '--surface-panel', cssVar: '--surface-panel' },
  { name: '--line-subtle', cssVar: '--line-subtle' },
  { name: '--line-control', cssVar: '--line-control' },
  { name: '--control-track', cssVar: '--control-track' },
  { name: '--danger', cssVar: '--danger' },
  { name: '--danger-foreground', cssVar: '--danger-foreground' },
  { name: '--success', cssVar: '--success' },
  { name: '--warning', cssVar: '--warning' },
];

function DsVisualQaApp() {
  const [titleVal, setTitleVal] = useState('Nocturne in E-flat Major');
  const [noteVal, setNoteVal] = useState('Warm legato phrasing in measures 1–8.');
  const [instrument, setInstrument] = useState('piano');
  const [edition, setEdition] = useState('urtext');
  const [checked, setChecked] = useState(true);
  const [uncheckedBox, setUncheckedBox] = useState(false);
  const [radioVal, setRadioVal] = useState('acoustic');
  const [switchOff, setSwitchOff] = useState(false);
  const [switchOn, setSwitchOn] = useState(true);
  const [colSwitchA, setColSwitchA] = useState(true);
  const [colSwitchB, setColSwitchB] = useState(false);
  const [regSeg, setRegSeg] = useState('mine');
  const [compSeg, setCompSeg] = useState('grid');
  const [filterVal, setFilterVal] = useState('all');

  return (
    <div
      data-qa="ds-visual-qa-ready"
      className="min-h-screen bg-surface-canvas text-ink-primary"
    >
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 md:px-10 md:py-10 space-y-8">
        <header className="border-b border-line-subtle pb-5">
          <p className="type-caption text-brand" data-qa="qa-type-caption">
            YUEORA DESIGN SYSTEM · C1 STANDALONE VISUAL QA
          </p>
          <h1 className="type-page-title text-ink-primary mt-1" data-qa="qa-type-page-title">
            Foundations &amp; Primitive Specimens
          </h1>
          <p className="type-body-small text-ink-secondary mt-2" data-qa="qa-type-body-small">
            Zero-backend local fixture verifying C1 WCAG AA tokens, typography, controls, and responsive layout.
          </p>
        </header>

        {/* Token Color Probes (invisible exact computed RGB resolution for Foundations contract) */}
        <section aria-label="Foundations Tokens" className="space-y-3">
          <h2 className="type-section-title text-ink-primary" data-qa="qa-type-section-title">
            1. Foundations Token Swatches
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {TOKEN_PROBES.map((probe) => (
              <div
                key={probe.name}
                className="flex items-center gap-2.5 rounded-control border border-line-subtle bg-surface-panel p-2.5"
              >
                <span
                  data-qa={`token-probe-${probe.name}`}
                  className="h-6 w-6 shrink-0 rounded-control border border-line-subtle"
                  style={{ backgroundColor: `hsl(var(${probe.cssVar}))` }}
                />
                <span className="type-metadata text-ink-tertiary truncate" data-qa="qa-type-metadata">
                  {probe.name}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Buttons */}
        <section aria-label="Buttons" className="space-y-3">
          <h2 className="type-section-title text-ink-primary">2. Button Intents &amp; Sizes</h2>
          <Surface tone="panel" padding="md" className="space-y-4" data-qa="qa-surface-panel">
            <div className="flex flex-wrap items-center gap-2.5">
              <Button intent="primary" data-qa="qa-btn-primary">
                <Sparkles />
                Primary CTA
              </Button>
              <Button intent="secondary" data-qa="qa-btn-secondary">Secondary</Button>
              <Button intent="subtle" data-qa="qa-btn-subtle">Subtle</Button>
              <Button intent="quiet" data-qa="qa-btn-quiet">Quiet</Button>
              <Button intent="danger" data-qa="qa-btn-danger">Danger</Button>
              <Button intent="link" data-qa="qa-btn-link">Link Action</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button intent="primary" size="xs" data-qa="qa-btn-xs">XS</Button>
              <Button intent="primary" size="sm" data-qa="qa-btn-sm">SM</Button>
              <Button intent="primary" size="md" data-qa="qa-btn-md">MD</Button>
              <Button intent="primary" size="lg" data-qa="qa-btn-lg">LG</Button>
              <Button intent="primary" size="xl" data-qa="qa-btn-xl">XL</Button>
              <IconButton icon={Heart} tone="outline" size="md" label="Favorite" />
              <IconButton icon={Bell} tone="quiet" size="md" label="Notifications" />
            </div>
          </Surface>
        </section>

        {/* Form Controls (Batch 1 Unified Form Interactive Language) */}
        <section aria-label="Form Controls" className="space-y-3">
          <h2 className="type-section-title text-ink-primary">3. Form Controls (Batch 1 Unified Language)</h2>
          <Surface tone="panel" padding="md" className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="qa-input-title">Piece Title</Label>
                <Input
                  id="qa-input-title"
                  data-qa="qa-input"
                  value={titleVal}
                  onChange={(e) => setTitleVal(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-input-error">Error State Input</Label>
                <Input
                  id="qa-input-error"
                  data-qa="qa-input-error"
                  hasError
                  defaultValue="Missing opus number"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-select-inst">Native Select</Label>
                <NativeSelect
                  id="qa-select-inst"
                  data-qa="qa-select"
                  value={instrument}
                  onChange={(e) => setInstrument(e.target.value)}
                >
                  <option value="piano">Solo Piano</option>
                  <option value="violin">Violin</option>
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-radix-select">Radix Select ({edition})</Label>
                <Select value={edition} onValueChange={setEdition}>
                  <SelectTrigger id="qa-radix-select" data-qa="qa-radix-select-trigger">
                    <SelectValue placeholder="Choose edition" />
                  </SelectTrigger>
                  <SelectContent data-qa="qa-radix-select-content">
                    <SelectItem value="urtext" data-qa="qa-radix-select-item-urtext">Henle Urtext</SelectItem>
                    <SelectItem value="conservatory" data-qa="qa-radix-select-item-conservatory">Conservatory Edition</SelectItem>
                    <SelectItem value="facsimile">First Edition Facsimile</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="qa-textarea">Practice Note</Label>
                <Textarea
                  id="qa-textarea"
                  data-qa="qa-textarea"
                  value={noteVal}
                  onChange={(e) => setNoteVal(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-textarea-err">Error Note + Disabled Input</Label>
                <Textarea
                  id="qa-textarea-err"
                  data-qa="qa-textarea-error"
                  hasError
                  defaultValue="Annotation exceeds measure bounds"
                />
                <Input
                  data-qa="qa-input-disabled"
                  disabled
                  defaultValue="Locked archive metadata"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-1">
              {/* Checkbox states + mobile clickable label + compact adjacent check */}
              <div className="space-y-2">
                <span className="type-caption text-ink-tertiary block">Checkbox</span>
                <label
                  htmlFor="qa-checkbox"
                  data-qa="qa-checkbox-label"
                  className="flex min-h-11 md:min-h-0 items-center gap-2.5 cursor-pointer"
                >
                  <Checkbox
                    id="qa-checkbox"
                    data-qa="qa-checkbox"
                    checked={checked}
                    onCheckedChange={(v) => setChecked(Boolean(v))}
                  />
                  <span className="type-body-small text-ink-primary" data-qa="qa-checkbox-label-text">Metronome enabled</span>
                </label>
                <label
                  htmlFor="qa-checkbox-unchecked"
                  className="flex min-h-11 md:min-h-0 items-center gap-2.5 cursor-pointer"
                >
                  <Checkbox
                    id="qa-checkbox-unchecked"
                    data-qa="qa-checkbox-unchecked"
                    checked={uncheckedBox}
                    onCheckedChange={(v) => setUncheckedBox(Boolean(v))}
                  />
                  <span className="type-body-small text-ink-secondary">Record pedal markings</span>
                </label>
                <div className="flex items-center gap-2 pt-1">
                  <Checkbox data-qa="qa-checkbox-adj-1" aria-label="Adjacent box 1" />
                  <Checkbox data-qa="qa-checkbox-adj-2" aria-label="Adjacent box 2" />
                  <Checkbox disabled aria-label="Disabled box" data-qa="qa-checkbox-disabled" />
                </div>
              </div>

              {/* RadioGroup states + mobile clickable label + adjacent spacing */}
              <div className="space-y-2">
                <span className="type-caption text-ink-tertiary block">Radio Group</span>
                <RadioGroup
                  value={radioVal}
                  onValueChange={setRadioVal}
                  data-qa="qa-radio-group"
                >
                  <label
                    htmlFor="qa-radio-acoustic"
                    data-qa="qa-radio-label-1"
                    className="flex min-h-11 md:min-h-0 items-center gap-2.5 cursor-pointer"
                  >
                    <RadioGroupItem value="acoustic" id="qa-radio-acoustic" data-qa="qa-radio-checked" />
                    <span className="type-body-small text-ink-primary" data-qa="qa-radio-label-1-text">Acoustic Piano</span>
                  </label>
                  <label
                    htmlFor="qa-radio-digital"
                    data-qa="qa-radio-label-2"
                    className="flex min-h-11 md:min-h-0 items-center gap-2.5 cursor-pointer"
                  >
                    <RadioGroupItem value="digital" id="qa-radio-digital" data-qa="qa-radio-unchecked" />
                    <span className="type-body-small text-ink-secondary" data-qa="qa-radio-label-2-text">Digital / MIDI</span>
                  </label>
                </RadioGroup>
                <RadioGroup defaultValue="a" className="grid-flow-col justify-start gap-2 pt-1">
                  <RadioGroupItem value="a" data-qa="qa-radio-adj-1" aria-label="Adjacent radio A" />
                  <RadioGroupItem value="b" data-qa="qa-radio-adj-2" aria-label="Adjacent radio B" />
                </RadioGroup>
              </div>

              {/* Switch states + adjacent NotificationSettings-style w-16 column spacing */}
              <div className="space-y-2">
                <span className="type-caption text-ink-tertiary block">Switch Toggle</span>
                <div className="flex items-center justify-between min-h-11 md:min-h-0 gap-3">
                  <Label htmlFor="qa-switch-off">Unchecked Switch</Label>
                  <Switch
                    id="qa-switch-off"
                    data-qa="qa-switch-off"
                    checked={switchOff}
                    onCheckedChange={setSwitchOff}
                  />
                </div>
                <div className="flex items-center justify-between min-h-11 md:min-h-0 gap-3">
                  <Label htmlFor="qa-switch-on">Checked Switch</Label>
                  <Switch
                    id="qa-switch-on"
                    data-qa="qa-switch-on"
                    checked={switchOn}
                    onCheckedChange={setSwitchOn}
                  />
                </div>
                <div className="flex items-center gap-4 pt-1">
                  <div className="flex w-16 justify-center">
                    <Switch
                      aria-label="In-app"
                      data-qa="qa-switch-col-1"
                      checked={colSwitchA}
                      onCheckedChange={setColSwitchA}
                    />
                  </div>
                  <div className="flex w-16 justify-center">
                    <Switch
                      aria-label="Email"
                      data-qa="qa-switch-col-2"
                      checked={colSwitchB}
                      onCheckedChange={setColSwitchB}
                    />
                  </div>
                  <Switch disabled aria-label="Disabled switch" data-qa="qa-switch-disabled" />
                </div>
              </div>
            </div>
          </Surface>
        </section>

        {/* Switchers, Badges, Notices, Dialog */}
        <section aria-label="Switchers & Overlays" className="space-y-3">
          <h2 className="type-section-title text-ink-primary">4. Switchers, Badges, Notices &amp; Dialog</h2>
          <Surface tone="panel" padding="md" className="space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              <div data-qa="qa-segmented-regular" className="max-w-full overflow-x-auto no-scrollbar">
                <SegmentedControl value={regSeg} onValueChange={setRegSeg} size="regular" aria-label="View">
                  <SegmentedControlItem value="mine">My Takes</SegmentedControlItem>
                  <SegmentedControlItem value="shared">Shared</SegmentedControlItem>
                </SegmentedControl>
              </div>
              <div data-qa="qa-segmented-compact" className="max-w-full overflow-x-auto no-scrollbar">
                <SegmentedControl value={compSeg} onValueChange={setCompSeg} size="compact" aria-label="Layout">
                  <SegmentedControlItem value="grid">Grid</SegmentedControlItem>
                  <SegmentedControlItem value="list">List</SegmentedControlItem>
                </SegmentedControl>
              </div>
            </div>
            <FilterTabs aria-label="Filters" className="overflow-x-auto no-scrollbar">
              <FilterTab active={filterVal === 'all'} onClick={() => setFilterVal('all')}>All</FilterTab>
              <FilterTab active={filterVal === 'audio'} onClick={() => setFilterVal('audio')}>Audio</FilterTab>
              <FilterTab active={filterVal === 'video'} onClick={() => setFilterVal('video')}>Video</FilterTab>
            </FilterTabs>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default" data-qa="qa-badge-default">Pro</Badge>
              <Badge variant="secondary" data-qa="qa-badge-secondary">Standard</Badge>
              <Badge variant="outline">Outline</Badge>
              <Badge variant="destructive" data-qa="qa-badge-destructive">Error</Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Notice tone="neutral" padding="sm" className="flex items-center gap-2" data-qa="qa-notice-neutral">
                <CheckCircle2 className="icon-sm text-brand shrink-0" />
                <span className="type-body-small">Score ready in local library</span>
              </Notice>
              <Notice tone="danger" padding="sm" className="flex items-center gap-2" data-qa="qa-notice-danger">
                <span className="type-body-small">Danger notice specimen</span>
              </Notice>
            </div>
            <div>
              <Dialog>
                <DialogTrigger asChild>
                  <Button intent="secondary" size="sm" data-qa="qa-dialog-trigger">
                    <Play />
                    Open Dialog Specimen
                  </Button>
                </DialogTrigger>
                <DialogContent data-qa="qa-dialog-content">
                  <DialogHeader>
                    <DialogTitle>Dialog Visual Specimen</DialogTitle>
                    <DialogDescription>Local standalone Dialog overlay verification.</DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <Button intent="primary">Confirm</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </Surface>
        </section>

        {/* A11y Matrix: Live DOM verification of all 5 aria-invalid priority cases across Input, Textarea, SelectTrigger, NativeSelect */}
        <div className="sr-only" aria-hidden="true" data-qa="qa-aria-matrix">
          <Input data-qa="aria-input-err-override" hasError aria-invalid={false} defaultValue="x" />
          <Input data-qa="aria-input-err-default" hasError defaultValue="x" />
          <Input data-qa="aria-input-caller-true" hasError={false} aria-invalid="true" defaultValue="x" />
          <Input data-qa="aria-input-caller-false" hasError={false} aria-invalid={false} defaultValue="x" />
          <Input data-qa="aria-input-clean" hasError={false} defaultValue="x" />

          <Textarea data-qa="aria-textarea-err-override" hasError aria-invalid={false} defaultValue="x" />
          <Textarea data-qa="aria-textarea-err-default" hasError defaultValue="x" />
          <Textarea data-qa="aria-textarea-caller-true" hasError={false} aria-invalid="true" defaultValue="x" />
          <Textarea data-qa="aria-textarea-caller-false" hasError={false} aria-invalid={false} defaultValue="x" />
          <Textarea data-qa="aria-textarea-clean" hasError={false} defaultValue="x" />

          <Select>
            <SelectTrigger data-qa="aria-select-err-override" hasError aria-invalid={false}>
              <SelectValue placeholder="x" />
            </SelectTrigger>
          </Select>
          <Select>
            <SelectTrigger data-qa="aria-select-err-default" hasError>
              <SelectValue placeholder="x" />
            </SelectTrigger>
          </Select>
          <Select>
            <SelectTrigger data-qa="aria-select-caller-true" hasError={false} aria-invalid="true">
              <SelectValue placeholder="x" />
            </SelectTrigger>
          </Select>
          <Select>
            <SelectTrigger data-qa="aria-select-caller-false" hasError={false} aria-invalid={false}>
              <SelectValue placeholder="x" />
            </SelectTrigger>
          </Select>
          <Select>
            <SelectTrigger data-qa="aria-select-clean" hasError={false}>
              <SelectValue placeholder="x" />
            </SelectTrigger>
          </Select>

          <NativeSelect data-qa="aria-native-err-override" hasError aria-invalid={false} defaultValue="a">
            <option value="a">a</option>
          </NativeSelect>
          <NativeSelect data-qa="aria-native-err-default" hasError defaultValue="a">
            <option value="a">a</option>
          </NativeSelect>
          <NativeSelect data-qa="aria-native-caller-true" hasError={false} aria-invalid="true" defaultValue="a">
            <option value="a">a</option>
          </NativeSelect>
          <NativeSelect data-qa="aria-native-caller-false" hasError={false} aria-invalid={false} defaultValue="a">
            <option value="a">a</option>
          </NativeSelect>
          <NativeSelect data-qa="aria-native-clean" hasError={false} defaultValue="a">
            <option value="a">a</option>
          </NativeSelect>
        </div>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<DsVisualQaApp />);
